import type {
  DensityMode,
  DomainGranularity,
  EasyTabSettings,
  GroupLayoutMode,
  PresentationMode,
  TabScope,
  ThemeMode,
  TriggerMode,
  ViewMode,
} from './types';

export const SETTINGS_STORAGE_KEY = 'easytab_settings_v1';
export const MRU_SESSION_KEY = 'easytab_mru_v1';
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
  theme: 'system',
  density: 'compact',
  showSearchBar: true,
  showWindowBadge: true,
  showGroupBadge: true,
  showQuickNumbers: true,
};

const VALID_PRESENTATION: readonly PresentationMode[] = ['overlay', 'popup'];
const VALID_TRIGGER: readonly TriggerMode[] = ['toggle', 'hold-release'];
const VALID_VIEW: readonly ViewMode[] = ['tabGroups', 'window', 'domain', 'mru'];
const VALID_GROUP_LAYOUT: readonly GroupLayoutMode[] = ['cards', 'sidebar', 'grid', 'pills'];
const VALID_SCOPE: readonly TabScope[] = ['allWindows', 'currentWindow'];
const VALID_GRANULARITY: readonly DomainGranularity[] = ['etld1', 'subdomain', 'hostname'];
const VALID_THEME: readonly ThemeMode[] = ['system', 'light', 'dark'];
const VALID_DENSITY: readonly DensityMode[] = ['compact', 'comfortable'];

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampMinTabs(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  if (rounded < 1) return 1;
  if (rounded > 20) return 20;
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
    minTabsToGroup: clampMinTabs(input.minTabsToGroup, DEFAULT_SETTINGS.minTabsToGroup),
    skipGrouped: pickBoolean(input.skipGrouped, DEFAULT_SETTINGS.skipGrouped),
    skipPinned: pickBoolean(input.skipPinned, DEFAULT_SETTINGS.skipPinned),
    theme: pickEnum(input.theme, VALID_THEME, DEFAULT_SETTINGS.theme),
    density: pickEnum(input.density, VALID_DENSITY, DEFAULT_SETTINGS.density),
    showSearchBar: pickBoolean(input.showSearchBar, DEFAULT_SETTINGS.showSearchBar),
    showWindowBadge: pickBoolean(input.showWindowBadge, DEFAULT_SETTINGS.showWindowBadge),
    showGroupBadge: pickBoolean(input.showGroupBadge, DEFAULT_SETTINGS.showGroupBadge),
    showQuickNumbers: pickBoolean(input.showQuickNumbers, DEFAULT_SETTINGS.showQuickNumbers),
  };
}
