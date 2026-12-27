import {
  COMMAND_TOGGLE_SWITCHER,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUT,
  mergeSettings,
  MRU_SESSION_KEY,
  OVERLAY_PEEK_SESSION_KEY,
  PEEK_BOUNDS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from '../core/defaults';
import { pickStableGroupColor } from '../core/domain';
import { planDomainAutoGroup } from '../core/grouping';
import { reconcileMru, recordTabActivation, removeTabFromMru, sortTabsByMru } from '../core/mru';
import {
  buildRestoreTargets,
  classifyExecuteScriptError,
  classifyRuntimeSendError,
  computePeekWindowBounds,
  parsePersistedOverlayPeekSession,
  parseSavedPeekBounds,
  withTimeout,
  type PersistedOverlayPeekSession,
  type SavedPeekBounds,
} from '../core/peek';
import { isRestrictedUrl } from '../core/restricted';
import type {
  ContentMessage,
  DomainAutoGroupResult,
  DomainGranularity,
  EasyTabSettings,
  OverlayPeekTransferResult,
  RecentlyClosedItem,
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

interface OverlayPeekSession {
  originWindowId: number;
  originTabId: number;
  currentTabId: number;
  transferSeq: number;
}

let mruCache: number[] | null = null;
let mruLoadPromise: Promise<number[]> | null = null;
let fallbackWindowId: number | null = null;
let peekSession: PeekSession | null = null;
let overlayPeekSession: OverlayPeekSession | null = null;
let overlayPeekLoadPromise: Promise<OverlayPeekSession | null> | null = null;
let activeOverlaySwitchCount = 0;
let activeOverlayTabId: number | null = null;
let peekBoundsTimer: ReturnType<typeof setTimeout> | null = null;
let snapshotBroadcastTimer: ReturnType<typeof setTimeout> | null = null;

async function persistOverlayPeekSession(session: OverlayPeekSession): Promise<void> {
  const payload: PersistedOverlayPeekSession = {
    originWindowId: session.originWindowId,
    originTabId: session.originTabId,
    currentTabId: session.currentTabId,
  };
  try {
    await chrome.storage.session.set({ [OVERLAY_PEEK_SESSION_KEY]: payload });
  } catch {
    // Ignore session storage errors
  }
}

async function clearOverlayPeekSession(): Promise<void> {
  overlayPeekSession = null;
  try {
    await chrome.storage.session.remove(OVERLAY_PEEK_SESSION_KEY);
  } catch {
    // Ignore session storage errors
  }
}

async function ensureOverlayPeekSession(
  sender?: chrome.runtime.MessageSender,
  reconstructFromSender = false,
): Promise<OverlayPeekSession | null> {
  if (overlayPeekSession !== null) return overlayPeekSession;

  if (!overlayPeekLoadPromise) {
    overlayPeekLoadPromise = (async () => {
      try {
        const stored = await chrome.storage.session.get(OVERLAY_PEEK_SESSION_KEY);
        if (overlayPeekSession !== null) return overlayPeekSession;
        const parsed = parsePersistedOverlayPeekSession(stored?.[OVERLAY_PEEK_SESSION_KEY]);
        if (parsed) {
          try {
            await chrome.tabs.get(parsed.currentTabId);
            overlayPeekSession = {
              originWindowId: parsed.originWindowId,
              originTabId: parsed.originTabId,
              currentTabId: parsed.currentTabId,
              transferSeq: 0,
            };
            activeOverlayTabId = parsed.currentTabId;
            return overlayPeekSession;
          } catch {
            await chrome.storage.session.remove(OVERLAY_PEEK_SESSION_KEY);
          }
        }
      } catch {
        // Ignore session storage read errors
      } finally {
        overlayPeekLoadPromise = null;
      }
      return overlayPeekSession;
    })();
  }

  const loaded = await overlayPeekLoadPromise;
  if (loaded) return loaded;

  if (
    reconstructFromSender &&
    sender?.tab &&
    typeof sender.tab.id === 'number' &&
    typeof sender.tab.windowId === 'number'
  ) {
    const recovered: OverlayPeekSession = {
      originWindowId: sender.tab.windowId,
      originTabId: sender.tab.id,
      currentTabId: sender.tab.id,
      transferSeq: 0,
    };
    overlayPeekSession = recovered;
    activeOverlayTabId = sender.tab.id;
    void persistOverlayPeekSession(recovered);
    return recovered;
  }

  return null;
}

function sanitizeFavIconUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  if (raw.startsWith('data:') && raw.length > 8192) {
    return undefined;
  }
  return raw;
}

async function queryRecentlyClosed(limit = 15): Promise<RecentlyClosedItem[]> {
  if (typeof chrome.sessions?.getRecentlyClosed !== 'function') {
    return [];
  }
  try {
    const sessions = await chrome.sessions.getRecentlyClosed({ maxResults: 25 });
    const items: RecentlyClosedItem[] = [];
    const seenUrls = new Set<string>();

    const pushTab = (tab: chrome.tabs.Tab | undefined, sessionId: string | undefined, lastModified?: number) => {
      if (!tab || !sessionId || items.length >= limit) return;
      const url = tab.url || tab.pendingUrl || '';
      if (
        !url ||
        url.startsWith('chrome://newtab') ||
        url.startsWith('edge://newtab') ||
        url === 'about:blank'
      ) {
        return;
      }
      if (seenUrls.has(url)) return;
      seenUrls.add(url);
      items.push({
        sessionId,
        title: tab.title || url,
        url,
        favIconUrl: sanitizeFavIconUrl(tab.favIconUrl),
        closedAt: lastModified,
      });
    };

    for (const entry of sessions) {
      if (items.length >= limit) break;
      if (entry.tab) {
        pushTab(entry.tab, entry.tab.sessionId, entry.lastModified);
      } else if (entry.window?.tabs) {
        for (const t of entry.window.tabs) {
          pushTab(t, t.sessionId ?? entry.window.sessionId, entry.lastModified);
          if (items.length >= limit) break;
        }
      }
    }

    return items;
  } catch {
    return [];
  }
}

function scheduleSnapshotBroadcast(): void {
  if (activeOverlaySwitchCount > 0 || (peekSession && !peekSession.confirmed)) {
    // Still allow broadcasts if a tab closed or title updated, except skip rapid tab-switch noise
  }
  if (snapshotBroadcastTimer !== null) {
    clearTimeout(snapshotBroadcastTimer);
  }
  snapshotBroadcastTimer = setTimeout(() => {
    snapshotBroadcastTimer = null;
    if (activeOverlaySwitchCount > 0) return;
    const msg: WindowMessage = { type: 'SNAPSHOT_UPDATED' };
    void chrome.runtime.sendMessage(msg).catch(() => {});
    const targetTabId = overlayPeekSession?.currentTabId ?? activeOverlayTabId;
    if (typeof targetTabId === 'number') {
      chrome.tabs.sendMessage(targetTabId, { type: 'SNAPSHOT_UPDATED' } satisfies ContentMessage, () => {
        // Consume lastError silently if overlay already unmounted
        void chrome.runtime.lastError;
      });
    }
  }, 140);
}

async function readSavedPeekBounds(): Promise<SavedPeekBounds | null> {
  try {
    const stored = await chrome.storage.local.get(PEEK_BOUNDS_STORAGE_KEY);
    return parseSavedPeekBounds(stored?.[PEEK_BOUNDS_STORAGE_KEY]);
  } catch {
    return null;
  }
}

async function persistPeekBounds(win: {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
}): Promise<void> {
  const parsed = parseSavedPeekBounds(win);
  if (!parsed) return;
  try {
    await chrome.storage.local.set({ [PEEK_BOUNDS_STORAGE_KEY]: parsed });
  } catch {
    // Ignore storage errors
  }
}

async function snapshotPeekWindowBounds(windowId: number): Promise<void> {
  try {
    const win = await chrome.windows.get(windowId);
    await persistPeekBounds(win);
  } catch {
    // Window may already be closed
  }
}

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

  const savedBounds = settings.peekDock === 'remember' ? await readSavedPeekBounds() : null;
  const bounds = computePeekWindowBounds(originWindow, {
    isGroupedView: settings.defaultViewMode !== 'mru',
    groupLayout: settings.groupLayout,
    panelSize: settings.panelSize,
    dock: settings.peekDock,
    savedBounds,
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
  const [
    settings,
    shortcut,
    rawWindows,
    rawGroups,
    rawTabs,
    mruOrder,
    recentlyClosed,
    restoredOverlaySession,
  ] = await Promise.all([
    readSettings(),
    getActiveShortcut(),
    chrome.windows.getAll({ windowTypes: ['normal'] }),
    chrome.tabGroups.query({}),
    chrome.tabs.query({ windowType: 'normal' }),
    ensureMruLoaded(),
    queryRecentlyClosed(15),
    ensureOverlayPeekSession(),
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
    overrideWindowId ??
    peekSession?.originWindowId ??
    restoredOverlaySession?.originWindowId ??
    undefined;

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
      : restoredOverlaySession
        ? restoredOverlaySession.originTabId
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
    favIconUrl: sanitizeFavIconUrl(t.favIconUrl),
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
    recentlyClosed,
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

type OverlaySendStatus = 'ok' | 'no-receiver' | 'access-denied' | 'timeout' | 'failed';
type MountOverlayOutcome = 'mounted' | 'timeout' | 'denied';

async function sendOverlayMessageDetailed(
  tabId: number,
  message: ContentMessage,
  timeoutMs = 200,
): Promise<OverlaySendStatus> {
  return new Promise<OverlaySendStatus>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve('timeout');
      }
    }, timeoutMs);

    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (chrome.runtime.lastError) {
        const kind = classifyRuntimeSendError(chrome.runtime.lastError.message);
        resolve(kind === 'other' ? 'failed' : kind);
        return;
      }
      resolve(response?.ok ? 'ok' : 'failed');
    });
  });
}

async function sendOverlayMessageWithTimeout(
  tabId: number,
  message: ContentMessage,
  timeoutMs = 180,
): Promise<boolean> {
  return (await sendOverlayMessageDetailed(tabId, message, timeoutMs)) === 'ok';
}

function isOwnOptionsUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    return rawUrl.startsWith(chrome.runtime.getURL('options.html'));
  } catch {
    return false;
  }
}

interface MountOverlayTimeouts {
  pingTimeoutMs?: number;
  injectTimeoutMs?: number;
  postInjectTimeoutMs?: number;
}

async function tryMountOverlayOnTab(
  tabId: number,
  payload: ContentMessage,
  ownOptions: boolean,
  timeouts?: MountOverlayTimeouts,
): Promise<MountOverlayOutcome> {
  const pingStatus = await sendOverlayMessageDetailed(
    tabId,
    payload,
    timeouts?.pingTimeoutMs ?? (ownOptions ? 350 : 200),
  );
  if (pingStatus === 'ok') {
    activeOverlayTabId = tabId;
    return 'mounted';
  }
  if (pingStatus === 'access-denied') {
    return 'denied';
  }
  if (ownOptions) {
    return pingStatus === 'timeout' ? 'timeout' : 'denied';
  }
  if (pingStatus === 'timeout') {
    // Background renderer IPC or JS main thread is frozen/unresponsive while inactive
    return 'timeout';
  }

  try {
    const injectRes = await withTimeout(
      chrome.scripting.executeScript({
        target: { tabId },
        files: ['content-scripts/content.js'],
        injectImmediately: true,
      }),
      timeouts?.injectTimeoutMs ?? 260,
    );
    if (injectRes.timedOut) {
      return 'timeout';
    }
  } catch (err) {
    const kind = classifyExecuteScriptError(err);
    return kind === 'access-denied' || kind === 'tab-gone' ? 'denied' : 'denied';
  }

  const postStatus = await sendOverlayMessageDetailed(
    tabId,
    payload,
    timeouts?.postInjectTimeoutMs ?? 450,
  );
  if (postStatus === 'ok') {
    activeOverlayTabId = tabId;
    return 'mounted';
  }
  if (postStatus === 'timeout') {
    return 'timeout';
  }
  return 'denied';
}

async function mountOverlayOnTab(
  tabId: number,
  payload: ContentMessage,
  ownOptions: boolean,
): Promise<boolean> {
  const outcome = await tryMountOverlayOnTab(tabId, payload, ownOptions, {
    pingTimeoutMs: ownOptions ? 350 : 220,
    injectTimeoutMs: 500,
    postInjectTimeoutMs: 500,
  });
  return outcome === 'mounted';
}

async function closeOverlayOnTab(tabId: number): Promise<void> {
  if (activeOverlayTabId === tabId) {
    activeOverlayTabId = null;
  }
  try {
    await sendOverlayMessageWithTimeout(tabId, { type: 'CLOSE_OVERLAY' }, 120);
  } catch {
    // Tab may already be closed or restricted
  }
}

async function handleToggleCommand(): Promise<void> {
  const settings = await readSettings();
  if (settings.previewMode === 'peek') {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const url = activeTab ? activeTab.url || activeTab.pendingUrl : undefined;
    const ownOptions = isOwnOptionsUrl(url);
    const injectable =
      Boolean(activeTab) &&
      typeof activeTab?.id === 'number' &&
      typeof activeTab.windowId === 'number' &&
      (ownOptions || !isRestrictedUrl(url));

    if (injectable && activeTab && typeof activeTab.id === 'number' && typeof activeTab.windowId === 'number') {
      const [snapshot, shortcut, existingSession] = await Promise.all([
        buildSnapshot(activeTab.windowId),
        getActiveShortcut(),
        ensureOverlayPeekSession(),
      ]);
      if (!existingSession || existingSession.currentTabId !== activeTab.id) {
        if (existingSession && existingSession.currentTabId !== activeTab.id) {
          void closeOverlayOnTab(existingSession.currentTabId);
        }
        overlayPeekSession = {
          originWindowId: activeTab.windowId,
          originTabId: activeTab.id,
          currentTabId: activeTab.id,
          transferSeq: 0,
        };
        await persistOverlayPeekSession(overlayPeekSession);
      }
      const payload: ContentMessage = {
        type: 'OPEN_OR_STEP_OVERLAY',
        triggerMode: settings.triggerMode,
        shortcut: shortcut || DEFAULT_SHORTCUT,
        peekOverlay: true,
        dock: settings.peekDock,
        initialSnapshot: snapshot,
      };
      const delivered = await mountOverlayOnTab(activeTab.id, payload, ownOptions);
      if (delivered) return;
      await clearOverlayPeekSession();
    }

    // Fallback to docked popup window on chrome://, Web Store, or uninjectable tabs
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

  const shortcut = await getActiveShortcut();
  const payload: ContentMessage = {
    type: 'OPEN_OR_STEP_OVERLAY',
    triggerMode: settings.triggerMode,
    shortcut: shortcut || DEFAULT_SHORTCUT,
  };

  const delivered = await mountOverlayOnTab(activeTab.id, payload, ownOptions);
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

async function handleMessage(
  message: RuntimeMessage,
  sender?: chrome.runtime.MessageSender,
): Promise<unknown> {
  switch (message.type) {
    case 'GET_SNAPSHOT':
      return buildSnapshot(message.overrideWindowId);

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
        await snapshotPeekWindowBounds(winId);
        await restorePeekOrigin(session, undefined, true);
        try {
          await chrome.windows.remove(winId);
        } catch {
          // Already closed
        }
      }
      return true;
    }

    case 'PEEK_OVERLAY_TAB': {
      const session = await ensureOverlayPeekSession(sender, true);
      if (!session) {
        return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
      }
      if (message.windowId !== session.originWindowId) {
        return { ok: false, reason: 'cross-window' } satisfies OverlayPeekTransferResult;
      }
      if (message.tabId === session.currentTabId) {
        return { ok: true, transferred: false } satisfies OverlayPeekTransferResult;
      }

      let targetTab: chrome.tabs.Tab;
      try {
        targetTab = await chrome.tabs.get(message.tabId);
      } catch {
        return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
      }

      const targetUrl = targetTab.url || targetTab.pendingUrl;
      const ownOptions = isOwnOptionsUrl(targetUrl);
      if (!ownOptions && isRestrictedUrl(targetUrl)) {
        return { ok: false, reason: 'restricted' } satisfies OverlayPeekTransferResult;
      }

      const seq = ++session.transferSeq;
      const snapshot = await buildSnapshot(session.originWindowId);
      if (!overlayPeekSession || overlayPeekSession.transferSeq !== seq) {
        return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
      }

      const payload: ContentMessage = {
        type: 'OPEN_OR_STEP_OVERLAY',
        triggerMode: snapshot.settings.triggerMode,
        shortcut: snapshot.shortcut || DEFAULT_SHORTCUT,
        peekOverlay: true,
        dock: message.state.dock,
        restoreState: { ...message.state, activePeekTabId: message.tabId },
        initialSnapshot: snapshot,
      };

      const preMount = await tryMountOverlayOnTab(message.tabId, payload, ownOptions);
      if (!overlayPeekSession || overlayPeekSession.transferSeq !== seq) {
        if (preMount === 'mounted' && overlayPeekSession?.currentTabId !== message.tabId) {
          void closeOverlayOnTab(message.tabId);
        }
        return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
      }
      if (preMount === 'denied') {
        return { ok: false, reason: 'restricted' } satisfies OverlayPeekTransferResult;
      }

      const prevTabId = overlayPeekSession.currentTabId;

      if (preMount === 'mounted') {
        activeOverlaySwitchCount += 1;
        overlayPeekSession.currentTabId = message.tabId;
        try {
          await chrome.tabs.update(message.tabId, { active: true });
        } catch {
          if (overlayPeekSession && overlayPeekSession.transferSeq === seq) {
            overlayPeekSession.currentTabId = prevTabId;
          }
          void closeOverlayOnTab(message.tabId);
          return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
        } finally {
          activeOverlaySwitchCount = Math.max(0, activeOverlaySwitchCount - 1);
        }
        if (overlayPeekSession && overlayPeekSession.transferSeq === seq) {
          void persistOverlayPeekSession(overlayPeekSession);
        }
        if (prevTabId !== message.tabId) {
          void closeOverlayOnTab(prevTabId);
        }
        return { ok: true, transferred: true } satisfies OverlayPeekTransferResult;
      }

      // preMount === 'timeout': Background tab main thread is likely Frozen by Chrome.
      // Activate the tab first to unfreeze its renderer, then mount the overlay immediately.
      activeOverlaySwitchCount += 1;
      overlayPeekSession.currentTabId = message.tabId;
      try {
        try {
          await chrome.tabs.update(message.tabId, { active: true });
        } catch {
          if (overlayPeekSession && overlayPeekSession.transferSeq === seq) {
            overlayPeekSession.currentTabId = prevTabId;
          }
          return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
        }

        const wokeMount = await tryMountOverlayOnTab(message.tabId, payload, ownOptions, {
          pingTimeoutMs: 450,
          injectTimeoutMs: 700,
          postInjectTimeoutMs: 650,
        });

        if (!overlayPeekSession || overlayPeekSession.transferSeq !== seq) {
          if (wokeMount === 'mounted' && overlayPeekSession?.currentTabId !== message.tabId) {
            void closeOverlayOnTab(message.tabId);
          }
          return { ok: false, reason: 'unavailable' } satisfies OverlayPeekTransferResult;
        }

        if (wokeMount !== 'mounted') {
          overlayPeekSession.currentTabId = prevTabId;
          void persistOverlayPeekSession(overlayPeekSession);
          if (prevTabId !== message.tabId) {
            try {
              await chrome.tabs.update(prevTabId, { active: true });
            } catch {
              // Previous tab may have closed
            }
          }
          return { ok: false, reason: 'restricted' } satisfies OverlayPeekTransferResult;
        }
      } finally {
        activeOverlaySwitchCount = Math.max(0, activeOverlaySwitchCount - 1);
      }

      void persistOverlayPeekSession(overlayPeekSession);
      if (prevTabId !== message.tabId) {
        void closeOverlayOnTab(prevTabId);
      }
      return { ok: true, transferred: true } satisfies OverlayPeekTransferResult;
    }

    case 'CANCEL_OVERLAY_PEEK': {
      const session = await ensureOverlayPeekSession(sender, true);
      if (session) {
        await clearOverlayPeekSession();
        await closeOverlayOnTab(session.currentTabId);
        if (typeof sender?.tab?.id === 'number' && sender.tab.id !== session.currentTabId) {
          await closeOverlayOnTab(sender.tab.id);
        }
        if (session.currentTabId !== session.originTabId) {
          try {
            await chrome.tabs.update(session.originTabId, { active: true });
          } catch {
            // Origin tab may already be closed
          }
        }
      }
      return true;
    }

    case 'CONFIRM_OVERLAY_PEEK': {
      const session = await ensureOverlayPeekSession(sender, true);
      if (session) {
        await clearOverlayPeekSession();
        await closeOverlayOnTab(session.currentTabId);
        if (typeof sender?.tab?.id === 'number' && sender.tab.id !== session.currentTabId) {
          await closeOverlayOnTab(sender.tab.id);
        }
        const current = await ensureMruLoaded();
        await persistMru(recordTabActivation(current, session.currentTabId));
      }
      return true;
    }

    case 'ACTIVATE_TAB': {
      const overlaySession = await ensureOverlayPeekSession();
      if (overlaySession) {
        await clearOverlayPeekSession();
        await closeOverlayOnTab(overlaySession.currentTabId);
      }
      if (typeof sender?.tab?.id === 'number' && sender.tab.id !== overlaySession?.currentTabId) {
        await closeOverlayOnTab(sender.tab.id);
      }
      const session = peekSession;
      if (session) {
        session.confirmed = true;
        peekSession = null;
        await snapshotPeekWindowBounds(session.windowId);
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

    case 'UNDO_CLOSE_TABS': {
      const targetCount = Math.max(1, Math.min(25, message.count || 1));
      let restoredCount = 0;
      if (typeof chrome.sessions?.getRecentlyClosed === 'function') {
        const recent = await chrome.sessions.getRecentlyClosed({
          maxResults: Math.max(targetCount + 5, 10),
        });
        for (const entry of recent) {
          if (restoredCount >= targetCount) break;
          if (entry.tab?.sessionId) {
            try {
              await chrome.sessions.restore(entry.tab.sessionId);
              restoredCount += 1;
            } catch {
              // Session may no longer be restorable
            }
          } else if (entry.window?.sessionId) {
            try {
              await chrome.sessions.restore(entry.window.sessionId);
              restoredCount += entry.window.tabs?.length ?? 1;
            } catch {
              // Ignore invalid session
            }
          }
        }
      }
      return { restoredCount, snapshot: await buildSnapshot() };
    }

    case 'RESTORE_CLOSED_SESSION': {
      const overlaySession = await ensureOverlayPeekSession();
      if (overlaySession) {
        await clearOverlayPeekSession();
        await closeOverlayOnTab(overlaySession.currentTabId);
      }
      if (typeof sender?.tab?.id === 'number' && sender.tab.id !== overlaySession?.currentTabId) {
        await closeOverlayOnTab(sender.tab.id);
      }
      const session = peekSession;
      if (session) {
        session.confirmed = true;
        peekSession = null;
        await snapshotPeekWindowBounds(session.windowId);
        if (fallbackWindowId === session.windowId) {
          fallbackWindowId = null;
        }
        try {
          await chrome.windows.remove(session.windowId);
        } catch {
          // Already closed
        }
      }
      const restored = await chrome.sessions.restore(message.sessionId);
      const restoredTab = restored?.tab ?? restored?.window?.tabs?.[0];
      if (restoredTab && typeof restoredTab.id === 'number' && typeof restoredTab.windowId === 'number') {
        await chrome.windows.update(restoredTab.windowId, { focused: true });
        await chrome.tabs.update(restoredTab.id, { active: true });
        const current = await ensureMruLoaded();
        await persistMru(recordTabActivation(current, restoredTab.id));
      }
      return true;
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

    case 'SET_LIVE_PEEK_ENABLED': {
      const current = await readSettings();
      const saved = await writeSettings({
        ...current,
        previewMode: message.enabled ? 'peek' : 'off',
      });

      let peekActive = false;
      if (message.hostMode === 'overlay') {
        const existingOverlaySession = await ensureOverlayPeekSession();
        if (message.enabled) {
          if (existingOverlaySession) {
            peekActive = true;
          } else {
            let targetTab: chrome.tabs.Tab | undefined;
            if (typeof sender?.tab?.id === 'number') {
              targetTab = sender.tab;
            }
            if (!targetTab && typeof activeOverlayTabId === 'number') {
              try {
                targetTab = await chrome.tabs.get(activeOverlayTabId);
              } catch {
                targetTab = undefined;
              }
            }
            if (!targetTab) {
              const [queried] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
              targetTab = queried;
            }
            if (
              targetTab &&
              typeof targetTab.id === 'number' &&
              typeof targetTab.windowId === 'number'
            ) {
              overlayPeekSession = {
                originWindowId: targetTab.windowId,
                originTabId: targetTab.id,
                currentTabId: targetTab.id,
                transferSeq: 0,
              };
              activeOverlayTabId = targetTab.id;
              await persistOverlayPeekSession(overlayPeekSession);
              peekActive = true;
            }
          }
        } else if (existingOverlaySession) {
          activeOverlayTabId = existingOverlaySession.currentTabId;
          await clearOverlayPeekSession();
        }
      } else if (message.hostMode === 'window') {
        if (message.enabled) {
          if (peekSession) {
            peekActive = true;
          } else if (typeof fallbackWindowId === 'number') {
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
            peekSession = {
              windowId: fallbackWindowId,
              originWindowId,
              originTabId,
              originalActiveByWindow,
              touchedWindows: new Set(),
              currentPeekedTabId: originTabId,
              confirmed: false,
              openedAt: Date.now(),
            };
            peekActive = true;
          }
        } else if (peekSession) {
          peekSession.confirmed = true;
          peekSession = null;
        }
      }

      return { settings: saved, peekActive };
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

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    if (peekSession && !peekSession.confirmed) return;
    if (overlayPeekSession) {
      if (activeOverlaySwitchCount > 0 || tabId === overlayPeekSession.currentTabId) return;
      const staleTabId = overlayPeekSession.currentTabId;
      void clearOverlayPeekSession();
      void closeOverlayOnTab(staleTabId);
    }
    void (async () => {
      if (!overlayPeekSession && activeOverlaySwitchCount === 0) {
        const restored = await ensureOverlayPeekSession();
        if (restored) {
          if (activeOverlaySwitchCount > 0 || tabId === restored.currentTabId) return;
          const staleTabId = restored.currentTabId;
          await clearOverlayPeekSession();
          void closeOverlayOnTab(staleTabId);
        }
      }
      const current = await ensureMruLoaded();
      await persistMru(recordTabActivation(current, tabId));
    })();
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    if (activeOverlayTabId === tabId) {
      activeOverlayTabId = null;
    }
    if (overlayPeekSession?.currentTabId === tabId) {
      void clearOverlayPeekSession();
    }
    void (async () => {
      const current = await ensureMruLoaded();
      await persistMru(removeTabFromMru(current, tabId));
    })();
    scheduleSnapshotBroadcast();
  });

  chrome.tabs.onCreated.addListener(() => {
    scheduleSnapshotBroadcast();
  });

  chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
    if (
      changeInfo.title !== undefined ||
      changeInfo.status === 'complete' ||
      changeInfo.pinned !== undefined ||
      changeInfo.audible !== undefined ||
      changeInfo.mutedInfo !== undefined ||
      changeInfo.favIconUrl !== undefined ||
      changeInfo.discarded !== undefined
    ) {
      scheduleSnapshotBroadcast();
    }
  });

  chrome.tabGroups.onCreated?.addListener(() => {
    scheduleSnapshotBroadcast();
  });
  chrome.tabGroups.onUpdated?.addListener(() => {
    scheduleSnapshotBroadcast();
  });
  chrome.tabGroups.onRemoved?.addListener(() => {
    scheduleSnapshotBroadcast();
  });

  chrome.windows.onBoundsChanged?.addListener((win) => {
    if (!peekSession || win.id !== peekSession.windowId) return;
    if (peekBoundsTimer !== null) {
      clearTimeout(peekBoundsTimer);
    }
    peekBoundsTimer = setTimeout(() => {
      peekBoundsTimer = null;
      void persistPeekBounds(win);
    }, 250);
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
      void (async () => {
        await snapshotPeekWindowBounds(session.windowId);
        try {
          await chrome.windows.remove(session.windowId);
        } catch {
          // Already closed
        }
      })();
    }
    if (windowId === fallbackWindowId) return;
    void (async () => {
      try {
        const [activeTab] = await chrome.tabs.query({ active: true, windowId });
        if (activeTab && typeof activeTab.id === 'number') {
          const current = await ensureMruLoaded();
          await persistMru(recordTabActivation(current, activeTab.id));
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

  chrome.runtime.onMessage.addListener((rawMessage: RuntimeMessage, sender, sendResponse) => {
    if (!rawMessage || typeof rawMessage.type !== 'string') return false;
    void (async () => {
      try {
        const data = await handleMessage(rawMessage, sender);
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
