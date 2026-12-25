import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUT } from '../../core/defaults';
import { buildGroupedSections } from '../../core/grouping';
import { t } from '../../core/i18n';
import { getInitialSelectionIndex } from '../../core/mru';
import { filterAndRankTabs } from '../../core/search';
import { formatAltShortcut } from '../../core/shortcut';
import type {
  ChromeGroupColor,
  DomainAutoGroupResult,
  HostMode,
  SwitcherSnapshot,
  TabGroupInfo,
  TabItem,
  ViewMode,
} from '../../core/types';
import { sendRuntimeMessage } from '../api';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { GroupHeader } from './GroupHeader';
import { GroupMenu } from './GroupMenu';
import { TabRow } from './TabRow';

const VIEW_MODES: readonly ViewMode[] = ['mru', 'tabGroups', 'window', 'domain'];

interface SwitcherAppProps {
  hostMode: HostMode;
  stepSignal?: number; // Incremented by overlay when user presses shortcut while already open
  onRequestClose: () => void;
}

export function SwitcherApp({ hostMode, stepSignal = 0, onRequestClose }: SwitcherAppProps) {
  const [snapshot, setSnapshot] = useState<SwitcherSnapshot | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(DEFAULT_SETTINGS.defaultViewMode);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [searchFocused, setSearchFocused] = useState(false);
  const [groupMenuTab, setGroupMenuTab] = useState<TabItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [viewInitialized, setViewInitialized] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const toastTimerRef = useRef<number | null>(null);
  const lastStepSignalRef = useRef(stepSignal);

  const settings = snapshot?.settings ?? DEFAULT_SETTINGS;
  const resolvedTheme = useResolvedTheme(settings.theme);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const loadSnapshot = useCallback(async () => {
    try {
      const next = await sendRuntimeMessage<SwitcherSnapshot>({ type: 'GET_SNAPSHOT' });
      setSnapshot(next);
      if (!viewInitialized) {
        setViewMode(next.settings.defaultViewMode);
        setViewInitialized(true);
      }
      return next;
    } catch (err) {
      showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      return null;
    }
  }, [showToast, viewInitialized]);

  // Initial fetch + focus
  useEffect(() => {
    void loadSnapshot();
    const timer = window.setTimeout(() => {
      if (settings.showSearchBar && !(hostMode === 'overlay' && settings.triggerMode === 'hold-release')) {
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
    };
  }, []);

  // Build map for quick group lookups
  const groupsById = useMemo(() => {
    const map = new Map<number, TabGroupInfo>();
    snapshot?.groups.forEach((g) => map.set(g.id, g));
    return map;
  }, [snapshot?.groups]);

  // Filtered tabs
  const filteredTabs = useMemo(() => {
    if (!snapshot) return [];
    return filterAndRankTabs(snapshot.tabs, groupsById, query);
  }, [snapshot, groupsById, query]);

  // Grouped sections
  const sections = useMemo(() => {
    if (!snapshot) return [];
    const effectiveView: ViewMode = query.trim() && viewMode === 'mru' ? 'mru' : viewMode;
    return buildGroupedSections(
      filteredTabs,
      snapshot.groups,
      snapshot.windows,
      effectiveView,
      snapshot.settings.domainGranularity,
      {
        ungrouped: t('groupUngrouped'),
        internal: t('groupInternal'),
        untitledGroup: t('groupUntitled'),
        windowTitle: (index) => t('groupWindowTitle', String(index)),
      },
    );
  }, [snapshot, filteredTabs, viewMode, query]);

  // Visible flattened tabs (respecting collapsed sections unless actively searching)
  const visibleTabs = useMemo(() => {
    const isSearching = query.trim().length > 0;
    const out: TabItem[] = [];
    for (const section of sections) {
      const isCollapsed = !isSearching && Boolean(collapsedSections[section.id]);
      if (!isCollapsed) {
        out.push(...section.tabs);
      }
    }
    return out;
  }, [sections, collapsedSections, query]);

  // Initialize selection to previous MRU tab when snapshot first arrives
  const initialSelectedRef = useRef(false);
  useEffect(() => {
    if (!snapshot || initialSelectedRef.current || visibleTabs.length === 0) return;
    initialSelectedRef.current = true;
    const idx =
      query.trim().length > 0
        ? 0
        : getInitialSelectionIndex(
            visibleTabs.map((item) => item.id),
            snapshot.activeTabId,
          );
    setSelectedIndex(Math.max(0, idx));
  }, [snapshot, visibleTabs, query]);

  // Keep selectedIndex within bounds
  useEffect(() => {
    if (visibleTabs.length === 0) {
      setSelectedIndex(-1);
      return;
    }
    if (query.trim().length > 0) {
      setSelectedIndex(0);
      return;
    }
    setSelectedIndex((prev) => {
      if (prev < 0) return 0;
      if (prev >= visibleTabs.length) return visibleTabs.length - 1;
      return prev;
    });
  }, [visibleTabs.length, query]);

  // Step forward when parent overlay increments stepSignal
  useEffect(() => {
    if (stepSignal === lastStepSignalRef.current) return;
    lastStepSignalRef.current = stepSignal;
    if (visibleTabs.length > 0) {
      setSelectedIndex((prev) => (prev + 1) % visibleTabs.length);
    }
  }, [stepSignal, visibleTabs.length]);

  // Scroll selected row into view
  useEffect(() => {
    if (selectedIndex < 0) return;
    const el = rowRefs.current[selectedIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const moveSelection = useCallback(
    (delta: number) => {
      if (visibleTabs.length === 0) return;
      setSelectedIndex((prev) => {
        const base = prev < 0 ? 0 : prev;
        return (base + delta + visibleTabs.length) % visibleTabs.length;
      });
    },
    [visibleTabs.length],
  );

  const activateTab = useCallback(
    async (tab: TabItem) => {
      try {
        await sendRuntimeMessage({ type: 'ACTIVATE_TAB', tabId: tab.id, windowId: tab.windowId });
        onRequestClose();
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [onRequestClose, showToast],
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
    [showToast],
  );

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

  const toggleSectionCollapse = useCallback(
    (sectionId: string, nativeGroupId?: number) => {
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
    },
    [],
  );

  const cycleView = useCallback((delta: number) => {
    setViewMode((prev) => {
      const idx = VIEW_MODES.indexOf(prev);
      return VIEW_MODES[(idx + delta + VIEW_MODES.length) % VIEW_MODES.length] ?? 'mru';
    });
  }, []);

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
    onCancel: onRequestClose,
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
      const tab = visibleTabs[selectedIndex];
      if (tab) setGroupMenuTab(tab);
    },
    onCycleView: cycleView,
    onAutoGroupDomains: () => {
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

  // Reset row refs before rendering
  rowRefs.current = [];
  let runningFlatIndex = 0;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      data-theme={resolvedTheme}
      data-density={settings.density}
      class={`et-root relative flex flex-col outline-none ${
        hostMode === 'overlay'
          ? 'w-[560px] max-w-[92vw] max-h-[76vh] rounded-[14px] et-glass'
          : 'h-screen w-full bg-[var(--et-panel-bg)]'
      }`}
    >
      {/* Fallback notice on restricted pages */}
      {hostMode !== 'overlay' && snapshot?.isRestrictedFallback && (
        <div class="border-b border-[var(--et-divider)] bg-[var(--et-accent-fill)] px-[12px] py-[4px] text-[11px] text-[var(--et-text-muted)]">
          {t('fallbackNotice')}
        </div>
      )}

      {/* Search bar (optional via settings) */}
      {settings.showSearchBar && (
        <div class="flex items-center gap-[8px] border-b border-[var(--et-divider)] px-[12px] py-[9px]">
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            class="shrink-0 text-[var(--et-text-faint)]"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5" />
            <path d="M10.7 10.7L13.7 13.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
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
            class="h-[24px] min-w-0 flex-1 bg-transparent text-[13px] text-[var(--et-text)] placeholder:text-[var(--et-text-faint)] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              class="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[var(--et-badge-bg)] text-[11px] text-[var(--et-text-muted)] hover:text-[var(--et-text)]"
            >
              ×
            </button>
          )}
        </div>
      )}

      {/* View switcher & quick domain auto-group bar */}
      <div class="flex items-center justify-between gap-[8px] border-b border-[var(--et-divider)] px-[10px] py-[6px]">
        <div class="flex items-center gap-[2px] rounded-[7px] bg-[var(--et-surface-subtle)] p-[2px]">
          {VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              class={`rounded-[5px] px-[8px] py-[3px] text-[11px] font-medium transition-colors ${
                viewMode === mode
                  ? 'bg-[var(--et-accent)] text-white shadow-sm'
                  : 'text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
              }`}
            >
              {viewLabel(mode)}
            </button>
          ))}
        </div>

        <div class="flex items-center gap-[4px]">
          <button
            type="button"
            onClick={() => void runGroupByDomain()}
            title={t('actionAutoGroupDomains')}
            class="flex items-center gap-[4px] rounded-[6px] bg-[var(--et-surface-subtle)] px-[7px] py-[3px] text-[11px] font-medium text-[var(--et-accent)] hover:bg-[var(--et-accent-fill)]"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2" y="2.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
              <rect x="9" y="2.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
              <rect x="2" y="9.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
              <rect x="9" y="9.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
            </svg>
            <span>{t('actionAutoGroupDomains')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void sendRuntimeMessage({ type: 'OPEN_OPTIONS_PAGE' }).then(() => {
                if (hostMode !== 'overlay') onRequestClose();
              });
            }}
            title={t('actionOpenSettings')}
            aria-label={t('actionOpenSettings')}
            class="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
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

      {/* Tab list */}
      <div
        role="listbox"
        class="et-scroll flex-1 overflow-y-auto px-[8px] py-[6px]"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--et-row-gap)' }}
      >
        {snapshot && visibleTabs.length === 0 && (
          <div class="py-[32px] text-center text-[12px] text-[var(--et-text-faint)]">
            {query.trim() ? t('emptyNoMatches') : t('emptyNoTabs')}
          </div>
        )}

        {sections.map((section) => {
          const isSearching = query.trim().length > 0;
          const isCollapsed = !isSearching && Boolean(collapsedSections[section.id]);
          const showHeader = section.kind !== 'mru';

          return (
            <div key={section.id} class="flex flex-col" style={{ gap: 'var(--et-row-gap)' }}>
              {showHeader && (
                <GroupHeader
                  section={section}
                  collapsed={isCollapsed}
                  onToggleCollapse={() =>
                    toggleSectionCollapse(section.id, section.nativeGroupId)
                  }
                  onGroupDomain={
                    section.kind === 'domain' && section.domainKey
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
              )}

              {!isCollapsed &&
                section.tabs.map((tab) => {
                  const flatIndex = runningFlatIndex;
                  runningFlatIndex += 1;
                  const isSelected = flatIndex === selectedIndex;
                  const quickNumber = flatIndex < 9 ? flatIndex + 1 : undefined;
                  const groupInfo =
                    tab.groupId !== -1 ? groupsById.get(tab.groupId) : undefined;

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
                      hideGroupPill={viewMode === 'tabGroups'}
                      settings={settings}
                      onSelect={() => setSelectedIndex(flatIndex)}
                      onActivate={() => void activateTab(tab)}
                      onClose={() => void closeTabs([tab.id])}
                      onToggleMute={() => void toggleMute(tab)}
                      onTogglePin={() => void togglePin(tab)}
                      onOpenGroupMenu={() => setGroupMenuTab(tab)}
                      rowRef={(el) => {
                        rowRefs.current[flatIndex] = el;
                      }}
                    />
                  );
                })}
            </div>
          );
        })}
      </div>

      {/* Footer keyboard hints */}
      <div class="flex items-center justify-between gap-[8px] border-t border-[var(--et-divider)] px-[12px] py-[6px] text-[10px] text-[var(--et-text-faint)]">
        <div class="flex items-center gap-[10px]">
          <span>
            <kbd class="rounded-[3px] bg-[var(--et-badge-bg)] px-[4px] py-[1px] font-sans">↑↓</kbd>{' '}
            {t('footerNavigate')}
          </span>
          <span>
            <kbd class="rounded-[3px] bg-[var(--et-badge-bg)] px-[4px] py-[1px] font-sans">
              {isHoldReleaseActive ? 'Release' : '↵'}
            </kbd>{' '}
            {isHoldReleaseActive ? t('footerRelease') : t('footerSwitch')}
          </span>
          <span>
            <kbd class="rounded-[3px] bg-[var(--et-badge-bg)] px-[4px] py-[1px] font-sans">
              {formatAltShortcut('G')}
            </kbd>{' '}
            {t('footerGroup')}
          </span>
          <span>
            <kbd class="rounded-[3px] bg-[var(--et-badge-bg)] px-[4px] py-[1px] font-sans">
              {formatAltShortcut('W')}
            </kbd>{' '}
            {t('footerClose')}
          </span>
        </div>
        <span>
          <kbd class="rounded-[3px] bg-[var(--et-badge-bg)] px-[4px] py-[1px] font-sans">Esc</kbd>{' '}
          {t('footerCancel')}
        </span>
      </div>

      {/* Toast notification */}
      {toast && (
        <div class="pointer-events-none absolute bottom-[34px] left-1/2 -translate-x-1/2 rounded-full bg-[rgba(20,22,28,0.88)] px-[12px] py-[5px] text-[11px] font-medium text-white shadow-lg">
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
  );
}
