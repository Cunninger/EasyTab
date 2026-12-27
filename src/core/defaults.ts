import type {
  AccentColorMode,
  DensityMode,
  DomainGranularity,
  EasyTabSettings,
  GlassStyleMode,
  GroupLayoutMode,
  PanelSizeMode,
  PeekDelayMode,
  PeekDockMode,
  PeekGhostDepthMode,
  PeekOpacityMode,
  PresentationMode,
  PreviewMode,
  PreviewTriggerMode,
  TabScope,
  ThemeMode,
  TriggerMode,
  ViewMode,
} from './types';

export const SETTINGS_STORAGE_KEY = 'easytab_settings_v1';
export const MRU_SESSION_KEY = 'easytab_mru_v1';
export const PEEK_BOUNDS_STORAGE_KEY = 'easytab_peek_bounds_v1';
export const OVERLAY_PEEK_SESSION_KEY = 'easytab_overlay_peek_v1';
export const COMMAND_TOGGLE_SWITCHER = 'toggle-switcher';
export const DEFAULT_SHORTCUT = 'Alt+Q';

export const DEFAULT_SETTINGS: EasyTabSettings = {
  presentationMode: 'overlay',
  triggerMode: 'toggle',
  defaultViewMode: 'mru',
  groupLayout: 'cards',
  tabScope: 'allWindows',
  domainGranularity: 'etld1',
  minTabsToGroup: 2,
  skipGrouped: true,
  skipPinned: true,
  enableNativeGroupActions: false,
  theme: 'system',
  accentColor: 'blue',
  glassStyle: 'frosted',
  panelSize: 'standard',
  sidebarWidth: 240,
  sidebarHoverSwitch: true,
  density: 'compact',
  highlightSubdomainPrefix: true,
  showUrlSubtitle: false,
  showSearchBar: true,
  showWindowBadge: true,
  showGroupBadge: true,
  showQuickNumbers: true,
  previewMode: 'peek',
  previewTrigger: 'hover',
  peekDock: 'center',
  peekDelay: 'balanced',
  peekOpacity: 'standard',
  peekAutoGhost: true,
  peekGhostDelayMs: 300,
  peekGhostDurationMs: 1800,
  peekGhostDepth: 'deep',
  peekSkipDiscarded: true,
};

const VALID_PRESENTATION: readonly PresentationMode[] = ['overlay', 'popup'];
const VALID_TRIGGER: readonly TriggerMode[] = ['toggle', 'hold-release'];
const VALID_VIEW: readonly ViewMode[] = ['tabGroups', 'window', 'domain', 'mru'];
const VALID_GROUP_LAYOUT: readonly GroupLayoutMode[] = ['cards', 'sidebar', 'grid', 'pills'];
const VALID_SCOPE: readonly TabScope[] = ['allWindows', 'currentWindow'];
const VALID_GRANULARITY: readonly DomainGranularity[] = ['etld1', 'subdomain', 'hostname'];
const VALID_THEME: readonly ThemeMode[] = ['system', 'light', 'dark'];
const VALID_ACCENT: readonly AccentColorMode[] = [
  'blue',
  'indigo',
  'violet',
  'emerald',
  'amber',
  'rose',
];
const VALID_GLASS: readonly GlassStyleMode[] = ['frosted', 'crystal', 'solid'];
const VALID_PANEL_SIZE: readonly PanelSizeMode[] = ['compact', 'standard', 'wide'];
const VALID_DENSITY: readonly DensityMode[] = ['compact', 'comfortable'];
const VALID_PREVIEW_MODE: readonly PreviewMode[] = ['off', 'peek'];
const VALID_PREVIEW_TRIGGER: readonly PreviewTriggerMode[] = ['hover', 'hover-and-keyboard'];
const VALID_PEEK_DOCK: readonly PeekDockMode[] = ['center', 'left', 'right', 'remember'];
const VALID_PEEK_DELAY: readonly PeekDelayMode[] = ['fast', 'balanced', 'steady'];
const VALID_PEEK_OPACITY: readonly PeekOpacityMode[] = ['standard', 'sheer', 'ultra'];
const VALID_PEEK_GHOST_DEPTH: readonly PeekGhostDepthMode[] = ['gentle', 'deep', 'invisible'];

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

export function mergeSettings(
  partial: Partial<Record<keyof EasyTabSettings, unknown>> | null | undefined,
): EasyTabSettings {
  const input = partial && typeof partial === 'object' ? partial : {};
  return {
    presentationMode: pickEnum(
      input.presentationMode,
      VALID_PRESENTATION,
      DEFAULT_SETTINGS.presentationMode,
    ),
    triggerMode: pickEnum(input.triggerMode, VALID_TRIGGER, DEFAULT_SETTINGS.triggerMode),
    defaultViewMode: pickEnum(
      input.defaultViewMode,
      VALID_VIEW,
      DEFAULT_SETTINGS.defaultViewMode,
    ),
    groupLayout: pickEnum(
      input.groupLayout,
      VALID_GROUP_LAYOUT,
      DEFAULT_SETTINGS.groupLayout,
    ),
    tabScope: pickEnum(input.tabScope, VALID_SCOPE, DEFAULT_SETTINGS.tabScope),
    domainGranularity: pickEnum(
      input.domainGranularity,
      VALID_GRANULARITY,
      DEFAULT_SETTINGS.domainGranularity,
    ),
    minTabsToGroup: clampInt(input.minTabsToGroup, 1, 20, DEFAULT_SETTINGS.minTabsToGroup),
    skipGrouped: pickBoolean(input.skipGrouped, DEFAULT_SETTINGS.skipGrouped),
    skipPinned: pickBoolean(input.skipPinned, DEFAULT_SETTINGS.skipPinned),
    enableNativeGroupActions: pickBoolean(
      input.enableNativeGroupActions,
      DEFAULT_SETTINGS.enableNativeGroupActions,
    ),
    theme: pickEnum(input.theme, VALID_THEME, DEFAULT_SETTINGS.theme),
    accentColor: pickEnum(input.accentColor, VALID_ACCENT, DEFAULT_SETTINGS.accentColor),
    glassStyle: pickEnum(input.glassStyle, VALID_GLASS, DEFAULT_SETTINGS.glassStyle),
    panelSize: pickEnum(input.panelSize, VALID_PANEL_SIZE, DEFAULT_SETTINGS.panelSize),
    sidebarWidth: clampInt(input.sidebarWidth, 180, 320, DEFAULT_SETTINGS.sidebarWidth),
    sidebarHoverSwitch: pickBoolean(input.sidebarHoverSwitch, DEFAULT_SETTINGS.sidebarHoverSwitch),
    density: pickEnum(input.density, VALID_DENSITY, DEFAULT_SETTINGS.density),
    highlightSubdomainPrefix: pickBoolean(
      input.highlightSubdomainPrefix,
      DEFAULT_SETTINGS.highlightSubdomainPrefix,
    ),
    showUrlSubtitle: pickBoolean(input.showUrlSubtitle, DEFAULT_SETTINGS.showUrlSubtitle),
    showSearchBar: pickBoolean(input.showSearchBar, DEFAULT_SETTINGS.showSearchBar),
    showWindowBadge: pickBoolean(input.showWindowBadge, DEFAULT_SETTINGS.showWindowBadge),
    showGroupBadge: pickBoolean(input.showGroupBadge, DEFAULT_SETTINGS.showGroupBadge),
    showQuickNumbers: pickBoolean(input.showQuickNumbers, DEFAULT_SETTINGS.showQuickNumbers),
    previewMode: pickEnum(input.previewMode, VALID_PREVIEW_MODE, DEFAULT_SETTINGS.previewMode),
    previewTrigger: pickEnum(
      input.previewTrigger,
      VALID_PREVIEW_TRIGGER,
      DEFAULT_SETTINGS.previewTrigger,
    ),
    peekDock: pickEnum(input.peekDock, VALID_PEEK_DOCK, DEFAULT_SETTINGS.peekDock),
    peekDelay: pickEnum(input.peekDelay, VALID_PEEK_DELAY, DEFAULT_SETTINGS.peekDelay),
    peekOpacity: pickEnum(input.peekOpacity, VALID_PEEK_OPACITY, DEFAULT_SETTINGS.peekOpacity),
    peekAutoGhost: pickBoolean(input.peekAutoGhost, DEFAULT_SETTINGS.peekAutoGhost),
    peekGhostDelayMs: clampInt(
      input.peekGhostDelayMs,
      100,
      1500,
      DEFAULT_SETTINGS.peekGhostDelayMs,
    ),
    peekGhostDurationMs: clampInt(
      input.peekGhostDurationMs,
      400,
      4000,
      DEFAULT_SETTINGS.peekGhostDurationMs,
    ),
    peekGhostDepth: pickEnum(
      input.peekGhostDepth,
      VALID_PEEK_GHOST_DEPTH,
      DEFAULT_SETTINGS.peekGhostDepth,
    ),
    peekSkipDiscarded: pickBoolean(input.peekSkipDiscarded, DEFAULT_SETTINGS.peekSkipDiscarded),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function serializeSettings(settings: EasyTabSettings): string {
  return JSON.stringify(
    {
      app: 'EasyTab',
      schemaVersion: 1,
      settings: mergeSettings(settings),
    },
    null,
    2,
  );
}

export function parseImportedSettings(rawText: string): EasyTabSettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON');
  }
  if (!isPlainObject(parsed)) {
    throw new Error('Settings file must be a JSON object');
  }
  const candidate =
    'settings' in parsed && isPlainObject(parsed.settings) ? parsed.settings : parsed;
  return mergeSettings(candidate);
}
