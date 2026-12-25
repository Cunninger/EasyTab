import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  mergeSettings,
  parseImportedSettings,
  serializeSettings,
} from '../defaults';

describe('defaults / mergeSettings', () => {
  it('returns default settings when input is missing', () => {
    expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(mergeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(mergeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('merges valid overrides and discards invalid values', () => {
    const merged = mergeSettings({
      presentationMode: 'popup',
      triggerMode: 'invalid' as unknown as 'toggle',
      defaultViewMode: 'domain',
      groupLayout: 'sidebar',
      domainGranularity: 'hostname',
      minTabsToGroup: 4,
      skipGrouped: false,
      showSearchBar: false,
    });
    expect(merged.presentationMode).toBe('popup');
    expect(merged.triggerMode).toBe(DEFAULT_SETTINGS.triggerMode);
    expect(merged.defaultViewMode).toBe('domain');
    expect(merged.groupLayout).toBe('sidebar');
    expect(mergeSettings({ groupLayout: 'bogus' as unknown as 'cards' }).groupLayout).toBe(
      'cards',
    );
    expect(mergeSettings({ domainGranularity: 'subdomain' }).domainGranularity).toBe('subdomain');
    expect(mergeSettings({ accentColor: 'emerald' }).accentColor).toBe('emerald');
    expect(mergeSettings({ accentColor: 'neon' as unknown as 'blue' }).accentColor).toBe('blue');
    expect(mergeSettings({ glassStyle: 'crystal' }).glassStyle).toBe('crystal');
    expect(mergeSettings({ panelSize: 'wide' }).panelSize).toBe('wide');
    expect(mergeSettings({ sidebarWidth: 120 }).sidebarWidth).toBe(180);
    expect(mergeSettings({ sidebarWidth: 420 }).sidebarWidth).toBe(320);
    expect(mergeSettings({ sidebarWidth: 260.4 }).sidebarWidth).toBe(260);
    expect(mergeSettings({ highlightSubdomainPrefix: false }).highlightSubdomainPrefix).toBe(false);
    expect(mergeSettings({ showUrlSubtitle: true }).showUrlSubtitle).toBe(true);
    expect(DEFAULT_SETTINGS.enableNativeGroupActions).toBe(false);
    expect(mergeSettings({ enableNativeGroupActions: true }).enableNativeGroupActions).toBe(true);
    expect(DEFAULT_SETTINGS.sidebarHoverSwitch).toBe(true);
    expect(mergeSettings({ sidebarHoverSwitch: false }).sidebarHoverSwitch).toBe(false);
    expect(DEFAULT_SETTINGS.previewMode).toBe('peek');
    expect(DEFAULT_SETTINGS.previewTrigger).toBe('hover');
    expect(DEFAULT_SETTINGS.peekDock).toBe('center');
    expect(DEFAULT_SETTINGS.peekDelay).toBe('balanced');
    expect(DEFAULT_SETTINGS.peekSkipDiscarded).toBe(true);
    expect(DEFAULT_SETTINGS.peekOpacity).toBe('standard');
    expect(DEFAULT_SETTINGS.peekAutoGhost).toBe(true);
    expect(DEFAULT_SETTINGS.peekGhostDelayMs).toBe(300);
    expect(DEFAULT_SETTINGS.peekGhostDurationMs).toBe(1800);
    expect(DEFAULT_SETTINGS.peekGhostDepth).toBe('deep');
    expect(mergeSettings({ peekOpacity: 'sheer' }).peekOpacity).toBe('sheer');
    expect(mergeSettings({ peekOpacity: 'ultra' }).peekOpacity).toBe('ultra');
    expect(mergeSettings({ peekOpacity: 'glass' as unknown as 'standard' }).peekOpacity).toBe(
      'standard',
    );
    expect(mergeSettings({ peekAutoGhost: false }).peekAutoGhost).toBe(false);
    expect(mergeSettings({ peekGhostDelayMs: 20 }).peekGhostDelayMs).toBe(100);
    expect(mergeSettings({ peekGhostDelayMs: 3000 }).peekGhostDelayMs).toBe(1500);
    expect(mergeSettings({ peekGhostDelayMs: 450 }).peekGhostDelayMs).toBe(450);
    expect(mergeSettings({ peekGhostDurationMs: 100 }).peekGhostDurationMs).toBe(400);
    expect(mergeSettings({ peekGhostDurationMs: 9000 }).peekGhostDurationMs).toBe(4000);
    expect(mergeSettings({ peekGhostDurationMs: 2400 }).peekGhostDurationMs).toBe(2400);
    expect(mergeSettings({ peekGhostDepth: 'gentle' }).peekGhostDepth).toBe('gentle');
    expect(mergeSettings({ peekGhostDepth: 'invisible' }).peekGhostDepth).toBe('invisible');
    expect(mergeSettings({ peekGhostDepth: 'bogus' as unknown as 'deep' }).peekGhostDepth).toBe(
      'deep',
    );
    expect(mergeSettings({ previewMode: 'off' }).previewMode).toBe('off');
    expect(mergeSettings({ previewMode: 'peek' }).previewMode).toBe('peek');
    expect(mergeSettings({ previewMode: 'popover' as unknown as 'peek' }).previewMode).toBe(
      'peek',
    );
    expect(mergeSettings({ previewMode: 'pane' as unknown as 'peek' }).previewMode).toBe('peek');
    expect(mergeSettings({ previewMode: 'invalid' as unknown as 'peek' }).previewMode).toBe(
      'peek',
    );
    expect(mergeSettings({ peekDock: 'left' }).peekDock).toBe('left');
    expect(mergeSettings({ peekDock: 'right' }).peekDock).toBe('right');
    expect(mergeSettings({ peekDock: 'remember' }).peekDock).toBe('remember');
    expect(mergeSettings({ peekDock: 'top' as unknown as 'center' }).peekDock).toBe('center');
    expect(mergeSettings({ peekDelay: 'fast' }).peekDelay).toBe('fast');
    expect(mergeSettings({ peekDelay: 'steady' }).peekDelay).toBe('steady');
    expect(mergeSettings({ peekDelay: 'slow' as unknown as 'balanced' }).peekDelay).toBe(
      'balanced',
    );
    expect(mergeSettings({ peekSkipDiscarded: false }).peekSkipDiscarded).toBe(false);
    expect(mergeSettings({ previewTrigger: 'hover-and-keyboard' }).previewTrigger).toBe(
      'hover-and-keyboard',
    );
    expect(
      mergeSettings({ previewTrigger: 'keyboard-only' as unknown as 'hover' }).previewTrigger,
    ).toBe('hover');
    expect(merged.domainGranularity).toBe('hostname');
    expect(merged.minTabsToGroup).toBe(4);
    expect(merged.skipGrouped).toBe(false);
    expect(merged.showSearchBar).toBe(false);
    expect(merged.skipPinned).toBe(DEFAULT_SETTINGS.skipPinned);
  });

  it('clamps minTabsToGroup to [1, 20]', () => {
    expect(mergeSettings({ minTabsToGroup: 0 }).minTabsToGroup).toBe(1);
    expect(mergeSettings({ minTabsToGroup: -5 }).minTabsToGroup).toBe(1);
    expect(mergeSettings({ minTabsToGroup: 99 }).minTabsToGroup).toBe(20);
    expect(mergeSettings({ minTabsToGroup: 2.7 }).minTabsToGroup).toBe(3);
    expect(mergeSettings({ minTabsToGroup: Number.NaN }).minTabsToGroup).toBe(
      DEFAULT_SETTINGS.minTabsToGroup,
    );
  });

  it('serializes and parses exported settings JSON safely', () => {
    const custom = mergeSettings({
      defaultViewMode: 'domain',
      groupLayout: 'sidebar',
      domainGranularity: 'subdomain',
      sidebarWidth: 260,
      accentColor: 'emerald',
      glassStyle: 'crystal',
      showUrlSubtitle: true,
      previewMode: 'peek',
      previewTrigger: 'hover-and-keyboard',
      peekDock: 'right',
      peekDelay: 'fast',
      peekOpacity: 'sheer',
      peekAutoGhost: true,
      peekGhostDelayMs: 400,
      peekGhostDurationMs: 2200,
      peekGhostDepth: 'invisible',
      peekSkipDiscarded: false,
    });
    const json = serializeSettings(custom);
    expect(parseImportedSettings(json)).toEqual(custom);

    const fromRawPartial = parseImportedSettings(
      JSON.stringify({ sidebarWidth: 999, theme: 'dark', unknownKey: 123 }),
    );
    expect(fromRawPartial.sidebarWidth).toBe(320);
    expect(fromRawPartial.theme).toBe('dark');
    expect(fromRawPartial.defaultViewMode).toBe(DEFAULT_SETTINGS.defaultViewMode);

    expect(() => parseImportedSettings('not json')).toThrow();
    expect(() => parseImportedSettings('[1,2,3]')).toThrow();
  });
});
