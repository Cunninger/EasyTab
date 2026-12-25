export type PresentationMode = 'overlay' | 'popup';
export type TriggerMode = 'toggle' | 'hold-release';
export type ViewMode = 'tabGroups' | 'window' | 'domain' | 'mru';
export type TabScope = 'allWindows' | 'currentWindow';
export type DomainGranularity = 'etld1' | 'subdomain' | 'hostname';
export type ThemeMode = 'system' | 'light' | 'dark';
export type DensityMode = 'compact' | 'comfortable';
export type GroupLayoutMode = 'cards' | 'sidebar' | 'grid' | 'pills';
export type PanelSizeMode = 'compact' | 'standard' | 'wide';
export type AccentColorMode = 'blue' | 'indigo' | 'violet' | 'emerald' | 'amber' | 'rose';
export type GlassStyleMode = 'frosted' | 'crystal' | 'solid';
export type PreviewMode = 'off' | 'peek';
export type PreviewTriggerMode = 'hover' | 'hover-and-keyboard';
export type PeekDockMode = 'center' | 'left' | 'right' | 'remember';
export type PeekDelayMode = 'fast' | 'balanced' | 'steady';
export type PeekOpacityMode = 'standard' | 'sheer' | 'ultra';
export type PeekGhostDepthMode = 'gentle' | 'deep' | 'invisible';
export type HostMode = 'overlay' | 'popup' | 'window';

export type ChromeGroupColor =
  | 'grey'
  | 'blue'
  | 'red'
  | 'yellow'
  | 'green'
  | 'pink'
  | 'purple'
  | 'cyan'
  | 'orange';

export interface EasyTabSettings {
  presentationMode: PresentationMode;
  triggerMode: TriggerMode;
  defaultViewMode: ViewMode;
  groupLayout: GroupLayoutMode;
  tabScope: TabScope;
  domainGranularity: DomainGranularity;
  minTabsToGroup: number;
  skipGrouped: boolean;
  skipPinned: boolean;
  enableNativeGroupActions: boolean;
  theme: ThemeMode;
  accentColor: AccentColorMode;
  glassStyle: GlassStyleMode;
  panelSize: PanelSizeMode;
  sidebarWidth: number;
  sidebarHoverSwitch: boolean;
  density: DensityMode;
  highlightSubdomainPrefix: boolean;
  showUrlSubtitle: boolean;
  showSearchBar: boolean;
  showWindowBadge: boolean;
  showGroupBadge: boolean;
  showQuickNumbers: boolean;
  previewMode: PreviewMode;
  previewTrigger: PreviewTriggerMode;
  peekDock: PeekDockMode;
  peekDelay: PeekDelayMode;
  peekOpacity: PeekOpacityMode;
  peekAutoGhost: boolean;
  peekGhostDelayMs: number;
  peekGhostDurationMs: number;
  peekGhostDepth: PeekGhostDepthMode;
  peekSkipDiscarded: boolean;
}

export interface OverlayPeekState {
  viewMode: ViewMode;
  groupLayout: GroupLayoutMode;
  domainGranularity: DomainGranularity;
  selectedSectionId: string | null;
  query: string;
  selectedIndex: number;
  collapsedSections: Record<string, boolean>;
  sidebarScrollTop: number;
  listScrollTop: number;
  activePeekTabId: number | null;
  dock: PeekDockMode;
  pointer?: { x: number; y: number } | null;
}

export type OverlayPeekTransferResult =
  | { ok: true; transferred: boolean }
  | { ok: false; reason: 'restricted' | 'cross-window' | 'unavailable' };

export interface TabItem {
  id: number;
  windowId: number;
  windowIndex: number; // 1-based display index
  index: number;
  title: string;
  url: string;
  favIconUrl?: string;
  groupId: number; // -1 when ungrouped
  pinned: boolean;
  audible: boolean;
  muted: boolean;
  discarded: boolean;
  active: boolean;
  lastAccessed?: number;
}

export interface TabGroupInfo {
  id: number;
  windowId: number;
  title: string;
  color: ChromeGroupColor;
  collapsed: boolean;
}

export interface WindowInfo {
  id: number;
  windowIndex: number; // 1-based display index
  focused: boolean;
}

export interface RecentlyClosedItem {
  sessionId: string;
  title: string;
  url: string;
  favIconUrl?: string;
  closedAt?: number;
}

export interface SwitcherSnapshot {
  tabs: TabItem[];
  groups: TabGroupInfo[];
  windows: WindowInfo[];
  recentlyClosed?: RecentlyClosedItem[];
  activeTabId: number | null;
  currentWindowId: number | null;
  shortcut: string;
  settings: EasyTabSettings;
  isRestrictedFallback?: boolean;
}

export type SectionKind = 'nativeGroup' | 'ungrouped' | 'window' | 'domain' | 'internal' | 'mru';

export interface TabSection {
  id: string;
  kind: SectionKind;
  title: string;
  color?: ChromeGroupColor;
  count: number;
  tabs: TabItem[];
  windowId?: number;
  nativeGroupId?: number;
  domainKey?: string;
  defaultCollapsed?: boolean;
}

export interface DomainGroupPlanItem {
  windowId: number;
  domainKey: string;
  tabIds: number[];
  existingGroupId: number | null;
  title: string;
  color: ChromeGroupColor;
}

export interface DomainAutoGroupResult {
  groupedTabCount: number;
  groupCount: number;
}

export type RuntimeMessage =
  | { type: 'GET_SNAPSHOT'; overrideWindowId?: number }
  | { type: 'PEEK_TAB'; tabId: number; windowId: number }
  | { type: 'CANCEL_PEEK' }
  | { type: 'PEEK_OVERLAY_TAB'; tabId: number; windowId: number; state: OverlayPeekState }
  | { type: 'CANCEL_OVERLAY_PEEK' }
  | { type: 'CONFIRM_OVERLAY_PEEK' }
  | { type: 'ACTIVATE_TAB'; tabId: number; windowId: number }
  | { type: 'CLOSE_TABS'; tabIds: number[] }
  | { type: 'UNDO_CLOSE_TABS'; count: number }
  | { type: 'RESTORE_CLOSED_SESSION'; sessionId: string }
  | { type: 'TOGGLE_MUTE'; tabId: number; muted: boolean }
  | { type: 'TOGGLE_PIN'; tabId: number; pinned: boolean }
  | {
      type: 'GROUP_BY_DOMAIN';
      targetWindowId?: number;
      targetDomainKey?: string;
      granularity?: DomainGranularity;
    }
  | { type: 'MOVE_TAB_TO_GROUP'; tabId: number; groupId: number | null }
  | {
      type: 'CREATE_TAB_GROUP';
      tabIds: number[];
      title: string;
      color?: ChromeGroupColor;
    }
  | { type: 'TOGGLE_GROUP_COLLAPSE'; groupId: number; collapsed: boolean }
  | { type: 'CLOSE_GROUP'; groupId: number }
  | { type: 'UNGROUP_ALL_TABS' }
  | { type: 'SET_LIVE_PEEK_ENABLED'; enabled: boolean; hostMode: HostMode }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; patch: Partial<EasyTabSettings> }
  | { type: 'RESET_SETTINGS' }
  | { type: 'GET_SHORTCUT' }
  | { type: 'OPEN_SHORTCUTS_PAGE' }
  | { type: 'OPEN_OPTIONS_PAGE' }
  | { type: 'CLOSE_FALLBACK_WINDOW' };

export type ContentMessage =
  | {
      type: 'OPEN_OR_STEP_OVERLAY';
      triggerMode: TriggerMode;
      shortcut: string;
      peekOverlay?: boolean;
      dock?: PeekDockMode;
      restoreState?: OverlayPeekState;
      initialSnapshot?: SwitcherSnapshot;
    }
  | { type: 'CLOSE_OVERLAY' }
  | { type: 'SNAPSHOT_UPDATED' };

export type WindowMessage =
  | {
      type: 'STEP_SWITCHER_WINDOW';
    }
  | {
      type: 'SNAPSHOT_UPDATED';
    };

export type RuntimeResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };
