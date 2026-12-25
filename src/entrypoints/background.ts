import {
  COMMAND_TOGGLE_SWITCHER,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUT,
  mergeSettings,
  MRU_SESSION_KEY,
  SETTINGS_STORAGE_KEY,
  THUMBNAILS_SESSION_KEY,
} from '../core/defaults';
import { pickStableGroupColor } from '../core/domain';
import { planDomainAutoGroup } from '../core/grouping';
import { reconcileMru, recordTabActivation, removeTabFromMru, sortTabsByMru } from '../core/mru';
import { buildRestoreTargets, computePeekWindowBounds } from '../core/peek';
import { isRestrictedUrl } from '../core/restricted';
import {
  arrayBufferToBase64,
  getValidThumbnail,
  pruneThumbnails,
  removeThumbnail,
  THUMBNAIL_HEIGHT,
  THUMBNAIL_WIDTH,
  type ThumbnailCacheMap,
  upsertThumbnail,
} from '../core/thumbnail';
import type {
  ContentMessage,
  DomainAutoGroupResult,
  DomainGranularity,
  EasyTabSettings,
  RuntimeMessage,
  RuntimeResponse,
  SwitcherSnapshot,
  TabGroupInfo,
  TabItem,
  WindowInfo,
  WindowMessage,
} from '../core/types';

interface PeekSession {
  windowId: number;
  originWindowId: number | null;
  originTabId: number | null;
  originalActiveByWindow: Map<number, number>;
  touchedWindows: Set<number>;
  currentPeekedTabId: number | null;
  confirmed: boolean;
  openedAt: number;
}

let mruCache: number[] | null = null;
let mruLoadPromise: Promise<number[]> | null = null;
let thumbnailCache: ThumbnailCacheMap | null = null;
let thumbnailLoadPromise: Promise<ThumbnailCacheMap> | null = null;
let lastCaptureTimestamp = 0;
let captureDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let fallbackWindowId: number | null = null;
let peekSession: PeekSession | null = null;

async function restorePeekOrigin(
  session: PeekSession,
  excludeWindowId?: number,
  focusOrigin = true,
): Promise<void> {
  const targets = buildRestoreTargets(
    session.originalActiveByWindow,
    session.touchedWindows,
    excludeWindowId,
  );
  for (const target of targets) {
    try {
      await chrome.tabs.update(target.tabId, { active: true });
    } catch {
      // Tab may already be closed
    }
  }
  if (focusOrigin && session.originWindowId !== null) {
    try {
      await chrome.windows.update(session.originWindowId, { focused: true });
    } catch {
      // Origin window may already be closed
    }
  }
}

async function openPeekWindow(settings: EasyTabSettings): Promise<void> {
  if (peekSession !== null) {
    try {
      await chrome.windows.update(peekSession.windowId, { focused: true });
      const msg: WindowMessage = { type: 'STEP_SWITCHER_WINDOW' };
      await chrome.runtime.sendMessage(msg).catch(() => {});
      return;
    } catch {
      peekSession = null;
    }
  }

  const [normalWindows, activeTabs] = await Promise.all([
    chrome.windows.getAll({ windowTypes: ['normal'] }),
    chrome.tabs.query({ active: true, windowType: 'normal' }),
  ]);

  const originalActiveByWindow = new Map<number, number>();
  for (const t of activeTabs) {
    if (typeof t.windowId === 'number' && typeof t.id === 'number') {
      originalActiveByWindow.set(t.windowId, t.id);
    }
  }

  const originWindow = normalWindows.find((w) => w.focused) ?? normalWindows[0] ?? null;
  const originWindowId = originWindow?.id ?? null;
  const originTabId =
    originWindowId !== null ? (originalActiveByWindow.get(originWindowId) ?? null) : null;

  const bounds = computePeekWindowBounds(originWindow, {
    isGroupedView: settings.defaultViewMode !== 'mru',
    groupLayout: settings.groupLayout,
    panelSize: settings.panelSize,
  });

  const created = await chrome.windows.create({
    url: chrome.runtime.getURL('popup.html?mode=window&peek=1'),
    type: 'popup',
    width: bounds.width,
    height: bounds.height,
    left: bounds.left,
    top: bounds.top,
    focused: true,
  });

  if (typeof created?.id === 'number') {
    fallbackWindowId = created.id;
    peekSession = {
      windowId: created.id,
      originWindowId,
      originTabId,
      originalActiveByWindow,
      touchedWindows: new Set(),
      currentPeekedTabId: originTabId,
      confirmed: false,
      openedAt: Date.now(),
    };
  }
}

const MIN_CAPTURE_INTERVAL_MS = 650;

async function ensureThumbnailsLoaded(): Promise<ThumbnailCacheMap> {
  if (thumbnailCache !== null) return thumbnailCache;
  if (thumbnailLoadPromise) return thumbnailLoadPromise;

  thumbnailLoadPromise = (async () => {
    try {
      const [stored, tabs] = await Promise.all([
        chrome.storage.session.get(THUMBNAILS_SESSION_KEY),
        chrome.tabs.query({}),
      ]);
      const raw = stored?.[THUMBNAILS_SESSION_KEY];
      const map: ThumbnailCacheMap =
        raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as ThumbnailCacheMap) : {};
      const validIds = new Set(
        tabs.map((t) => t.id).filter((id): id is number => typeof id === 'number'),
      );
      const pruned = pruneThumbnails(map, validIds);
      thumbnailCache = pruned;
      if (Object.keys(pruned).length !== Object.keys(map).length) {
        await chrome.storage.session.set({ [THUMBNAILS_SESSION_KEY]: pruned });
      }
      return pruned;
    } catch {
      thumbnailCache = {};
      return thumbnailCache;
    } finally {
      thumbnailLoadPromise = null;
    }
  })();

  return thumbnailLoadPromise;
}

async function persistThumbnails(next: ThumbnailCacheMap): Promise<void> {
  thumbnailCache = next;
  try {
    await chrome.storage.session.set({ [THUMBNAILS_SESSION_KEY]: next });
  } catch {
    // Ignore storage quota or shutdown errors
  }
}

async function downscaleDataUrl(rawDataUrl: string): Promise<string | null> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    return null;
  }
  let bitmap: ImageBitmap | null = null;
  try {
    const res = await fetch(rawDataUrl);
    const blob = await res.blob();
    bitmap = await createImageBitmap(blob);

    const canvas = new OffscreenCanvas(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Cover-scale with top alignment so website header and nav stay crisp
    const scale = Math.max(THUMBNAIL_WIDTH / bitmap.width, THUMBNAIL_HEIGHT / bitmap.height);
    const drawW = bitmap.width * scale;
    const drawH = bitmap.height * scale;
    const dx = (THUMBNAIL_WIDTH - drawW) / 2;
    ctx.drawImage(bitmap, dx, 0, drawW, drawH);

    const outBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.65 });
    const buffer = await outBlob.arrayBuffer();
    return `data:image/jpeg;base64,${arrayBufferToBase64(buffer)}`;
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

async function captureAndStoreTabThumbnail(
  tab: chrome.tabs.Tab,
  options: { forceImmediate?: boolean; raceTimeoutMs?: number } = {},
): Promise<void> {
  const { forceImmediate = false, raceTimeoutMs } = options;
  if (typeof tab.id !== 'number' || typeof tab.windowId !== 'number') return;
  if (!tab.active || tab.incognito) return;

  const url = tab.url || tab.pendingUrl;
  if (!url || isRestrictedUrl(url)) return;

  const settings = await readSettings();
  if (settings.previewMode === 'off') return;

  const now = Date.now();
  if (!forceImmediate && now - lastCaptureTimestamp < MIN_CAPTURE_INTERVAL_MS) return;
  lastCaptureTimestamp = now;

  let rawDataUrl: string | undefined;
  try {
    const capturePromise = chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'jpeg',
      quality: 70,
    });
    if (raceTimeoutMs !== undefined) {
      rawDataUrl = await Promise.race([
        capturePromise,
        new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), raceTimeoutMs)),
      ]);
      // Still process late result in the background if timeout fired first
      if (!rawDataUrl) {
        const tabId = tab.id;
        void capturePromise
          .then(async (lateUrl) => {
            if (!lateUrl) return;
            const scaled = await downscaleDataUrl(lateUrl);
            if (!scaled) return;
            const current = await ensureThumbnailsLoaded();
            await persistThumbnails(
              upsertThumbnail(current, tabId, { dataUrl: scaled, url, capturedAt: Date.now() }),
            );
          })
          .catch(() => {});
        return;
      }
    } else {
      rawDataUrl = await capturePromise;
    }
  } catch {
    return;
  }

  if (!rawDataUrl) return;
  const tabId = tab.id;
  // Downscale & persist asynchronously so overlay opening stays snappy
  void (async () => {
    const scaled = await downscaleDataUrl(rawDataUrl);
    if (!scaled) return;
    const current = await ensureThumbnailsLoaded();
    await persistThumbnails(
      upsertThumbnail(current, tabId, { dataUrl: scaled, url, capturedAt: Date.now() }),
    );
  })();
}

function scheduleActiveTabCapture(tabId: number, delayMs: number): void {
  if (captureDebounceTimer !== null) {
    clearTimeout(captureDebounceTimer);
  }
  captureDebounceTimer = setTimeout(() => {
    captureDebounceTimer = null;
    void (async () => {
      try {
        const tab = await chrome.tabs.get(tabId);
        if (tab.active && tab.status === 'complete') {
          await captureAndStoreTabThumbnail(tab);
        }
      } catch {
        // Tab may already be closed
      }
    })();
  }, delayMs);
}

async function ensureMruLoaded(): Promise<number[]> {
  if (mruCache !== null) return mruCache;
  if (mruLoadPromise) return mruLoadPromise;

  mruLoadPromise = (async () => {
    try {
      const stored = await chrome.storage.session.get(MRU_SESSION_KEY);
      const raw = stored?.[MRU_SESSION_KEY];
      const list = Array.isArray(raw) ? raw.filter((v): v is number => typeof v === 'number') : [];
      const tabs = await chrome.tabs.query({});
      const activeTabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const activeId = activeTabs[0]?.id ?? null;
      const reconciled = reconcileMru(list, tabs.map((t) => ({
        id: t.id ?? -1,
        active: t.active,
        lastAccessed: (t as chrome.tabs.Tab & { lastAccessed?: number }).lastAccessed,
      })).filter((t) => t.id !== -1), activeId);
      mruCache = reconciled;
      await chrome.storage.session.set({ [MRU_SESSION_KEY]: reconciled });
      return reconciled;
    } catch {
      mruCache = [];
      return mruCache;
    } finally {
      mruLoadPromise = null;
    }
  })();

  return mruLoadPromise;
}

async function persistMru(next: number[]): Promise<void> {
  mruCache = next;
  try {
    await chrome.storage.session.set({ [MRU_SESSION_KEY]: next });
  } catch {
    // Ignore storage quota or shutdown errors
  }
}

async function readSettings(): Promise<EasyTabSettings> {
  try {
    const stored = await chrome.storage.sync.get(SETTINGS_STORAGE_KEY);
    return mergeSettings(stored?.[SETTINGS_STORAGE_KEY]);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function writeSettings(next: EasyTabSettings): Promise<EasyTabSettings> {
  const merged = mergeSettings(next);
  await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: merged });
  return merged;
}

async function getActiveShortcut(): Promise<string> {
  try {
    const commands = await chrome.commands.getAll();
    const cmd = commands.find((c) => c.name === COMMAND_TOGGLE_SWITCHER);
    return cmd?.shortcut ?? '';
  } catch {
    return DEFAULT_SHORTCUT;
  }
}

async function buildSnapshot(overrideWindowId?: number): Promise<SwitcherSnapshot> {
  const [settings, shortcut, rawWindows, rawGroups, rawTabs, mruOrder] = await Promise.all([
    readSettings(),
    getActiveShortcut(),
    chrome.windows.getAll({ windowTypes: ['normal'] }),
    chrome.tabGroups.query({}),
    chrome.tabs.query({ windowType: 'normal' }),
    ensureMruLoaded(),
  ]);

  const sortedWindows = rawWindows
    .filter((w): w is chrome.windows.Window & { id: number } => typeof w.id === 'number')
    .sort((a, b) => a.id - b.id);

  const windowIndexMap = new Map<number, number>();
  const windows: WindowInfo[] = sortedWindows.map((w, idx) => {
    const windowIndex = idx + 1;
    windowIndexMap.set(w.id, windowIndex);
    return {
      id: w.id,
      windowIndex,
      focused: Boolean(w.focused),
    };
  });

  const effectiveOverrideWindowId =
    overrideWindowId ?? peekSession?.originWindowId ?? undefined;

  const focusedWindow =
    (effectiveOverrideWindowId !== undefined &&
      sortedWindows.find((w) => w.id === effectiveOverrideWindowId)) ||
    sortedWindows.find((w) => w.focused) ||
    sortedWindows[0] ||
    null;

  const currentWindowId = focusedWindow?.id ?? null;

  const validTabs = rawTabs.filter(
    (t): t is chrome.tabs.Tab & { id: number; windowId: number } =>
      typeof t.id === 'number' && typeof t.windowId === 'number' && windowIndexMap.has(t.windowId),
  );

  const activeTabInCurrent =
    validTabs.find((t) => t.windowId === currentWindowId && t.active) ?? null;
  const activeTabId =
    peekSession && !peekSession.confirmed && peekSession.originTabId !== null
      ? peekSession.originTabId
      : (activeTabInCurrent?.id ?? null);

  const reconciledMru = reconcileMru(
    mruOrder,
    validTabs.map((t) => ({
      id: t.id,
      active: t.id === activeTabId,
      lastAccessed: (t as chrome.tabs.Tab & { lastAccessed?: number }).lastAccessed,
    })),
    activeTabId,
  );

  if (reconciledMru.join(',') !== mruOrder.join(',')) {
    void persistMru(reconciledMru);
  }

  const mappedTabs: TabItem[] = validTabs.map((t) => ({
    id: t.id,
    windowId: t.windowId,
    windowIndex: windowIndexMap.get(t.windowId) ?? 1,
    index: t.index,
    title: t.title || t.url || 'New Tab',
    url: t.url || t.pendingUrl || '',
    favIconUrl: t.favIconUrl,
    groupId: typeof t.groupId === 'number' ? t.groupId : -1,
    pinned: Boolean(t.pinned),
    audible: Boolean(t.audible),
    muted: Boolean(t.mutedInfo?.muted),
    discarded: Boolean(t.discarded),
    active: Boolean(t.active),
    lastAccessed: (t as chrome.tabs.Tab & { lastAccessed?: number }).lastAccessed,
  }));

  const scopedTabs =
    settings.tabScope === 'currentWindow' && currentWindowId !== null
      ? mappedTabs.filter((t) => t.windowId === currentWindowId)
      : mappedTabs;

  const orderedTabs = sortTabsByMru(scopedTabs, reconciledMru);

  const scopedWindowIds = new Set(orderedTabs.map((t) => t.windowId));
  const groups: TabGroupInfo[] = rawGroups
    .filter((g) => scopedWindowIds.has(g.windowId) || settings.tabScope === 'allWindows')
    .map((g) => ({
      id: g.id,
      windowId: g.windowId,
      title: g.title ?? '',
      color: g.color,
      collapsed: Boolean(g.collapsed),
    }));

  const activeUrl = activeTabInCurrent
    ? activeTabInCurrent.url || activeTabInCurrent.pendingUrl
    : undefined;
  const isRestrictedFallback = activeUrl
    ? !isOwnOptionsUrl(activeUrl) && isRestrictedUrl(activeUrl)
    : false;

  return {
    tabs: orderedTabs,
    groups,
    windows,
    activeTabId,
    currentWindowId,
    shortcut,
    settings,
    isRestrictedFallback,
  };
}

async function openFallbackWindow(): Promise<void> {
  if (fallbackWindowId !== null) {
    try {
      await chrome.windows.update(fallbackWindowId, { focused: true });
      return;
    } catch {
      fallbackWindowId = null;
    }
  }

  let left: number | undefined;
  let top: number | undefined;
  const width = 560;
  const height = 580;

  try {
    const current = await chrome.windows.getLastFocused();
    if (
      typeof current.left === 'number' &&
      typeof current.top === 'number' &&
      typeof current.width === 'number' &&
      typeof current.height === 'number'
    ) {
      left = Math.round(current.left + (current.width - width) / 2);
      top = Math.round(current.top + Math.max(40, (current.height - height) / 2));
    }
  } catch {
    // Ignore positioning errors
  }

  const created = await chrome.windows.create({
    url: chrome.runtime.getURL('popup.html?mode=window'),
    type: 'popup',
    width,
    height,
    left,
    top,
    focused: true,
  });
  fallbackWindowId = created?.id ?? null;
}

async function openFallbackPopup(): Promise<void> {
  try {
    if (typeof chrome.action?.openPopup === 'function') {
      await chrome.action.openPopup();
      return;
    }
  } catch {
    // openPopup may throw in certain Chrome states (e.g. non-active window or older builds)
  }
  await openFallbackWindow();
}

async function sendOverlayMessageWithTimeout(
  tabId: number,
  message: ContentMessage,
  timeoutMs = 180,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(false);
      }
    }, timeoutMs);

    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (chrome.runtime.lastError) {
        resolve(false);
        return;
      }
      resolve(Boolean(response?.ok));
    });
  });
}

function isOwnOptionsUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    return rawUrl.startsWith(chrome.runtime.getURL('options.html'));
  } catch {
    return false;
  }
}

async function handleToggleCommand(): Promise<void> {
  const settings = await readSettings();
  if (settings.previewMode === 'peek') {
    await openPeekWindow(settings);
    return;
  }
  if (settings.presentationMode === 'popup') {
    await openFallbackPopup();
    return;
  }

  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!activeTab || typeof activeTab.id !== 'number') {
    await openFallbackPopup();
    return;
  }

  const url = activeTab.url || activeTab.pendingUrl;
  const ownOptions = isOwnOptionsUrl(url);
  if (!ownOptions && isRestrictedUrl(url)) {
    await openFallbackPopup();
    return;
  }

  // Best-effort quick capture of an uncached active tab BEFORE painting the overlay
  if (settings.previewMode !== 'off' && !ownOptions && !activeTab.incognito && url) {
    const cache = await ensureThumbnailsLoaded();
    if (!getValidThumbnail(cache, activeTab.id, url)) {
      await captureAndStoreTabThumbnail(activeTab, { forceImmediate: true, raceTimeoutMs: 120 });
    }
  }

  const shortcut = await getActiveShortcut();
  const payload: ContentMessage = {
    type: 'OPEN_OR_STEP_OVERLAY',
    triggerMode: settings.triggerMode,
    shortcut: shortcut || DEFAULT_SHORTCUT,
  };

  let delivered = await sendOverlayMessageWithTimeout(
    activeTab.id,
    payload,
    ownOptions ? 350 : 180,
  );
  if (!delivered && !ownOptions) {
    // Dynamically inject into pre-existing tabs that were open before extension load/reload
    try {
      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        files: ['content-scripts/content.js'],
      });
      delivered = await sendOverlayMessageWithTimeout(activeTab.id, payload, 350);
    } catch {
      delivered = false;
    }
  }
  if (!delivered) {
    await openFallbackPopup();
  }
}

async function executeGroupByDomain(
  targetWindowId?: number,
  targetDomainKey?: string,
  granularityOverride?: DomainGranularity,
): Promise<DomainAutoGroupResult> {
  const snapshot = await buildSnapshot(targetWindowId);
  const effectiveWindowId =
    targetWindowId ??
    (snapshot.settings.tabScope === 'currentWindow' && snapshot.currentWindowId !== null
      ? snapshot.currentWindowId
      : undefined);

  const plans = planDomainAutoGroup(snapshot.tabs, snapshot.groups, {
    granularity: granularityOverride ?? snapshot.settings.domainGranularity,
    minTabsToGroup: snapshot.settings.minTabsToGroup,
    skipGrouped: snapshot.settings.skipGrouped,
    skipPinned: snapshot.settings.skipPinned,
    targetWindowId: effectiveWindowId,
    targetDomainKey,
  });

  let groupedTabCount = 0;
  for (const plan of plans) {
    if (plan.tabIds.length === 0) continue;
    if (plan.existingGroupId !== null) {
      await chrome.tabs.group({
        groupId: plan.existingGroupId,
        tabIds: plan.tabIds as [number, ...number[]],
      });
    } else {
      const groupId = await chrome.tabs.group({
        createProperties: { windowId: plan.windowId },
        tabIds: plan.tabIds as [number, ...number[]],
      });
      await chrome.tabGroups.update(groupId, {
        title: plan.title,
        color: plan.color,
      });
    }
    groupedTabCount += plan.tabIds.length;
  }

  return { groupedTabCount, groupCount: plans.length };
}

async function handleMessage(message: RuntimeMessage): Promise<unknown> {
  switch (message.type) {
    case 'GET_SNAPSHOT':
      return buildSnapshot(message.overrideWindowId);

    case 'GET_TAB_THUMBNAIL': {
      const cache = await ensureThumbnailsLoaded();
      return getValidThumbnail(cache, message.tabId, message.url);
    }

    case 'PEEK_TAB': {
      if (!peekSession || peekSession.confirmed) return false;
      if (peekSession.currentPeekedTabId === message.tabId) return true;
      peekSession.touchedWindows.add(message.windowId);
      peekSession.currentPeekedTabId = message.tabId;
      try {
        await chrome.tabs.update(message.tabId, { active: true });
      } catch {
        // Tab may already be closed
      }
      return true;
    }

    case 'CANCEL_PEEK': {
      const session = peekSession;
      if (session) {
        session.confirmed = true;
        peekSession = null;
        const winId = session.windowId;
        if (fallbackWindowId === winId) {
          fallbackWindowId = null;
        }
        await restorePeekOrigin(session, undefined, true);
        try {
          await chrome.windows.remove(winId);
        } catch {
          // Already closed
        }
      }
      return true;
    }

    case 'ACTIVATE_TAB': {
      const session = peekSession;
      if (session) {
        session.confirmed = true;
        peekSession = null;
        await restorePeekOrigin(session, message.windowId, false);
        if (fallbackWindowId === session.windowId) {
          fallbackWindowId = null;
        }
        try {
          await chrome.windows.remove(session.windowId);
        } catch {
          // Already closed
        }
      }
      await chrome.windows.update(message.windowId, { focused: true });
      await chrome.tabs.update(message.tabId, { active: true });
      const current = await ensureMruLoaded();
      await persistMru(recordTabActivation(current, message.tabId));
      return true;
    }

    case 'CLOSE_TABS': {
      if (message.tabIds.length > 0) {
        await chrome.tabs.remove(message.tabIds);
      }
      return buildSnapshot();
    }

    case 'TOGGLE_MUTE': {
      await chrome.tabs.update(message.tabId, { muted: message.muted });
      return buildSnapshot();
    }

    case 'TOGGLE_PIN': {
      await chrome.tabs.update(message.tabId, { pinned: message.pinned });
      return buildSnapshot();
    }

    case 'GROUP_BY_DOMAIN': {
      const result = await executeGroupByDomain(
        message.targetWindowId,
        message.targetDomainKey,
        message.granularity,
      );
      const snapshot = await buildSnapshot(message.targetWindowId);
      return { ...result, snapshot };
    }

    case 'MOVE_TAB_TO_GROUP': {
      if (message.groupId === null) {
        await chrome.tabs.ungroup(message.tabId);
      } else {
        await chrome.tabs.group({ groupId: message.groupId, tabIds: [message.tabId] });
      }
      return buildSnapshot();
    }

    case 'CREATE_TAB_GROUP': {
      if (message.tabIds.length === 0) return buildSnapshot();
      const firstTabId = message.tabIds[0];
      if (firstTabId === undefined) return buildSnapshot();
      const firstTab = await chrome.tabs.get(firstTabId);
      const groupId = await chrome.tabs.group({
        createProperties: { windowId: firstTab.windowId },
        tabIds: message.tabIds as [number, ...number[]],
      });
      const title = message.title.trim();
      await chrome.tabGroups.update(groupId, {
        title,
        color: message.color ?? pickStableGroupColor(title || String(groupId)),
      });
      return buildSnapshot();
    }

    case 'TOGGLE_GROUP_COLLAPSE': {
      await chrome.tabGroups.update(message.groupId, { collapsed: message.collapsed });
      return buildSnapshot();
    }

    case 'CLOSE_GROUP': {
      const tabsInGroup = await chrome.tabs.query({ groupId: message.groupId });
      const ids = tabsInGroup
        .map((t) => t.id)
        .filter((id): id is number => typeof id === 'number');
      if (ids.length > 0) {
        await chrome.tabs.remove(ids);
      }
      return { closedCount: ids.length, snapshot: await buildSnapshot() };
    }

    case 'UNGROUP_ALL_TABS': {
      const snapshot = await buildSnapshot();
      const groupedIds = snapshot.tabs
        .filter((t) => t.groupId !== -1)
        .map((t) => t.id);
      if (groupedIds.length > 0) {
        await chrome.tabs.ungroup(groupedIds as [number, ...number[]]);
      }
      return { ungroupedCount: groupedIds.length, snapshot: await buildSnapshot() };
    }

    case 'GET_SETTINGS':
      return readSettings();

    case 'SAVE_SETTINGS': {
      const current = await readSettings();
      return writeSettings({ ...current, ...message.patch });
    }

    case 'RESET_SETTINGS':
      return writeSettings({ ...DEFAULT_SETTINGS });

    case 'GET_SHORTCUT':
      return getActiveShortcut();

    case 'OPEN_SHORTCUTS_PAGE': {
      await chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
      return true;
    }

    case 'OPEN_OPTIONS_PAGE': {
      await chrome.runtime.openOptionsPage();
      return true;
    }

    case 'CLOSE_FALLBACK_WINDOW': {
      if (fallbackWindowId !== null) {
        const winId = fallbackWindowId;
        fallbackWindowId = null;
        try {
          await chrome.windows.remove(winId);
        } catch {
          // Already closed
        }
      }
      return true;
    }
  }
}

export default defineBackground(() => {
  void ensureMruLoaded();
  void ensureThumbnailsLoaded();

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    if (peekSession && !peekSession.confirmed) return;
    void (async () => {
      const current = await ensureMruLoaded();
      await persistMru(recordTabActivation(current, tabId));
    })();
    scheduleActiveTabCapture(tabId, 700);
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.active) {
      scheduleActiveTabCapture(tabId, 450);
    }
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    void (async () => {
      const current = await ensureMruLoaded();
      await persistMru(removeTabFromMru(current, tabId));
      const thumbs = await ensureThumbnailsLoaded();
      const nextThumbs = removeThumbnail(thumbs, tabId);
      if (nextThumbs !== thumbs) {
        await persistThumbnails(nextThumbs);
      }
    })();
  });

  chrome.windows.onRemoved.addListener((windowId) => {
    if (windowId === fallbackWindowId) {
      fallbackWindowId = null;
    }
    if (peekSession && windowId === peekSession.windowId) {
      const session = peekSession;
      peekSession = null;
      if (!session.confirmed) {
        void restorePeekOrigin(session, undefined, true);
      }
    }
  });

  chrome.windows.onFocusChanged.addListener((windowId) => {
    if (windowId === chrome.windows.WINDOW_ID_NONE) return;
    if (peekSession && windowId === peekSession.windowId) return;
    if (
      peekSession &&
      !peekSession.confirmed &&
      Date.now() - peekSession.openedAt > 350
    ) {
      const session = peekSession;
      session.confirmed = true;
      peekSession = null;
      if (fallbackWindowId === session.windowId) {
        fallbackWindowId = null;
      }
      void chrome.windows.remove(session.windowId).catch(() => {});
    }
    if (windowId === fallbackWindowId) return;
    void (async () => {
      try {
        const [activeTab] = await chrome.tabs.query({ active: true, windowId });
        if (activeTab && typeof activeTab.id === 'number') {
          const current = await ensureMruLoaded();
          await persistMru(recordTabActivation(current, activeTab.id));
          scheduleActiveTabCapture(activeTab.id, 600);
        }
      } catch {
        // Ignore transient window lookup errors
      }
    })();
  });

  chrome.commands.onCommand.addListener((command) => {
    if (command === COMMAND_TOGGLE_SWITCHER) {
      void handleToggleCommand();
    }
  });

  chrome.runtime.onMessage.addListener((rawMessage: RuntimeMessage, _sender, sendResponse) => {
    if (!rawMessage || typeof rawMessage.type !== 'string') return false;
    void (async () => {
      try {
        const data = await handleMessage(rawMessage);
        const ok: RuntimeResponse = { ok: true, data };
        sendResponse(ok);
      } catch (err) {
        const fail: RuntimeResponse = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
        sendResponse(fail);
      }
    })();
    return true;
  });
});
