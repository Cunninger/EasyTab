import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUT } from '../../core/defaults';
import { splitDomainDisplay } from '../../core/domain';
import { analyzeDuplicateTabs } from '../../core/duplicates';
import { buildGroupedSections } from '../../core/grouping';
import { t } from '../../core/i18n';
import { getInitialSelectionIndex } from '../../core/mru';
import { buildGhostStyleVars, computePeekOverlayWidth } from '../../core/peek';
import { filterAndRankTabs, filterRecentlyClosed } from '../../core/search';
import type {
  ChromeGroupColor,
  DomainAutoGroupResult,
  DomainGranularity,
  EasyTabSettings,
  GroupLayoutMode,
  HostMode,
  OverlayPeekState,
  PeekDockMode,
  RecentlyClosedItem,
  SwitcherSnapshot,
  TabGroupInfo,
  TabItem,
  TabSection,
  ViewMode,
} from '../../core/types';
import { sendRuntimeMessage } from '../api';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useLivePeekController } from '../hooks/useLivePeekController';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { GroupHeader } from './GroupHeader';
import { GroupMenu } from './GroupMenu';
import { RecentlyClosedSection } from './RecentlyClosedSection';
import { SwitcherFooter } from './SwitcherFooter';
import { layoutLabel, sectionFavicon, SwitcherToolbar } from './SwitcherToolbar';
import { TabRow } from './TabRow';

const VIEW_MODES: readonly ViewMode[] = ['mru', 'tabGroups', 'window', 'domain'];
const LAYOUT_MODES: readonly GroupLayoutMode[] = ['cards', 'sidebar', 'grid', 'pills'];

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
  if (panelSize === 'compact') return '780px';
  if (panelSize === 'wide') return '1020px';
  return '880px';
}

interface SwitcherAppProps {
  hostMode: HostMode;
  peekMode?: boolean;
  stepSignal?: number;
  restoreState?: OverlayPeekState;
  initialSnapshot?: SwitcherSnapshot;
  onPeekModeChange?: (enabled: boolean, dock: PeekDockMode) => void;
  onRequestClose: (reason?: 'confirm' | 'cancel' | 'backdrop') => void;
}

export function SwitcherApp({
  hostMode,
  peekMode = false,
  stepSignal = 0,
  restoreState,
  initialSnapshot,
  onPeekModeChange,
  onRequestClose,
}: SwitcherAppProps) {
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

  const searchInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const sidebarScrollRef = useRef<HTMLElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const toastTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const hasUserNavigatedRef = useRef(false);
  const lastStepSignalRef = useRef(stepSignal);
  const prevViewModeRef = useRef<ViewMode>(viewMode);
  const prevQueryRef = useRef<string>(query);
  const skipInitialScrollIntoViewRef = useRef(Boolean(restoreState));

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
    };
  }, []);

  const groupsById = useMemo(() => {
    const map = new Map<number, TabGroupInfo>();
    snapshot?.groups.forEach((g) => map.set(g.id, g));
    return map;
  }, [snapshot?.groups]);

  const duplicateAnalysis = useMemo(
    () =>
      snapshot
        ? analyzeDuplicateTabs(snapshot.tabs, snapshot.activeTabId)
        : {
            closableTabIds: [] as number[],
            duplicateTabIdSet: new Set<number>(),
            duplicateGroupCount: 0,
          },
    [snapshot],
  );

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
    if (prevViewModeRef.current !== viewMode) {
      prevViewModeRef.current = viewMode;
      setSelectedSectionId(null);
    }
  }, [viewMode]);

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

  const selectIndexIfChanged = useCallback((idx: number) => {
    setSelectedIndex((prev) => (prev === idx ? prev : idx));
  }, []);

  const handleSettingsUpdated = useCallback((nextSettings: EasyTabSettings) => {
    setSnapshot((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
  }, []);

  const {
    activePeekMode,
    isOverlayPeek,
    peekBanner,
    ghostActive,
    cancelPendingPeek,
    handleRowHoverEnter,
    handleRowHoverMove,
    handleRowHoverLeave,
    handlePanelMouseMove,
    handleUserActivity,
    toggleLivePeek,
  } = useLivePeekController({
    hostMode,
    initialPeekMode: peekMode,
    restoreState,
    initialSnapshot,
    settings,
    paused: groupMenuTab !== null,
    hasUserNavigatedRef,
    visibleTabs,
    selectedIndex,
    liveOverlayStateRef,
    sidebarScrollRef,
    listScrollRef,
    onSelectIndex: selectIndexIfChanged,
    onSettingsUpdated: handleSettingsUpdated,
    onHostPeekModeChange: onPeekModeChange,
    showToast,
  });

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
    async (tabIds: number[], toastKey: 'toastClosedGroup' | 'toastClosedDuplicates' = 'toastClosedGroup') => {
      if (tabIds.length === 0) return;
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({ type: 'CLOSE_TABS', tabIds });
        setSnapshot(next);
        showToast(t(toastKey, String(tabIds.length)), tabIds.length);
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
  );

  const handleCloseDuplicates = useCallback(() => {
    if (duplicateAnalysis.closableTabIds.length === 0) return;
    void closeTabs(duplicateAnalysis.closableTabIds, 'toastClosedDuplicates');
  }, [duplicateAnalysis.closableTabIds, closeTabs]);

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
    canCloseDuplicates: duplicateAnalysis.closableTabIds.length > 0,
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
    onCloseDuplicates: handleCloseDuplicates,
    onToggleLivePeek: () => void toggleLivePeek(),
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
      : activePeekMode && !isCenteredOverlayPeek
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
                ? () => void closeTabs(section.tabs.map((item) => item.id))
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
                  isDuplicate={duplicateAnalysis.duplicateTabIdSet.has(tab.id)}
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
                  onHoverMove={() => handleRowHoverMove(tab, flatIndex)}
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
            isDuplicate={duplicateAnalysis.duplicateTabIdSet.has(tab.id)}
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
            onHoverMove={() => handleRowHoverMove(tab, flatIndex)}
            onHoverLeave={handleRowHoverLeave}
            rowRef={(el) => {
              rowRefs.current[flatIndex] = el;
            }}
          />
        );
      })}
      {isSearching && (
        <RecentlyClosedSection
          items={matchedClosed}
          query={query}
          onRestoreSession={(sid) => void handleRestoreClosedSession(sid)}
        />
      )}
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
      <SwitcherToolbar
        hostMode={hostMode}
        activePeekMode={activePeekMode}
        isOverlayPeek={isOverlayPeek}
        isRestrictedFallback={Boolean(snapshot?.isRestrictedFallback)}
        peekBannerText={peekBannerText}
        isSkippedBanner={isSkippedBanner}
        settings={settings}
        shortcut={snapshot?.shortcut}
        query={query}
        searchInputRef={searchInputRef}
        viewMode={viewMode}
        groupLayout={groupLayout}
        domainGranularity={domainGranularity}
        isGroupedView={isGroupedView}
        nativeGroupEnabled={nativeGroupEnabled}
        closableDuplicateCount={duplicateAnalysis.closableTabIds.length}
        sections={sections}
        filteredTabCount={filteredTabs.length}
        selectedSectionId={selectedSectionId}
        renderSectionTitle={renderSectionTitle}
        onQueryChange={setQuery}
        onSearchFocusChange={setSearchFocused}
        onSelectViewMode={setViewMode}
        onSwitchDomainGranularity={switchDomainGranularity}
        onCloseDuplicates={handleCloseDuplicates}
        onRunGroupByDomain={() => void runGroupByDomain()}
        onToggleLivePeek={() => void toggleLivePeek()}
        onCycleLayout={cycleLayout}
        onOpenSettings={() => {
          void sendRuntimeMessage({ type: 'OPEN_OPTIONS_PAGE' }).then(() => {
            if (hostMode !== 'overlay') onRequestClose();
          });
        }}
        onRestorePeekCancel={() => {
          cancelPendingPeek();
          onRequestClose('cancel');
        }}
        onSelectSectionId={setSelectedSectionId}
      />

      {/* Main list area */}
      {!snapshot || visibleTabs.length === 0 ? (
        <div class="et-scroll flex-1 overflow-y-auto px-[12px] py-[10px]">
          {snapshot ? (
            isSearching && matchedClosed.length > 0 ? (
              <RecentlyClosedSection
                items={matchedClosed}
                query={query}
                onRestoreSession={(sid) => void handleRestoreClosedSession(sid)}
              />
            ) : (
              emptyBlock
            )
          ) : null}
        </div>
      ) : !isGroupedView ? (
        renderMruRows()
      ) : groupLayout === 'sidebar' ? (
        <div class="flex min-h-0 flex-1 overflow-hidden">
          <aside
            ref={sidebarScrollRef}
            style={{ width: `${sidebarWidthPx}px` }}
            onMouseLeave={cancelSidebarHover}
            class="et-ghost-fade et-scroll h-full min-h-0 shrink-0 space-y-[3px] overflow-y-auto border-r border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[8px]"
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

            <div class="mx-[6px] my-[5px] h-[1px] bg-[var(--et-divider)]" />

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
            class="et-scroll flex h-full min-h-0 min-w-0 flex-1 flex-col gap-[10px] overflow-y-auto p-[10px]"
          >
            {displayedSections.map((section) => renderSectionCard(section, 'left'))}
            {isSearching && (
              <RecentlyClosedSection
                items={matchedClosed}
                query={query}
                onRestoreSession={(sid) => void handleRestoreClosedSession(sid)}
              />
            )}
          </div>
        </div>
      ) : groupLayout === 'grid' ? (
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
          {isSearching && (
            <RecentlyClosedSection
              items={matchedClosed}
              query={query}
              onRestoreSession={(sid) => void handleRestoreClosedSession(sid)}
            />
          )}
        </div>
      ) : (
        <div
          ref={listScrollRef}
          role="listbox"
          class="et-scroll flex h-full min-h-0 flex-1 flex-col gap-[10px] overflow-y-auto p-[10px]"
        >
          {displayedSections.map((section) => renderSectionCard(section, 'left'))}
          {isSearching && (
            <RecentlyClosedSection
              items={matchedClosed}
              query={query}
              onRestoreSession={(sid) => void handleRestoreClosedSession(sid)}
            />
          )}
        </div>
      )}

      <SwitcherFooter
        isHoldReleaseActive={isHoldReleaseActive}
        nativeGroupEnabled={nativeGroupEnabled}
        closableDuplicateCount={duplicateAnalysis.closableTabIds.length}
        toast={toast}
        undoCount={undoCount}
        onUndoClose={() => void handleUndoClose()}
      />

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
