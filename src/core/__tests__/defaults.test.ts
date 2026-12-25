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
    expect(mergeSettings({ previewMode: 'popover' }).previewMode).toBe('popover');
    expect(mergeSettings({ previewMode: 'pane' }).previewMode).toBe('pane');
    expect(mergeSettings({ previewMode: 'off' }).previewMode).toBe('off');
    expect(mergeSettings({ previewMode: 'peek' }).previewMode).toBe('peek');
    expect(mergeSettings({ previewMode: 'invalid' as unknown as 'peek' }).previewMode).toBe(
      'peek',
    );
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
      previewMode: 'pane',
      previewTrigger: 'hover-and-keyboard',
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
