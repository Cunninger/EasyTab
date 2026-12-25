import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUT } from '../../core/defaults';
import { splitDomainDisplay } from '../../core/domain';
import { buildGroupedSections } from '../../core/grouping';
import { t } from '../../core/i18n';
import { getInitialSelectionIndex } from '../../core/mru';
import { filterAndRankTabs } from '../../core/search';
import { formatAltShortcut } from '../../core/shortcut';
import { computePopoverPosition } from '../../core/thumbnail';
import type {
  ChromeGroupColor,
  DomainAutoGroupResult,
  DomainGranularity,
  GroupLayoutMode,
  HostMode,
  PreviewMode,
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
import { TabPreviewCard } from './TabPreviewCard';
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
  includePreviewPane = false,
): string {
  let base: number;
  if (!isGroupedView || groupLayout === 'cards' || groupLayout === 'pills') {
    base = panelSize === 'compact' ? 520 : panelSize === 'wide' ? 680 : 600;
  } else if (groupLayout === 'sidebar') {
    base = panelSize === 'compact' ? 720 : panelSize === 'wide' ? 960 : 840;
  } else {
    // grid
    base = panelSize === 'compact' ? 780 : panelSize === 'wide' ? 1020 : 880;
  }
  if (includePreviewPane) {
    base += 268;
  }
  return `${base}px`;
}

interface SwitcherAppProps {
  hostMode: HostMode;
  peekMode?: boolean;
  stepSignal?: number;
  onRequestClose: (reason?: 'confirm' | 'cancel') => void;
}

export function SwitcherApp({
  hostMode,
  peekMode = false,
  stepSignal = 0,
  onRequestClose,
}: SwitcherAppProps) {
  const [snapshot, setSnapshot] = useState<SwitcherSnapshot | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(DEFAULT_SETTINGS.defaultViewMode);
  const [groupLayout, setGroupLayout] = useState<GroupLayoutMode>(DEFAULT_SETTINGS.groupLayout);
  const [domainGranularity, setDomainGranularity] = useState<DomainGranularity>(
    DEFAULT_SETTINGS.domainGranularity,
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [searchFocused, setSearchFocused] = useState(false);
  const [groupMenuTab, setGroupMenuTab] = useState<TabItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [viewInitialized, setViewInitialized] = useState(false);
  const [hoveredPreview, setHoveredPreview] = useState<{
    tab: TabItem;
    anchorRect: DOMRect;
  } | null>(null);
  const [keyboardAnchorRect, setKeyboardAnchorRect] = useState<DOMRect | null>(null);
  const [activeThumbnail, setActiveThumbnail] = useState<{
    key: string;
    url: string | null;
  }>({ key: '', url: null });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const toastTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const previewEnterTimerRef = useRef<number | null>(null);
  const previewLeaveTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const hasUserNavigatedRef = useRef(false);
  const hoveredPreviewRef = useRef<{ tab: TabItem; anchorRect: DOMRect } | null>(null);
  const thumbnailMapRef = useRef<Map<string, string | null>>(new Map());
  const lastStepSignalRef = useRef(stepSignal);

  const settings = snapshot?.settings ?? DEFAULT_SETTINGS;
  const nativeGroupEnabled = settings.enableNativeGroupActions;
  const effectivePreviewMode: PreviewMode =
    !peekMode && hostMode === 'overlay' && settings.previewMode !== 'peek'
      ? settings.previewMode
      : 'off';
  const resolvedTheme = useResolvedTheme(settings.theme);

  hoveredPreviewRef.current = hoveredPreview;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2000);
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

  useEffect(() => {
    void loadSnapshot();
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
    return () => {
      window.clearTimeout(timer);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
      if (previewEnterTimerRef.current !== null) {
        window.clearTimeout(previewEnterTimerRef.current);
      }
      if (previewLeaveTimerRef.current !== null) {
        window.clearTimeout(previewLeaveTimerRef.current);
      }
      if (peekTimerRef.current !== null) {
        window.clearTimeout(peekTimerRef.current);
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
    (tab: TabItem, delayMs: number) => {
      cancelPendingPeek();
      peekTimerRef.current = window.setTimeout(() => {
        peekTimerRef.current = null;
        void sendRuntimeMessage({
          type: 'PEEK_TAB',
          tabId: tab.id,
          windowId: tab.windowId,
        }).catch(() => {});
      }, delayMs);
    },
    [cancelPendingPeek],
  );

  const clearPreviewTimers = useCallback(() => {
    if (previewEnterTimerRef.current !== null) {
      window.clearTimeout(previewEnterTimerRef.current);
      previewEnterTimerRef.current = null;
    }
    if (previewLeaveTimerRef.current !== null) {
      window.clearTimeout(previewLeaveTimerRef.current);
      previewLeaveTimerRef.current = null;
    }
  }, []);

  const dismissHoveredPreview = useCallback(() => {
    clearPreviewTimers();
    setHoveredPreview(null);
  }, [clearPreviewTimers]);

  const handleRowHoverEnter = useCallback(
    (tab: TabItem, el: HTMLDivElement) => {
      if (peekMode) {
        schedulePeekTab(tab, 120);
        return;
      }
      if (effectivePreviewMode === 'off') return;
      if (previewLeaveTimerRef.current !== null) {
        window.clearTimeout(previewLeaveTimerRef.current);
        previewLeaveTimerRef.current = null;
      }
      if (previewEnterTimerRef.current !== null) {
        window.clearTimeout(previewEnterTimerRef.current);
        previewEnterTimerRef.current = null;
      }
      const delay = hoveredPreviewRef.current ? 40 : 160;
      previewEnterTimerRef.current = window.setTimeout(() => {
        previewEnterTimerRef.current = null;
        if (!el.isConnected) return;
        setHoveredPreview({ tab, anchorRect: el.getBoundingClientRect() });
      }, delay);
    },
    [effectivePreviewMode],
  );

  const handleRowHoverLeave = useCallback(() => {
    if (peekMode) {
      cancelPendingPeek();
      return;
    }
    if (previewEnterTimerRef.current !== null) {
      window.clearTimeout(previewEnterTimerRef.current);
      previewEnterTimerRef.current = null;
    }
    if (previewLeaveTimerRef.current !== null) {
      window.clearTimeout(previewLeaveTimerRef.current);
    }
    previewLeaveTimerRef.current = window.setTimeout(() => {
      previewLeaveTimerRef.current = null;
      setHoveredPreview(null);
    }, 90);
  }, []);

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
    setSelectedSectionId(null);
  }, [viewMode]);

  useEffect(() => {
    dismissHoveredPreview();
  }, [query, viewMode, groupLayout, selectedSectionId, groupMenuTab, dismissHoveredPreview]);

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
    if (selectedSectionId && !sections.some((s) => s.id === selectedSectionId)) {
      setSelectedSectionId(null);
    }
  }, [sections, selectedSectionId]);

  const isSearching = query.trim().length > 0;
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

  const initialSelectedRef = useRef(false);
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
    if (visibleTabs.length === 0) {
      setSelectedIndex(-1);
      return;
    }
    if (isSearching) {
      setSelectedIndex(0);
      return;
    }
    setSelectedIndex((prev) => {
      if (prev < 0) return 0;
      if (prev >= visibleTabs.length) return visibleTabs.length - 1;
      return prev;
    });
  }, [visibleTabs.length, isSearching]);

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
      schedulePeekTab(tab, 70);
    }
  }, [
    peekMode,
    settings.previewTrigger,
    groupMenuTab,
    visibleTabs,
    selectedIndex,
    schedulePeekTab,
  ]);

  useEffect(() => {
    if (selectedIndex < 0) return;
    const el = rowRefs.current[selectedIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  useEffect(() => {
    if (
      effectivePreviewMode !== 'popover' ||
      settings.previewTrigger !== 'hover-and-keyboard' ||
      hoveredPreview !== null ||
      groupMenuTab !== null ||
      selectedIndex < 0
    ) {
      setKeyboardAnchorRect(null);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      const el = rowRefs.current[selectedIndex];
      if (el && el.isConnected) {
        setKeyboardAnchorRect(el.getBoundingClientRect());
      } else {
        setKeyboardAnchorRect(null);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [
    effectivePreviewMode,
    settings.previewTrigger,
    hoveredPreview,
    groupMenuTab,
    selectedIndex,
    visibleTabs.length,
    viewMode,
    groupLayout,
    selectedSectionId,
  ]);

  const previewTab = useMemo(() => {
    if (effectivePreviewMode === 'off' || groupMenuTab !== null) return null;
    if (hoveredPreview) {
      return snapshot?.tabs.find((item) => item.id === hoveredPreview.tab.id) ?? hoveredPreview.tab;
    }
    if (settings.previewTrigger === 'hover-and-keyboard') {
      return visibleTabs[selectedIndex] ?? null;
    }
    return null;
  }, [
    effectivePreviewMode,
    groupMenuTab,
    hoveredPreview,
    snapshot?.tabs,
    settings.previewTrigger,
    visibleTabs,
    selectedIndex,
  ]);

  const previewKey = previewTab ? `${previewTab.id}:${previewTab.url}` : '';

  useEffect(() => {
    if (!previewTab || !previewKey || effectivePreviewMode === 'off') {
      setActiveThumbnail({ key: '', url: null });
      return;
    }
    if (thumbnailMapRef.current.has(previewKey)) {
      setActiveThumbnail({ key: previewKey, url: thumbnailMapRef.current.get(previewKey) ?? null });
      return;
    }
    let cancelled = false;
    setActiveThumbnail({ key: previewKey, url: null });
    void sendRuntimeMessage<string | null>({
      type: 'GET_TAB_THUMBNAIL',
      tabId: previewTab.id,
      url: previewTab.url,
    })
      .then((dataUrl) => {
        const value = typeof dataUrl === 'string' && dataUrl ? dataUrl : null;
        thumbnailMapRef.current.set(previewKey, value);
        if (!cancelled) {
          setActiveThumbnail({ key: previewKey, url: value });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActiveThumbnail({ key: previewKey, url: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [previewTab?.id, previewTab?.url, previewKey, effectivePreviewMode]);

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
    async (tabIds: number[], isGroup = false) => {
      if (tabIds.length === 0) return;
      try {
        const next = await sendRuntimeMessage<SwitcherSnapshot>({ type: 'CLOSE_TABS', tabIds });
        setSnapshot(next);
        if (isGroup) {
          showToast(t('toastClosedGroup', String(tabIds.length)));
        }
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [showToast],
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
        showToast(t('toastClosedGroup', String(res.closedCount)));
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
  const overlayWidth = computeOverlayWidth(
    isGroupedView,
    groupLayout,
    settings.panelSize,
    effectivePreviewMode === 'pane',
  );
  const sidebarWidthPx =
    hostMode === 'popup'
      ? Math.min(settings.sidebarWidth, 190)
      : peekMode
        ? Math.min(settings.sidebarWidth, 200)
        : settings.sidebarWidth;

  const previewGroupInfo =
    previewTab && previewTab.groupId !== -1 ? groupsById.get(previewTab.groupId) : undefined;
  const previewThumbnailUrl = activeThumbnail.key === previewKey ? activeThumbnail.url : null;

  const popoverPosition = (() => {
    if (effectivePreviewMode !== 'popover' || !previewTab) return null;
    const panelEl = rootRef.current;
    const anchorRect = hoveredPreview?.anchorRect ?? keyboardAnchorRect;
    if (!panelEl || !anchorRect) return null;
    return computePopoverPosition(
      panelEl.getBoundingClientRect(),
      anchorRect,
      { width: window.innerWidth, height: window.innerHeight },
      { width: 280, height: 256 },
    );
  })();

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
                  onHoverEnter={(el) => handleRowHoverEnter(tab, el)}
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
      onScroll={dismissHoveredPreview}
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
            onHoverEnter={(el) => handleRowHoverEnter(tab, el)}
            onHoverLeave={handleRowHoverLeave}
            rowRef={(el) => {
              rowRefs.current[flatIndex] = el;
            }}
          />
        );
      })}
    </div>
  );

  const emptyBlock = (
    <div class="py-[36px] text-center text-[12px] text-[var(--et-text-faint)]">
      {isSearching ? t('emptyNoMatches') : t('emptyNoTabs')}
    </div>
  );

  const useGridCols = hostMode !== 'popup' && groupLayout === 'grid';

  return (
    <div
      data-theme={resolvedTheme}
      data-accent={settings.accentColor}
      data-glass={settings.glassStyle}
      data-density={settings.density}
      class={`et-root ${hostMode === 'overlay' ? 'relative' : 'h-screen w-full'}`}
    >
    <div
      ref={rootRef}
      tabIndex={-1}
      style={
        hostMode === 'overlay'
          ? {
              width: overlayWidth,
              height: overlayHeight,
              maxWidth: effectivePreviewMode === 'pane' ? '96vw' : '94vw',
              maxHeight: 'calc(100vh - 48px)',
            }
          : undefined
      }
      class={`relative flex flex-col overflow-hidden outline-none transition-[width] duration-150 ${
        hostMode === 'overlay'
          ? 'rounded-[15px] et-glass'
          : 'h-full w-full bg-[var(--et-panel-bg)]'
      }`}
    >
      {/* Live Peek status banner */}
      {peekMode && (
        <div class="shrink-0 flex items-center gap-[6px] border-b border-[var(--et-divider)] bg-[var(--et-accent-fill)] px-[12px] py-[5px] text-[11px] font-medium text-[var(--et-accent)]">
          <span class="h-[6px] w-[6px] shrink-0 rounded-full bg-[var(--et-accent)]" />
          <span class="truncate">{t('peekBannerHint')}</span>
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
        <div class="shrink-0 flex items-center gap-[10px] border-b border-[var(--et-divider)] px-[14px] py-[11px]">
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
      <div class="shrink-0 flex items-center justify-between gap-[8px] border-b border-[var(--et-divider)] px-[12px] py-[7px]">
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

      {/* Main list area (+ optional right preview pane) */}
      <div class="flex min-h-0 flex-1 overflow-hidden">
        <div class="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {!snapshot || visibleTabs.length === 0 ? (
            <div class="flex-1 overflow-y-auto px-[12px] py-[10px]">
              {snapshot ? emptyBlock : null}
            </div>
          ) : !isGroupedView ? (
            renderMruRows()
          ) : groupLayout === 'sidebar' ? (
            /* Scheme B: Roomy left group directory + right tab cards */
            <div class="flex min-h-0 flex-1 overflow-hidden">
              <aside
                style={{ width: `${sidebarWidthPx}px` }}
                onMouseLeave={cancelSidebarHover}
                class="et-scroll h-full min-h-0 shrink-0 overflow-y-auto border-r border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[8px] space-y-[3px]"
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
                role="listbox"
                onScroll={dismissHoveredPreview}
                class="et-scroll h-full min-h-0 flex-1 min-w-0 overflow-y-auto p-[10px] flex flex-col gap-[10px]"
              >
                {displayedSections.map((section) => renderSectionCard(section, 'left'))}
              </div>
            </div>
          ) : groupLayout === 'grid' ? (
            /* Scheme C: Multi-column bento group card wall */
            <div
              role="listbox"
              onScroll={dismissHoveredPreview}
              class="et-scroll h-full min-h-0 flex-1 overflow-y-auto p-[12px]"
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: useGridCols
                    ? 'repeat(2, minmax(0, 1fr))'
                    : 'minmax(0, 1fr)',
                  gridAutoRows: 'max-content',
                  gap: '10px',
                  alignItems: 'start',
                }}
              >
                {displayedSections.map((section) => renderSectionCard(section, 'top'))}
              </div>
            </div>
          ) : (
            /* Scheme A & D: Vertical independent color-bar group cards */
            <div
              role="listbox"
              onScroll={dismissHoveredPreview}
              class="et-scroll h-full min-h-0 flex-1 overflow-y-auto p-[10px] flex flex-col gap-[10px]"
            >
              {displayedSections.map((section) => renderSectionCard(section, 'left'))}
            </div>
          )}
        </div>

        {/* Scheme A: Fixed right preview pane */}
        {effectivePreviewMode === 'pane' && (
          <aside class="et-scroll flex h-full min-h-0 w-[268px] shrink-0 flex-col overflow-y-auto border-l border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[11px]">
            {previewTab ? (
              <TabPreviewCard
                tab={previewTab}
                thumbnailUrl={previewThumbnailUrl}
                groupInfo={previewGroupInfo}
                multiWindow={multiWindow}
                variant="pane"
              />
            ) : (
              <div class="flex h-full flex-col items-center justify-center gap-[10px] px-[14px] text-center text-[var(--et-text-faint)]">
                <div class="flex h-[42px] w-[42px] items-center justify-center rounded-[11px] border border-[var(--et-card-border)] bg-[var(--et-card-bg)]">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect x="2.5" y="4" width="15" height="12" rx="2.5" stroke="currentColor" stroke-width="1.35" />
                    <path d="M2.5 8h15" stroke="currentColor" stroke-width="1.2" />
                    <circle cx="5.5" cy="6" r="0.8" fill="currentColor" />
                    <circle cx="8" cy="6" r="0.8" fill="currentColor" />
                  </svg>
                </div>
                <span class="text-[11.5px] leading-[1.45]">{t('previewEmptyHint')}</span>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Footer keyboard hints */}
      <div class="shrink-0 flex items-center justify-between gap-[8px] border-t border-[var(--et-divider)] px-[13px] py-[7px] text-[10px] text-[var(--et-text-faint)]">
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

      {/* Toast notification */}
      {toast && (
        <div class="pointer-events-none absolute bottom-[38px] left-1/2 -translate-x-1/2 rounded-full bg-[rgba(20,22,28,0.9)] px-[13px] py-[5px] text-[11px] font-medium text-white shadow-lg">
          {toast}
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

    {/* Scheme B: Floating preview popover rendered outside clipped/blurred panel */}
    {effectivePreviewMode === 'popover' && previewTab && popoverPosition && (
      <div
        style={{
          position: 'fixed',
          left: `${popoverPosition.left}px`,
          top: `${popoverPosition.top}px`,
          pointerEvents: 'none',
          zIndex: 20,
        }}
      >
        <TabPreviewCard
          tab={previewTab}
          thumbnailUrl={previewThumbnailUrl}
          groupInfo={previewGroupInfo}
          multiWindow={multiWindow}
          variant="popover"
        />
      </div>
    )}
    </div>
  );
}
