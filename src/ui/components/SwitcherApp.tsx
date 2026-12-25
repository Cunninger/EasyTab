import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUT } from '../../core/defaults';
import { formatCompactUrlPath, splitDomainDisplay } from '../../core/domain';
import { buildGroupedSections } from '../../core/grouping';
import { t } from '../../core/i18n';
import { getInitialSelectionIndex } from '../../core/mru';
import {
  buildGhostStyleVars,
  computePeekOverlayWidth,
  getPeekHoverDelayMs,
  hasPointerMovedBeyondThreshold,
} from '../../core/peek';
import { filterAndRankTabs, filterRecentlyClosed } from '../../core/search';
import { formatAltShortcut } from '../../core/shortcut';
import type {
  ChromeGroupColor,
  DomainAutoGroupResult,
  DomainGranularity,
  GroupLayoutMode,
  HostMode,
  OverlayPeekState,
  OverlayPeekTransferResult,
  RecentlyClosedItem,
  SwitcherSnapshot,
  TabGroupInfo,
  TabItem,
  TabSection,
  ViewMode,
} from '../../core/types';
import { sendRuntimeMessage } from '../api';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { GroupHeader, isValidFaviconUrl } from './GroupHeader';
import { GroupMenu } from './GroupMenu';
import { HighlightText } from './HighlightText';
import { TabRow } from './TabRow';

const VIEW_MODES: readonly ViewMode[] = ['mru', 'tabGroups', 'window', 'domain'];
const LAYOUT_MODES: readonly GroupLayoutMode[] = ['cards', 'sidebar', 'grid', 'pills'];

function sectionFavicon(section: TabSection): string | undefined {
  if (section.kind !== 'domain') return undefined;
  return section.tabs.find((item) => isValidFaviconUrl(item.favIconUrl))?.favIconUrl;
}

function layoutLabel(mode: GroupLayoutMode): string {
  switch (mode) {
    case 'cards':
      return t('optLayoutCards');
    case 'sidebar':
      return t('optLayoutSidebar');
    case 'grid':
      return t('optLayoutGrid');
    case 'pills':
      return t('optLayoutPills');
  }
}

function computeOverlayWidth(
  isGroupedView: boolean,
  groupLayout: GroupLayoutMode,
  panelSize: 'compact' | 'standard' | 'wide',
): string {
  if (!isGroupedView || groupLayout === 'cards' || groupLayout === 'pills') {
    if (panelSize === 'compact') return '520px';
    if (panelSize === 'wide') return '680px';
    return '600px';
  }
  if (groupLayout === 'sidebar') {
    if (panelSize === 'compact') return '720px';
    if (panelSize === 'wide') return '960px';
    return '840px';
  }
  // grid
  if (panelSize === 'compact') return '780px';
  if (panelSize === 'wide') return '1020px';
  return '880px';
}

type PeekBannerState =
  | { kind: 'idle' }
  | { kind: 'peeking'; tab: TabItem }
  | { kind: 'skipped-discarded'; tab: TabItem }
  | { kind: 'skipped-restricted'; tab: TabItem }
  | { kind: 'skipped-cross-window'; tab: TabItem };

interface SwitcherAppProps {
  hostMode: HostMode;
  peekMode?: boolean;
  stepSignal?: number;
  restoreState?: OverlayPeekState;
  initialSnapshot?: SwitcherSnapshot;
  onRequestClose: (reason?: 'confirm' | 'cancel' | 'backdrop') => void;
}

export function SwitcherApp({
  hostMode,
  peekMode = false,
  stepSignal = 0,
  restoreState,
  initialSnapshot,
  onRequestClose,
}: SwitcherAppProps) {
  const isOverlayPeek = peekMode && hostMode === 'overlay';

  const [snapshot, setSnapshot] = useState<SwitcherSnapshot | null>(initialSnapshot ?? null);
  const [viewMode, setViewMode] = useState<ViewMode>(
    restoreState?.viewMode ??
      initialSnapshot?.settings.defaultViewMode ??
      DEFAULT_SETTINGS.defaultViewMode,
  );
  const [groupLayout, setGroupLayout] = useState<GroupLayoutMode>(
    restoreState?.groupLayout ??
      initialSnapshot?.settings.groupLayout ??
      DEFAULT_SETTINGS.groupLayout,
  );
  const [domainGranularity, setDomainGranularity] = useState<DomainGranularity>(
    restoreState?.domainGranularity ??
      initialSnapshot?.settings.domainGranularity ??
      DEFAULT_SETTINGS.domainGranularity,
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    restoreState?.selectedSectionId ?? null,
  );
  const [query, setQuery] = useState(restoreState?.query ?? '');
  const [selectedIndex, setSelectedIndex] = useState(restoreState?.selectedIndex ?? 0);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(
    restoreState?.collapsedSections ?? {},
  );
  const [searchFocused, setSearchFocused] = useState(false);
  const [groupMenuTab, setGroupMenuTab] = useState<TabItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [undoCount, setUndoCount] = useState<number>(0);
  const [viewInitialized, setViewInitialized] = useState(
    Boolean(initialSnapshot || restoreState),
  );
  const [peekBanner, setPeekBanner] = useState<PeekBannerState>(() => {
    if (restoreState?.activePeekTabId !== null && restoreState?.activePeekTabId !== undefined) {
      const matched = initialSnapshot?.tabs.find((item) => item.id === restoreState.activePeekTabId);
      if (matched) return { kind: 'peeking', tab: matched };
    }
    return { kind: 'idle' };
  });
  const [ghostActive, setGhostActive] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const sidebarScrollRef = useRef<HTMLElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const toastTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const ghostTimerRef = useRef<number | null>(null);
  const ghostActiveRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(restoreState?.pointer ?? null);
  const ghostOriginPointerRef = useRef<{ x: number; y: number } | null>(
    restoreState?.pointer ?? null,
  );
  const lastPeekedTabIdRef = useRef<number | null>(restoreState?.activePeekTabId ?? null);
  const hasPeekActivityRef = useRef<boolean>(
    restoreState?.activePeekTabId !== null && restoreState?.activePeekTabId !== undefined,
  );
  const hasUserNavigatedRef = useRef(false);
  const lastStepSignalRef = useRef(stepSignal);
  const prevViewModeRef = useRef<ViewMode>(viewMode);
  const prevQueryRef = useRef<string>(query);
  const skipInitialScrollIntoViewRef = useRef(Boolean(restoreState));

  ghostActiveRef.current = ghostActive;

  const settings = snapshot?.settings ?? DEFAULT_SETTINGS;
  const nativeGroupEnabled = settings.enableNativeGroupActions;
  const resolvedTheme = useResolvedTheme(settings.theme);

  const liveOverlayStateRef = useRef({
    viewMode,
    groupLayout,
    domainGranularity,
    selectedSectionId,
    query,
    selectedIndex,
    collapsedSections,
    dock: settings.peekDock,
  });
  liveOverlayStateRef.current = {
    viewMode,
    groupLayout,
    domainGranularity,
    selectedSectionId,
    query,
    selectedIndex,
    collapsedSections,
    dock: settings.peekDock,
  };

  const showToast = useCallback((message: string, undoTabCount = 0) => {
    setToast(message);
    setUndoCount(undoTabCount);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(
      () => {
        setToast(null);
        setUndoCount(0);
        toastTimerRef.current = null;
      },
      undoTabCount > 0 ? 5500 : 2000,
    );
  }, []);

  const loadSnapshot = useCallback(async () => {
    try {
      const next = await sendRuntimeMessage<SwitcherSnapshot>({ type: 'GET_SNAPSHOT' });
      setSnapshot(next);
      if (!viewInitialized) {
        setViewMode(next.settings.defaultViewMode);
        setGroupLayout(next.settings.groupLayout);
        setDomainGranularity(next.settings.domainGranularity);
        setViewInitialized(true);
      }
      return next;
    } catch (err) {
      showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      return null;
    }
  }, [showToast, viewInitialized]);

  const cancelGhostTimer = useCallback(() => {
    if (ghostTimerRef.current !== null) {
      window.clearTimeout(ghostTimerRef.current);
      ghostTimerRef.current = null;
    }
  }, []);

  const wakeFromGhost = useCallback(() => {
    cancelGhostTimer();
    if (ghostActiveRef.current) {
      setGhostActive(false);
      ghostOriginPointerRef.current = null;
    }
  }, [cancelGhostTimer]);

  const scheduleAutoGhost = useCallback(() => {
    if (
      !isOverlayPeek ||
      !settings.peekAutoGhost ||
      groupMenuTab !== null ||
      !hasPeekActivityRef.current
    ) {
      return;
    }
    cancelGhostTimer();
    ghostTimerRef.current = window.setTimeout(() => {
      ghostTimerRef.current = null;
      if (lastPointerRef.current) {
        ghostOriginPointerRef.current = { ...lastPointerRef.current };
      }
      setGhostActive(true);
    }, settings.peekGhostDelayMs);
  }, [
    isOverlayPeek,
    settings.peekAutoGhost,
    settings.peekGhostDelayMs,
    groupMenuTab,
    cancelGhostTimer,
  ]);

  const handleUserActivity = useCallback(() => {
    wakeFromGhost();
    if (hasPeekActivityRef.current) {
      scheduleAutoGhost();
    }
  }, [wakeFromGhost, scheduleAutoGhost]);

  useLayoutEffect(() => {
    if (!restoreState) return;
    if (sidebarScrollRef.current && restoreState.sidebarScrollTop > 0) {
      sidebarScrollRef.current.scrollTop = restoreState.sidebarScrollTop;
    }
    if (listScrollRef.current && restoreState.listScrollTop > 0) {
      listScrollRef.current.scrollTop = restoreState.listScrollTop;
    }
  }, []);

  useEffect(() => {
    if (!initialSnapshot) {
      void loadSnapshot();
    }
    if (restoreState?.activePeekTabId !== null && restoreState?.activePeekTabId !== undefined) {
      scheduleAutoGhost();
    }
    const timer = window.setTimeout(() => {
      if (
        settings.showSearchBar &&
        !(hostMode === 'overlay' && settings.triggerMode === 'hold-release')
      ) {
        searchInputRef.current?.focus();
      } else {
        rootRef.current?.focus();
      }
    }, 10);

    // Live sync when tabs/titles/groups change while panel is open
    const handleLiveMessage = (msg: { type?: string } | undefined) => {
      if (msg?.type === 'SNAPSHOT_UPDATED') {
        void sendRuntimeMessage<SwitcherSnapshot>({ type: 'GET_SNAPSHOT' })
          .then((next) => {
            setSnapshot(next);
          })
          .catch(() => {});
      }
      return false;
    };
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(handleLiveMessage);
    }

    return () => {
      window.clearTimeout(timer);
      if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.removeListener(handleLiveMessage);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
      if (peekTimerRef.current !== null) {
        window.clearTimeout(peekTimerRef.current);
      }
      if (ghostTimerRef.current !== null) {
        window.clearTimeout(ghostTimerRef.current);
      }
    };
  }, []);

  const cancelPendingPeek = useCallback(() => {
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  const schedulePeekTab = useCallback(
    (tab: TabItem, delayMs: number, explicitIndex?: number) => {
      cancelPendingPeek();
      if (tab.id === lastPeekedTabIdRef.current) {
        if (isOverlayPeek) scheduleAutoGhost();
        return;
      }
      if (settings.peekSkipDiscarded && tab.discarded) {
        wakeFromGhost();
        setPeekBanner({ kind: 'skipped-discarded', tab });
        return;
      }
      peekTimerRef.current = window.setTimeout(() => {
        peekTimerRef.current = null;
        if (isOverlayPeek) {
          const live = liveOverlayStateRef.current;
          const state: OverlayPeekState = {
            viewMode: live.viewMode,
            groupLayout: live.groupLayout,
            domainGranularity: live.domainGranularity,
            selectedSectionId: live.selectedSectionId,
            query: live.query,
            selectedIndex: explicitIndex ?? live.selectedIndex,
            collapsedSections: live.collapsedSections,
            sidebarScrollTop: sidebarScrollRef.current?.scrollTop ?? 0,
            listScrollTop: listScrollRef.current?.scrollTop ?? 0,
            activePeekTabId: tab.id,
            dock: live.dock,
            pointer: lastPointerRef.current,
          };
          void sendRuntimeMessage<OverlayPeekTransferResult>({
            type: 'PEEK_OVERLAY_TAB',
            tabId: tab.id,
            windowId: tab.windowId,
            state,
          })
            .then((res) => {
              if (!res.ok) {
                wakeFromGhost();
                if (res.reason === 'restricted') {
                  setPeekBanner({ kind: 'skipped-restricted', tab });
                } else if (res.reason === 'cross-window') {
                  setPeekBanner({ kind: 'skipped-cross-window', tab });
                }
                return;
              }
              lastPeekedTabIdRef.current = tab.id;
              setPeekBanner({ kind: 'peeking', tab });
              scheduleAutoGhost();
            })
            .catch(() => {});
          return;
        }

        lastPeekedTabIdRef.current = tab.id;
        setPeekBanner({ kind: 'peeking', tab });
        void sendRuntimeMessage({
          type: 'PEEK_TAB',
          tabId: tab.id,
          windowId: tab.windowId,
        }).catch(() => {});
      }, delayMs);
    },
    [
      cancelPendingPeek,
      isOverlayPeek,
      settings.peekSkipDiscarded,
      scheduleAutoGhost,
      wakeFromGhost,
    ],
  );

  const handleRowHoverEnter = useCallback(
    (tab: TabItem, flatIndex: number) => {
      setSelectedIndex((prev) => (prev === flatIndex ? prev : flatIndex));
      if (!peekMode) return;
      hasPeekActivityRef.current = true;
      schedulePeekTab(tab, getPeekHoverDelayMs(settings.peekDelay), flatIndex);
    },
    [peekMode, schedulePeekTab, settings.peekDelay],
  );

  const handleRowHoverLeave = useCallback(() => {
    if (peekMode) {
      cancelPendingPeek();
    }
  }, [peekMode, cancelPendingPeek]);

  const handlePanelMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isOverlayPeek) return;
      const current = { x: e.clientX, y: e.clientY };
      if (ghostActiveRef.current) {
        if (
          !ghostOriginPointerRef.current ||
          hasPointerMovedBeyondThreshold(ghostOriginPointerRef.current, current, 8)
        ) {
          wakeFromGhost();
          scheduleAutoGhost();
        }
      } else if (
        hasPeekActivityRef.current &&
        (!lastPointerRef.current ||
          hasPointerMovedBeyondThreshold(lastPointerRef.current, current, 6))
      ) {
        scheduleAutoGhost();
      }
      lastPointerRef.current = current;
    },
    [isOverlayPeek, wakeFromGhost, scheduleAutoGhost],
  );

  const cancelSidebarHover = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const selectSidebarSection = useCallback(
    (sectionId: string | null) => {
      cancelSidebarHover();
      setSelectedSectionId(sectionId);
      setSelectedIndex(0);
    },
    [cancelSidebarHover],
  );

  const scheduleSidebarHover = useCallback(
    (sectionId: string | null) => {
      if (!settings.sidebarHoverSwitch || selectedSectionId === sectionId) return;
      cancelSidebarHover();
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        setSelectedSectionId(sectionId);
        setSelectedIndex(0);
      }, 60);
    },
    [settings.sidebarHoverSwitch, selectedSectionId, cancelSidebarHover],
  );

  useEffect(() => {
    if (prevViewModeRef.current !== viewMode) {
      prevViewModeRef.current = viewMode;
      setSelectedSectionId(null);
    }
  }, [viewMode]);

  const groupsById = useMemo(() => {
    const map = new Map<number, TabGroupInfo>();
    snapshot?.groups.forEach((g) => map.set(g.id, g));
    return map;
  }, [snapshot?.groups]);

  const filteredTabs = useMemo(() => {
    if (!snapshot) return [];
    return filterAndRankTabs(snapshot.tabs, groupsById, query);
  }, [snapshot, groupsById, query]);

  const isGroupedView = viewMode !== 'mru';

  const sections = useMemo(() => {
    if (!snapshot) return [];
    return buildGroupedSections(
      filteredTabs,
      snapshot.groups,
      snapshot.windows,
      viewMode,
      domainGranularity,
      {
        ungrouped: t('groupUngrouped'),
        internal: t('groupInternal'),
        untitledGroup: t('groupUntitled'),
        windowTitle: (index) => t('groupWindowTitle', String(index)),
      },
    );
  }, [snapshot, filteredTabs, viewMode, domainGranularity]);

  useEffect(() => {
    if (!snapshot) return;
    if (selectedSectionId && !sections.some((s) => s.id === selectedSectionId)) {
      setSelectedSectionId(null);
    }
  }, [snapshot, sections, selectedSectionId]);

  const isSearching = query.trim().length > 0;
  const matchedClosed = useMemo<RecentlyClosedItem[]>(() => {
    if (!isSearching || !snapshot?.recentlyClosed) return [];
    return filterRecentlyClosed(snapshot.recentlyClosed, query, 5);
  }, [isSearching, snapshot?.recentlyClosed, query]);
  const usesSectionFilter =
    isGroupedView && (groupLayout === 'sidebar' || groupLayout === 'pills') && !isSearching;

  const displayedSections = useMemo(() => {
    if (usesSectionFilter && selectedSectionId) {
      return sections.filter((s) => s.id === selectedSectionId);
    }
    return sections;
  }, [sections, usesSectionFilter, selectedSectionId]);

  const visibleTabs = useMemo(() => {
    const out: TabItem[] = [];
    for (const section of displayedSections) {
      const isCollapsed = !isSearching && Boolean(collapsedSections[section.id]);
      if (!isCollapsed) {
        out.push(...section.tabs);
      }
    }
    return out;
  }, [displayedSections, collapsedSections, isSearching]);

  const initialSelectedRef = useRef(Boolean(restoreState));
  useEffect(() => {
    if (!snapshot || initialSelectedRef.current || visibleTabs.length === 0) return;
    initialSelectedRef.current = true;
    const idx = isSearching
      ? 0
      : getInitialSelectionIndex(
          visibleTabs.map((item) => item.id),
          snapshot.activeTabId,
        );
    setSelectedIndex(Math.max(0, idx));
  }, [snapshot, visibleTabs, isSearching]);

  useEffect(() => {
    const queryChanged = prevQueryRef.current !== query;
    prevQueryRef.current = query;

    if (visibleTabs.length === 0) {
      setSelectedIndex(-1);
      return;
    }
    if (queryChanged && isSearching) {
      setSelectedIndex(0);
      return;
    }
    setSelectedIndex((prev) => {
      if (prev < 0) return 0;
      if (prev >= visibleTabs.length) return visibleTabs.length - 1;
      return prev;
    });
  }, [visibleTabs.length, isSearching, query]);

  useEffect(() => {
    if (stepSignal === lastStepSignalRef.current) return;
    lastStepSignalRef.current = stepSignal;
    hasUserNavigatedRef.current = true;
    if (visibleTabs.length > 0) {
      setSelectedIndex((prev) => (prev + 1) % visibleTabs.length);
    }
  }, [stepSignal, visibleTabs.length]);

  useEffect(() => {
    if (
      !peekMode ||
      settings.previewTrigger !== 'hover-and-keyboard' ||
      !hasUserNavigatedRef.current ||
      groupMenuTab !== null
    ) {
      return;
    }
    const tab = visibleTabs[selectedIndex];
    if (tab) {
      hasPeekActivityRef.current = true;
      schedulePeekTab(tab, Math.min(70, getPeekHoverDelayMs(settings.peekDelay)), selectedIndex);
    }
  }, [
    peekMode,
    settings.previewTrigger,
    settings.peekDelay,
    groupMenuTab,
    visibleTabs,
    selectedIndex,
    schedulePeekTab,
  ]);

  useEffect(() => {
    if (skipInitialScrollIntoViewRef.current) {
      skipInitialScrollIntoViewRef.current = false;
      return;
    }
    if (selectedIndex < 0) return;
    const el = rowRefs.current[selectedIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const moveSelection = useCallback(
    (delta: number) => {
      if (visibleTabs.length === 0) return;
      hasUserNavigatedRef.current = true;
      setSelectedIndex((prev) => {
        const base = prev < 0 ? 0 : prev;
        return (base + delta + visibleTabs.length) % visibleTabs.length;
      });
    },
    [visibleTabs.length],
  );

  const activateTab = useCallback(
    async (tab: TabItem) => {
      cancelPendingPeek();
      try {
        await sendRuntimeMessage({ type: 'ACTIVATE_TAB', tabId: tab.id, windowId: tab.windowId });
        onRequestClose('confirm');
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [cancelPendingPeek, onRequestClose, showToast],
  );

  const confirmSelected = useCallback(() => {
    const tab = visibleTabs[selectedIndex];
    if (tab) void activateTab(tab);
  }, [visibleTabs, selectedIndex, activateTab]);

  const quickJump = useCallback(
    (oneBased: number) => {
      const tab = visibleTabs[oneBased - 1];
      if (tab) void activateTab(tab);
    },
    [visibleTabs, activateTab],
  );

  const closeTabs = useCallback(
    async (tabIds: number[], _isGroup = false) => {
      if (tabIds.length === 0) return;
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({ type: 'CLOSE_TABS', tabIds });
        setSnapshot(next);
        showToast(t('toastClosedGroup', String(tabIds.length)), tabIds.length);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const handleUndoClose = useCallback(async () => {
    if (undoCount <= 0) return;
    const countToRestore = undoCount;
    setUndoCount(0);
    try {
      const res = await sendRuntimeMessage<{ restoredCount: number; snapshot: SwitcherSnapshot }>({
        type: 'UNDO_CLOSE_TABS',
        count: countToRestore,
      });
      setSnapshot(res.snapshot);
      if (res.restoredCount > 0) {
        showToast(t('toastRestoredTabs', String(res.restoredCount)));
      }
    } catch (err) {
      showToast(t('toastError', err instanceof Error ? err.message : String(err)));
    }
  }, [undoCount, showToast]);

  const handleRestoreClosedSession = useCallback(
    async (sessionId: string) => {
      cancelPendingPeek();
      try {
        await sendRuntimeMessage({ type: 'RESTORE_CLOSED_SESSION', sessionId });
        onRequestClose('confirm');
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [cancelPendingPeek, onRequestClose, showToast],
  );

  const toggleMute = useCallback(
    async (tab: TabItem) => {
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({
          type: 'TOGGLE_MUTE',
          tabId: tab.id,
          muted: !tab.muted,
        });
        setSnapshot(next);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const togglePin = useCallback(
    async (tab: TabItem) => {
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({
          type: 'TOGGLE_PIN',
          tabId: tab.id,
          pinned: !tab.pinned,
        });
        setSnapshot(next);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const runGroupByDomain = useCallback(
    async (targetDomainKey?: string) => {
      try {
        const res = await sendRuntimeMessage<
          DomainAutoGroupResult & { snapshot: SwitcherSnapshot }
        >({
          type: 'GROUP_BY_DOMAIN',
          targetDomainKey,
          granularity: domainGranularity,
        });
        setSnapshot(res.snapshot);
        if (res.groupedTabCount > 0) {
          showToast(
            t('toastGroupedResult', [String(res.groupedTabCount), String(res.groupCount)]),
          );
        } else {
          showToast(t('toastGroupedNone'));
        }
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast, domainGranularity],
  );

  const switchDomainGranularity = useCallback((next: DomainGranularity) => {
    setDomainGranularity(next);
    setSelectedSectionId(null);
    setSnapshot((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, domainGranularity: next } } : prev,
    );
    void sendRuntimeMessage({
      type: 'SAVE_SETTINGS',
      patch: { domainGranularity: next },
    }).catch(() => {});
  }, []);

  const closeNativeGroup = useCallback(
    async (groupId: number) => {
      try {
        const res = await sendRuntimeMessage<{ closedCount: number; snapshot: SwitcherSnapshot }>({
          type: 'CLOSE_GROUP',
          groupId,
        });
        setSnapshot(res.snapshot);
        showToast(t('toastClosedGroup', String(res.closedCount)), res.closedCount);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const moveTabToGroup = useCallback(
    async (tabId: number, groupId: number | null) => {
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({
          type: 'MOVE_TAB_TO_GROUP',
          tabId,
          groupId,
        });
        setSnapshot(next);
        setGroupMenuTab(null);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const createTabGroup = useCallback(
    async (tabId: number, title: string, color: ChromeGroupColor) => {
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({
          type: 'CREATE_TAB_GROUP',
          tabIds: [tabId],
          title,
          color,
        });
        setSnapshot(next);
        setGroupMenuTab(null);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const toggleSectionCollapse = useCallback((sectionId: string, nativeGroupId?: number) => {
    setCollapsedSections((prev) => {
      const nextCollapsed = !prev[sectionId];
      if (nativeGroupId !== undefined) {
        void sendRuntimeMessage({
          type: 'TOGGLE_GROUP_COLLAPSE',
          groupId: nativeGroupId,
          collapsed: nextCollapsed,
        }).catch(() => {});
      }
      return { ...prev, [sectionId]: nextCollapsed };
    });
  }, []);

  const cycleView = useCallback((delta: number) => {
    setViewMode((prev) => {
      const idx = VIEW_MODES.indexOf(prev);
      return VIEW_MODES[(idx + delta + VIEW_MODES.length) % VIEW_MODES.length] ?? 'mru';
    });
  }, []);

  const cycleLayout = useCallback(() => {
    const idx = LAYOUT_MODES.indexOf(groupLayout);
    const next = LAYOUT_MODES[(idx + 1) % LAYOUT_MODES.length] ?? 'cards';
    setGroupLayout(next);
    showToast(layoutLabel(next));
    void sendRuntimeMessage({
      type: 'SAVE_SETTINGS',
      patch: { groupLayout: next },
    }).catch(() => {});
  }, [groupLayout, showToast]);

  useKeyboardNav({
    enabled: true,
    paused: groupMenuTab !== null,
    hostMode,
    triggerMode: settings.triggerMode,
    shortcut: snapshot?.shortcut || DEFAULT_SHORTCUT,
    itemCount: visibleTabs.length,
    searchFocused,
    canUndoClose: undoCount > 0,
    onMove: moveSelection,
    onConfirm: confirmSelected,
    onCancel: () => {
      cancelPendingPeek();
      onRequestClose('cancel');
    },
    onQuickJump: quickJump,
    onCloseSelected: () => {
      const tab = visibleTabs[selectedIndex];
      if (tab) void closeTabs([tab.id]);
    },
    onUndoClose: () => void handleUndoClose(),
    onToggleMuteSelected: () => {
      const tab = visibleTabs[selectedIndex];
      if (tab) void toggleMute(tab);
    },
    onTogglePinSelected: () => {
      const tab = visibleTabs[selectedIndex];
      if (tab) void togglePin(tab);
    },
    onOpenGroupMenu: () => {
      if (!nativeGroupEnabled) return;
      const tab = visibleTabs[selectedIndex];
      if (tab) setGroupMenuTab(tab);
    },
    onCycleView: cycleView,
    onAutoGroupDomains: () => {
      if (!nativeGroupEnabled) return;
      void runGroupByDomain();
    },
  });

  const viewLabel = (mode: ViewMode): string => {
    switch (mode) {
      case 'mru':
        return t('viewMru');
      case 'tabGroups':
        return t('viewTabGroups');
      case 'window':
        return t('viewWindow');
      case 'domain':
        return t('viewDomain');
    }
  };

  const multiWindow = (snapshot?.windows.length ?? 0) > 1;
  const isHoldReleaseActive = hostMode === 'overlay' && settings.triggerMode === 'hold-release';

  const overlayHeight =
    settings.panelSize === 'compact'
      ? 'min(520px, calc(100vh - 56px))'
      : settings.panelSize === 'wide'
        ? 'min(760px, calc(100vh - 48px))'
        : 'min(640px, calc(100vh - 56px))';
  const isCenteredOverlayPeek = isOverlayPeek && settings.peekDock === 'center';
  const overlayWidth =
    isOverlayPeek && !isCenteredOverlayPeek
      ? computePeekOverlayWidth(isGroupedView, groupLayout, settings.panelSize)
      : computeOverlayWidth(isGroupedView, groupLayout, settings.panelSize);
  const sidebarWidthPx =
    hostMode === 'popup'
      ? Math.min(settings.sidebarWidth, 190)
      : peekMode && !isCenteredOverlayPeek
        ? Math.min(settings.sidebarWidth, 200)
        : settings.sidebarWidth;

  const peekBannerText = (() => {
    if (peekBanner.kind === 'skipped-discarded') {
      return t('peekStatusSkippedDiscarded', peekBanner.tab.title);
    }
    if (peekBanner.kind === 'skipped-restricted') {
      return t('peekStatusSkippedRestricted', peekBanner.tab.title);
    }
    if (peekBanner.kind === 'skipped-cross-window') {
      return t('peekStatusSkippedCrossWindow', peekBanner.tab.title);
    }
    if (peekBanner.kind === 'peeking') {
      const label =
        multiWindow && peekBanner.tab.windowId !== snapshot?.currentWindowId
          ? `${t('groupWindowTitle', String(peekBanner.tab.windowIndex))} · ${peekBanner.tab.title}`
          : peekBanner.tab.title;
      return t('peekStatusActive', label);
    }
    return t('peekBannerHint');
  })();

  const isSkippedBanner =
    peekBanner.kind === 'skipped-discarded' ||
    peekBanner.kind === 'skipped-restricted' ||
    peekBanner.kind === 'skipped-cross-window';

  rowRefs.current = [];
  let runningFlatIndex = 0;

  const renderSectionTitle = (section: TabSection) => {
    if (section.kind === 'domain' && settings.highlightSubdomainPrefix) {
      const parts = splitDomainDisplay(section.title);
      if (parts.secondary) {
        return (
          <span class="truncate">
            <span class="font-semibold text-[var(--et-text)]">{parts.primary}</span>
            <span class="font-normal text-[var(--et-text-faint)]">{parts.secondary}</span>
          </span>
        );
      }
    }
    return <span class="truncate">{section.title}</span>;
  };

  const renderSectionCard = (section: TabSection, barPosition: 'left' | 'top') => {
    const isCollapsed = !isSearching && Boolean(collapsedSections[section.id]);
    const fav = sectionFavicon(section);

    return (
      <div
        key={section.id}
        data-grp-accent={section.color ?? 'grey'}
        data-bar={barPosition}
        class="et-group-card flex flex-col"
      >
        <GroupHeader
          section={section}
          collapsed={isCollapsed}
          faviconUrl={fav}
          highlightSubdomainPrefix={settings.highlightSubdomainPrefix}
          onToggleCollapse={() => toggleSectionCollapse(section.id, section.nativeGroupId)}
          onGroupDomain={
            nativeGroupEnabled && section.kind === 'domain' && section.domainKey
              ? () => void runGroupByDomain(section.domainKey)
              : undefined
          }
          onCloseSectionTabs={
            section.kind === 'nativeGroup' && section.nativeGroupId !== undefined
              ? () => void closeNativeGroup(section.nativeGroupId!)
              : section.kind === 'domain'
                ? () =>
                    void closeTabs(
                      section.tabs.map((item) => item.id),
                      true,
                    )
                : undefined
          }
        />

        {!isCollapsed && (
          <div class="flex flex-col p-[5px]" style={{ gap: 'var(--et-row-gap)' }}>
            {section.tabs.map((tab) => {
              const flatIndex = runningFlatIndex;
              runningFlatIndex += 1;
              const isSelected = flatIndex === selectedIndex;
              const quickNumber = flatIndex < 9 ? flatIndex + 1 : undefined;
              const groupInfo = tab.groupId !== -1 ? groupsById.get(tab.groupId) : undefined;
              const isRedundantDomainPill =
                viewMode === 'domain' &&
                Boolean(
                  groupInfo &&
                    section.domainKey &&
                    groupInfo.title.trim().toLowerCase() === section.domainKey.toLowerCase(),
                );

              return (
                <TabRow
                  key={tab.id}
                  tab={tab}
                  groupInfo={groupInfo}
                  selected={isSelected}
                  quickNumber={quickNumber}
                  highlightQuery={isSearching ? query : undefined}
                  showWindowBadge={settings.showWindowBadge}
                  showGroupBadge={settings.showGroupBadge}
                  showQuickNumbers={settings.showQuickNumbers}
                  multiWindow={multiWindow}
                  hideGroupPill={viewMode === 'tabGroups' || isRedundantDomainPill}
                  showGroupAction={nativeGroupEnabled}
                  settings={settings}
                  onSelect={() => setSelectedIndex(flatIndex)}
                  onActivate={() => void activateTab(tab)}
                  onClose={() => void closeTabs([tab.id])}
                  onToggleMute={() => void toggleMute(tab)}
                  onTogglePin={() => void togglePin(tab)}
                  onOpenGroupMenu={() => setGroupMenuTab(tab)}
                  onHoverEnter={() => handleRowHoverEnter(tab, flatIndex)}
                  onHoverLeave={handleRowHoverLeave}
                  rowRef={(el) => {
                    rowRefs.current[flatIndex] = el;
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderRecentlyClosedBlock = () => {
    if (!isSearching || matchedClosed.length === 0) return null;
    return (
      <div class="et-group-card mt-[8px] flex flex-col" data-grp-accent="grey" data-bar="left">
        <div class="flex h-[28px] items-center justify-between border-b border-[var(--et-divider)] bg-[var(--et-card-header-bg)] px-[10px] text-[11px] font-semibold text-[var(--et-text-muted)]">
          <span>{t('recentlyClosedTitle')}</span>
          <span class="rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[0.5px] text-[10px] tabular-nums">
            {matchedClosed.length}
          </span>
        </div>
        <div class="flex flex-col p-[5px]" style={{ gap: 'var(--et-row-gap)' }}>
          {matchedClosed.map((item) => {
            const pathHint = formatCompactUrlPath(item.url);
            const hasFav = isValidFaviconUrl(item.favIconUrl);
            return (
              <button
                key={item.sessionId}
                type="button"
                onClick={() => void handleRestoreClosedSession(item.sessionId)}
                style={{
                  height: 'var(--et-row-height)',
                  paddingLeft: 'var(--et-row-px)',
                  paddingRight: 'var(--et-row-px)',
                }}
                class="flex w-full items-center justify-between gap-[8px] rounded-[8px] border border-transparent bg-transparent text-left transition-colors hover:bg-[var(--et-surface-hover)] cursor-pointer"
              >
                <div class="flex min-w-0 flex-1 items-center gap-[9px] opacity-80">
                  <div
                    style={{ width: 'var(--et-icon-size)', height: 'var(--et-icon-size)' }}
                    class="flex shrink-0 items-center justify-center overflow-hidden rounded-[4px]"
                  >
                    {hasFav ? (
                      <img
                        src={item.favIconUrl}
                        alt=""
                        width={16}
                        height={16}
                        class="h-full w-full object-contain"
                      />
                    ) : (
                      <span class="text-[11px] text-[var(--et-text-faint)]">↺</span>
                    )}
                  </div>
                  <div class="flex min-w-0 flex-1 items-baseline gap-[8px]">
                    <span
                      style={{ fontSize: 'var(--et-font-row)' }}
                      class="truncate font-medium text-[var(--et-text)]"
                      title={item.title}
                    >
                      <HighlightText text={item.title} query={query} />
                    </span>
                    {pathHint && (
                      <span
                        class="max-w-[180px] shrink-0 truncate text-[11px] text-[var(--et-text-faint)]"
                        title={item.url}
                      >
                        <HighlightText text={pathHint} query={query} allowFuzzy={false} />
                      </span>
                    )}
                  </div>
                </div>
                <span class="shrink-0 rounded-[5px] bg-[var(--et-accent-fill)] px-[7px] py-[1.5px] text-[10px] font-semibold text-[var(--et-accent)]">
                  {t('actionRestoreTab')}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMruRows = () => (
    <div
      ref={listScrollRef}
      class="et-scroll h-full min-h-0 flex-1 overflow-y-auto px-[9px] py-[7px]"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--et-row-gap)' }}
    >
      {filteredTabs.map((tab) => {
        const flatIndex = runningFlatIndex;
        runningFlatIndex += 1;
        const isSelected = flatIndex === selectedIndex;
        const quickNumber = flatIndex < 9 ? flatIndex + 1 : undefined;
        const groupInfo = tab.groupId !== -1 ? groupsById.get(tab.groupId) : undefined;

        return (
          <TabRow
            key={tab.id}
            tab={tab}
            groupInfo={groupInfo}
            selected={isSelected}
            quickNumber={quickNumber}
            highlightQuery={isSearching ? query : undefined}
            showWindowBadge={settings.showWindowBadge}
            showGroupBadge={settings.showGroupBadge}
            showQuickNumbers={settings.showQuickNumbers}
            multiWindow={multiWindow}
            showGroupAction={nativeGroupEnabled}
            settings={settings}
            onSelect={() => setSelectedIndex(flatIndex)}
            onActivate={() => void activateTab(tab)}
            onClose={() => void closeTabs([tab.id])}
            onToggleMute={() => void toggleMute(tab)}
            onTogglePin={() => void togglePin(tab)}
            onOpenGroupMenu={() => setGroupMenuTab(tab)}
            onHoverEnter={() => handleRowHoverEnter(tab, flatIndex)}
            onHoverLeave={handleRowHoverLeave}
            rowRef={(el) => {
              rowRefs.current[flatIndex] = el;
            }}
          />
        );
      })}
      {renderRecentlyClosedBlock()}
    </div>
  );

  const emptyBlock = (
    <div class="py-[36px] text-center text-[12px] text-[var(--et-text-faint)]">
      {isSearching ? t('emptyNoMatches') : t('emptyNoTabs')}
    </div>
  );

  const useGridCols = hostMode !== 'popup' && groupLayout === 'grid';
  const ghostVars = isOverlayPeek
    ? buildGhostStyleVars(settings.peekGhostDurationMs, settings.peekGhostDepth)
    : undefined;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      data-theme={resolvedTheme}
      data-accent={settings.accentColor}
      data-glass={settings.glassStyle}
      data-density={settings.density}
      data-peek-opacity={isOverlayPeek ? settings.peekOpacity : undefined}
      data-ghost={isOverlayPeek && ghostActive ? 'true' : 'false'}
      data-ghost-depth={isOverlayPeek ? settings.peekGhostDepth : undefined}
      onMouseMove={handlePanelMouseMove}
      onWheel={handleUserActivity}
      onKeyDown={handleUserActivity}
      style={
        hostMode === 'overlay'
          ? {
              width: overlayWidth,
              height: overlayHeight,
              maxWidth: isOverlayPeek && !isCenteredOverlayPeek ? 'min(660px, 92vw)' : '94vw',
              maxHeight: 'calc(100vh - 48px)',
              ...(ghostVars as Record<string, string>),
            }
          : undefined
      }
      class={`et-root relative flex flex-col overflow-hidden outline-none ${
        hostMode === 'overlay'
          ? 'rounded-[15px] et-glass'
          : 'h-screen w-full bg-[var(--et-panel-bg)]'
      }`}
    >
      {/* Live Peek dynamic status bar + one-click restore */}
      {peekMode && (
        <div
          class={`et-ghost-fade relative shrink-0 flex items-center justify-between gap-[8px] border-b border-[var(--et-divider)] px-[12px] py-[5px] text-[11px] font-medium ${
            isSkippedBanner
              ? 'bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)]'
              : 'bg-[var(--et-accent-fill)] text-[var(--et-accent)]'
          }`}
        >
          <div class="flex min-w-0 flex-1 items-center gap-[6px]">
            <span
              class={`h-[6px] w-[6px] shrink-0 rounded-full ${
                isSkippedBanner ? 'bg-[var(--et-text-faint)]' : 'bg-[var(--et-accent)]'
              }`}
            />
            <span class="truncate" title={peekBannerText}>
              {peekBannerText}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              cancelPendingPeek();
              onRequestClose('cancel');
            }}
            class="shrink-0 rounded-[5px] border border-[var(--et-accent-ring)] bg-[var(--et-panel-bg)] px-[7px] py-[1.5px] text-[10px] font-semibold text-[var(--et-accent)] transition-colors hover:bg-[var(--et-accent)] hover:text-white"
          >
            {t('peekRestoreBtn')}
          </button>
          {isOverlayPeek && settings.peekAutoGhost && (
            <div class="et-peek-progress" aria-hidden="true" />
          )}
        </div>
      )}

      {/* Fallback notice on restricted pages */}
      {!peekMode && hostMode !== 'overlay' && snapshot?.isRestrictedFallback && (
        <div class="shrink-0 border-b border-[var(--et-divider)] bg-[var(--et-accent-fill)] px-[14px] py-[5px] text-[11px] text-[var(--et-text-muted)]">
          {t('fallbackNotice')}
        </div>
      )}

      {/* Search bar (optional via settings) */}
      {settings.showSearchBar && (
        <div class="et-ghost-fade shrink-0 flex items-center gap-[10px] border-b border-[var(--et-divider)] px-[14px] py-[11px]">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            class="shrink-0 text-[var(--et-text-faint)]"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5" />
            <path
              d="M10.7 10.7L13.7 13.7"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchAriaLabel')}
            class="h-[24px] min-w-0 flex-1 bg-transparent text-[14px] text-[var(--et-text)] placeholder:text-[var(--et-text-faint)] outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              class="flex h-[20px] w-[20px] items-center justify-center rounded-full bg-[var(--et-badge-bg)] text-[12px] text-[var(--et-text-muted)] hover:text-[var(--et-text)]"
            >
              ×
            </button>
          ) : snapshot?.shortcut ? (
            <kbd class="et-kbd shrink-0">{snapshot.shortcut}</kbd>
          ) : null}
        </div>
      )}

      {/* View switcher, layout switcher & domain auto-group bar */}
      <div class="et-ghost-fade shrink-0 flex items-center justify-between gap-[8px] border-b border-[var(--et-divider)] px-[12px] py-[7px]">
        <div class="flex items-center gap-[2px] rounded-[8px] bg-[var(--et-surface-subtle)] p-[2.5px]">
          {VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              style={
                viewMode === mode
                  ? {
                      background: 'var(--et-seg-active-bg)',
                      boxShadow: 'var(--et-seg-active-shadow)',
                    }
                  : undefined
              }
              class={`rounded-[6px] px-[9px] py-[3px] text-[11px] whitespace-nowrap transition-colors ${
                viewMode === mode
                  ? 'font-semibold text-[var(--et-text)]'
                  : 'font-medium text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
              }`}
            >
              {viewLabel(mode)}
            </button>
          ))}
        </div>

        <div class="flex items-center gap-[5px]">
          {viewMode === 'domain' && (
            <div
              class="flex items-center gap-[1px] rounded-[7px] bg-[var(--et-surface-subtle)] p-[2px]"
              title={t('domainToggleTitle')}
            >
              <button
                type="button"
                onClick={() => switchDomainGranularity('etld1')}
                style={
                  domainGranularity === 'etld1'
                    ? {
                        background: 'var(--et-seg-active-bg)',
                        boxShadow: 'var(--et-seg-active-shadow)',
                      }
                    : undefined
                }
                class={`rounded-[5px] px-[7px] py-[2px] text-[10px] whitespace-nowrap transition-colors ${
                  domainGranularity === 'etld1'
                    ? 'font-semibold text-[var(--et-text)]'
                    : 'font-medium text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
                }`}
              >
                {t('domainToggleRoot')}
              </button>
              <button
                type="button"
                onClick={() => switchDomainGranularity('subdomain')}
                style={
                  domainGranularity !== 'etld1'
                    ? {
                        background: 'var(--et-seg-active-bg)',
                        boxShadow: 'var(--et-seg-active-shadow)',
                      }
                    : undefined
                }
                class={`rounded-[5px] px-[7px] py-[2px] text-[10px] whitespace-nowrap transition-colors ${
                  domainGranularity !== 'etld1'
                    ? 'font-semibold text-[var(--et-text)]'
                    : 'font-medium text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
                }`}
              >
                {t('domainToggleSub')}
              </button>
            </div>
          )}

          {nativeGroupEnabled && (
            <button
              type="button"
              onClick={() => void runGroupByDomain()}
              title={t('actionAutoGroupDomains')}
              class="flex h-[26px] items-center gap-[5px] rounded-[7px] bg-[var(--et-accent-fill)] px-[8px] text-[11px] font-medium whitespace-nowrap text-[var(--et-accent)] hover:opacity-85"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2" y="2.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="9" y="2.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="2" y="9.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="9" y="9.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
              </svg>
              <span>{t('actionAutoGroupDomains')}</span>
            </button>
          )}

          {isGroupedView && (
            <button
              type="button"
              onClick={cycleLayout}
              title={`${t('actionCycleLayout')}: ${layoutLabel(groupLayout)}`}
              aria-label={t('actionCycleLayout')}
              class="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                {groupLayout === 'sidebar' ? (
                  <>
                    <rect x="2" y="2.5" width="4" height="11" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="7.5" y="2.5" width="6.5" height="11" rx="1" stroke="currentColor" stroke-width="1.35" />
                  </>
                ) : groupLayout === 'grid' ? (
                  <>
                    <rect x="2" y="2.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="9" y="2.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="2" y="9" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="9" y="9" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.35" />
                  </>
                ) : groupLayout === 'pills' ? (
                  <>
                    <rect x="2" y="2.5" width="4.5" height="2.5" rx="1.25" fill="currentColor" />
                    <rect x="7.5" y="2.5" width="4.5" height="2.5" rx="1.25" stroke="currentColor" stroke-width="1.1" />
                    <rect x="2" y="6.8" width="12" height="6.7" rx="1.2" stroke="currentColor" stroke-width="1.35" />
                  </>
                ) : (
                  <>
                    <rect x="2" y="2.5" width="12" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.35" />
                    <rect x="2" y="9" width="12" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.35" />
                  </>
                )}
              </svg>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              void sendRuntimeMessage({ type: 'OPEN_OPTIONS_PAGE' }).then(() => {
                if (hostMode !== 'overlay') onRequestClose();
              });
            }}
            title={t('actionOpenSettings')}
            aria-label={t('actionOpenSettings')}
            class="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="2.2" stroke="currentColor" stroke-width="1.4" />
              <path
                d="M8 1.8V3.2M8 12.8V14.2M1.8 8H3.2M12.8 8H14.2M3.6 3.6L4.6 4.6M11.4 11.4L12.4 12.4M12.4 3.6L11.4 4.6M4.6 11.4L3.6 12.4"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Scheme D: Top horizontal pill directory */}
      {isGroupedView && groupLayout === 'pills' && sections.length > 0 && (
        <div class="shrink-0 et-scroll-x flex items-center gap-[6px] overflow-x-auto border-b border-[var(--et-divider)] px-[12px] py-[7px]">
          <button
            type="button"
            onClick={() => setSelectedSectionId(null)}
            class={`inline-flex shrink-0 items-center gap-[5px] rounded-full border px-[10px] py-[3px] text-[11px] font-medium transition-colors ${
              selectedSectionId === null
                ? 'border-[var(--et-accent)] bg-[var(--et-accent-fill)] text-[var(--et-accent)]'
                : 'border-[var(--et-card-border)] bg-[var(--et-card-bg)] text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
            }`}
          >
            <span>{t('groupAll')}</span>
            <span class="tabular-nums opacity-75">{filteredTabs.length}</span>
          </button>

          {sections.map((section) => {
            const active = selectedSectionId === section.id;
            const fav = sectionFavicon(section);
            return (
              <button
                key={section.id}
                type="button"
                data-grp-accent={section.color ?? 'grey'}
                onClick={() => setSelectedSectionId(active ? null : section.id)}
                title={section.title}
                class={`inline-flex shrink-0 items-center gap-[6px] rounded-full border px-[10px] py-[3px] text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--et-grp-accent)] bg-[var(--et-accent-fill)] text-[var(--et-text)]'
                    : 'border-[var(--et-card-border)] bg-[var(--et-card-bg)] text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
                }`}
              >
                {fav ? (
                  <img
                    src={fav}
                    alt=""
                    width={13}
                    height={13}
                    class="h-[13px] w-[13px] shrink-0 rounded-[3px] object-contain"
                  />
                ) : (
                  <span
                    data-color={section.color ?? 'grey'}
                    class="et-grp-dot h-[7px] w-[7px] shrink-0 rounded-full"
                  />
                )}
                <span class="max-w-[160px] truncate">{renderSectionTitle(section)}</span>
                <span class="tabular-nums opacity-70">{section.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main list area */}
      {!snapshot || visibleTabs.length === 0 ? (
        <div class="et-scroll flex-1 overflow-y-auto px-[12px] py-[10px]">
          {snapshot ? (matchedClosed.length > 0 ? renderRecentlyClosedBlock() : emptyBlock) : null}
        </div>
      ) : !isGroupedView ? (
        renderMruRows()
      ) : groupLayout === 'sidebar' ? (
        /* Scheme B: Roomy left group directory + right tab cards */
        <div class="flex min-h-0 flex-1 overflow-hidden">
          <aside
            ref={sidebarScrollRef}
            style={{ width: `${sidebarWidthPx}px` }}
            onMouseLeave={cancelSidebarHover}
            class="et-ghost-fade et-scroll h-full min-h-0 shrink-0 overflow-y-auto border-r border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[8px] space-y-[3px]"
          >
            <button
              type="button"
              data-active={selectedSectionId === null ? 'true' : 'false'}
              data-grp-accent="blue"
              onClick={() => selectSidebarSection(null)}
              onMouseEnter={() => scheduleSidebarHover(null)}
              style={{
                ['--et-grp-accent' as string]: 'var(--et-accent)',
              }}
              class="et-sidebar-item"
            >
              <span class="truncate font-semibold">{t('groupAll')}</span>
              <span class="shrink-0 rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1px] text-[10px] font-semibold tabular-nums text-[var(--et-text-muted)]">
                {filteredTabs.length}
              </span>
            </button>

            <div class="my-[5px] h-[1px] bg-[var(--et-divider)] mx-[6px]" />

            {sections.map((section) => {
              const active = selectedSectionId === section.id;
              const fav = sectionFavicon(section);
              return (
                <button
                  key={section.id}
                  type="button"
                  data-active={active ? 'true' : 'false'}
                  data-grp-accent={section.color ?? 'grey'}
                  onClick={() => selectSidebarSection(section.id)}
                  onMouseEnter={() => scheduleSidebarHover(section.id)}
                  title={section.title}
                  class="et-sidebar-item"
                >
                  <span class="flex min-w-0 flex-1 items-center gap-[8px]">
                    {fav ? (
                      <span class="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[5px] bg-[var(--et-surface-subtle)]">
                        <img
                          src={fav}
                          alt=""
                          width={14}
                          height={14}
                          class="h-[14px] w-[14px] rounded-[2px] object-contain"
                        />
                      </span>
                    ) : (
                      <span class="flex h-[20px] w-[20px] shrink-0 items-center justify-center">
                        <span
                          data-color={section.color ?? 'grey'}
                          class="et-grp-dot h-[8px] w-[8px] rounded-full"
                        />
                      </span>
                    )}
                    {renderSectionTitle(section)}
                  </span>
                  <span class="shrink-0 rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1px] text-[10px] font-semibold tabular-nums text-[var(--et-text-faint)]">
                    {section.count}
                  </span>
                </button>
              );
            })}
          </aside>

          <div
            ref={listScrollRef}
            role="listbox"
            class="et-scroll h-full min-h-0 flex-1 min-w-0 overflow-y-auto p-[10px] flex flex-col gap-[10px]"
          >
            {displayedSections.map((section) => renderSectionCard(section, 'left'))}
            {renderRecentlyClosedBlock()}
          </div>
        </div>
      ) : groupLayout === 'grid' ? (
        /* Scheme C: Multi-column bento group card wall */
        <div
          ref={listScrollRef}
          role="listbox"
          class="et-scroll h-full min-h-0 flex-1 overflow-y-auto p-[12px]"
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: useGridCols ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
              gridAutoRows: 'max-content',
              gap: '10px',
              alignItems: 'start',
            }}
          >
            {displayedSections.map((section) => renderSectionCard(section, 'top'))}
          </div>
          {renderRecentlyClosedBlock()}
        </div>
      ) : (
        /* Scheme A & D: Vertical independent color-bar group cards */
        <div
          ref={listScrollRef}
          role="listbox"
          class="et-scroll h-full min-h-0 flex-1 overflow-y-auto p-[10px] flex flex-col gap-[10px]"
        >
          {displayedSections.map((section) => renderSectionCard(section, 'left'))}
          {renderRecentlyClosedBlock()}
        </div>
      )}

      {/* Footer keyboard hints */}
      <div class="et-ghost-fade shrink-0 flex items-center justify-between gap-[8px] border-t border-[var(--et-divider)] px-[13px] py-[7px] text-[10px] text-[var(--et-text-faint)]">
        <div class="flex items-center gap-[12px]">
          <span class="inline-flex items-center gap-[4px]">
            <kbd class="et-kbd">↑↓</kbd>
            {t('footerNavigate')}
          </span>
          <span class="inline-flex items-center gap-[4px]">
            <kbd class="et-kbd">{isHoldReleaseActive ? 'Release' : '↵'}</kbd>
            {isHoldReleaseActive ? t('footerRelease') : t('footerSwitch')}
          </span>
          {nativeGroupEnabled && (
            <span class="inline-flex items-center gap-[4px]">
              <kbd class="et-kbd">{formatAltShortcut('G')}</kbd>
              {t('footerGroup')}
            </span>
          )}
          <span class="inline-flex items-center gap-[4px]">
            <kbd class="et-kbd">{formatAltShortcut('W')}</kbd>
            {t('footerClose')}
          </span>
        </div>
        <span class="inline-flex items-center gap-[4px]">
          <kbd class="et-kbd">Esc</kbd>
          {t('footerCancel')}
        </span>
      </div>

      {/* Toast notification (with optional Undo Close button) */}
      {toast && (
        <div
          class={`${
            undoCount > 0 ? 'pointer-events-auto' : 'pointer-events-none'
          } absolute bottom-[38px] left-1/2 -translate-x-1/2 flex items-center gap-[8px] rounded-full bg-[rgba(20,22,28,0.92)] px-[13px] py-[5px] text-[11px] font-medium text-white shadow-lg`}
        >
          <span>{toast}</span>
          {undoCount > 0 && (
            <button
              type="button"
              onClick={() => void handleUndoClose()}
              class="rounded-full bg-[var(--et-accent)] px-[8px] py-[1.5px] text-[10.5px] font-semibold text-white hover:opacity-90 cursor-pointer border-0"
            >
              {t('actionUndoClose')}
            </button>
          )}
        </div>
      )}

      {/* Inline native Tab Group menu */}
      {groupMenuTab && snapshot && (
        <GroupMenu
          tab={groupMenuTab}
          groups={snapshot.groups}
          onMoveToGroup={(groupId) => void moveTabToGroup(groupMenuTab.id, groupId)}
          onCreateGroup={(title, color) => void createTabGroup(groupMenuTab.id, title, color)}
          onClose={() => {
            setGroupMenuTab(null);
            if (settings.showSearchBar) searchInputRef.current?.focus();
            else rootRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
