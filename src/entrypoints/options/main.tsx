import { render } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  DEFAULT_SETTINGS,
  parseImportedSettings,
  serializeSettings,
} from '../../core/defaults';
import { t } from '../../core/i18n';
import { getOverlayDockAlignment } from '../../core/peek';
import type {
  AccentColorMode,
  ContentMessage,
  DensityMode,
  DomainGranularity,
  EasyTabSettings,
  GlassStyleMode,
  GroupLayoutMode,
  OverlayPeekState,
  PanelSizeMode,
  PeekDelayMode,
  PeekDockMode,
  PeekGhostDepthMode,
  PeekOpacityMode,
  PresentationMode,
  PreviewTriggerMode,
  SwitcherSnapshot,
  TabScope,
  ThemeMode,
  TriggerMode,
  ViewMode,
} from '../../core/types';
import { sendRuntimeMessage } from '../../ui/api';
import { SwitcherApp } from '../../ui/components/SwitcherApp';
import { useResolvedTheme } from '../../ui/hooks/useResolvedTheme';
import { LivePreview } from './LivePreview';
import '../../ui/styles.css';
import './options.css';

type NavSection = 'general' | 'grouping' | 'appearance';

const ACCENT_SWATCHES: Array<{ value: AccentColorMode; hex: string }> = [
  { value: 'blue', hex: '#2584ff' },
  { value: 'indigo', hex: '#5e6ad2' },
  { value: 'violet', hex: '#8b5cf6' },
  { value: 'emerald', hex: '#10b981' },
  { value: 'amber', hex: '#f59e0b' },
  { value: 'rose', hex: '#f43f5e' },
];

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div class="opt-seg" role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          data-active={value === opt.value ? 'true' : 'false'}
          class="opt-seg-btn"
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function Stepper({
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
  ariaLabel: string;
}) {
  return (
    <div class="opt-stepper" role="group" aria-label={ariaLabel}>
      <button
        type="button"
        class="opt-stepper-btn"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        aria-label="Decrease"
      >
        −
      </button>
      <span class="opt-stepper-val" style={suffix ? { minWidth: '58px' } : undefined}>
        {value}
        {suffix}
      </span>
      <button
        type="button"
        class="opt-stepper-btn"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        aria-label="Increase"
      >
        +
      </button>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      class={`relative inline-flex h-[22px] w-[38px] items-center rounded-full border-0 transition-colors cursor-pointer ${
        checked ? 'bg-[var(--opt-accent)]' : 'bg-[var(--opt-seg-bg)]'
      }`}
    >
      <span
        class={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: preact.ComponentChildren;
}) {
  return (
    <div class="opt-row">
      <div class="opt-row-info">
        <div class="opt-row-label">{label}</div>
        {description && <div class="opt-row-desc">{description}</div>}
      </div>
      <div class="opt-row-control">{children}</div>
    </div>
  );
}

function AdvancedDisclosure({
  title,
  summary,
  defaultOpen = false,
  inline = false,
  children,
}: {
  title: string;
  summary: string;
  defaultOpen?: boolean;
  inline?: boolean;
  children: preact.ComponentChildren;
}) {
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  const content = (
    <>
      <button
        type="button"
        class="opt-adv-trigger"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <div class="min-w-0 flex-1">
          <div class="opt-row-label">{title}</div>
          <div class="opt-row-desc">{summary}</div>
        </div>
        <svg
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          class="opt-adv-chevron"
          aria-hidden="true"
        >
          <path
            d="M6 3.75L10.25 8L6 12.25"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      {open && <div class="opt-adv-body">{children}</div>}
    </>
  );

  if (inline) {
    return <div class="opt-adv-inline">{content}</div>;
  }

  return <section class="opt-group">{content}</section>;
}

function KeycapShortcut({ shortcut }: { shortcut: string }) {
  const tokens: string[] = [];
  if (shortcut.includes('+')) {
    tokens.push(
      ...shortcut
        .split('+')
        .map((p) => p.trim())
        .filter(Boolean),
    );
  } else {
    for (const ch of shortcut) {
      if (ch === '⌥' || ch === '⌃' || ch === '⌘' || ch === '⇧') {
        tokens.push(ch);
      } else {
        const last = tokens[tokens.length - 1];
        if (last && !['⌥', '⌃', '⌘', '⇧'].includes(last)) {
          tokens[tokens.length - 1] = `${last}${ch}`;
        } else {
          tokens.push(ch);
        }
      }
    }
  }

  return (
    <div class="flex items-center gap-[4px]">
      {tokens.map((token, idx) => (
        <kbd key={`${token}-${idx}`} class="opt-keycap">
          {token}
        </kbd>
      ))}
    </div>
  );
}

function OptionsApp() {
  const [settings, setSettings] = useState<EasyTabSettings>(DEFAULT_SETTINGS);
  const [shortcut, setShortcut] = useState<string>('');
  const [loaded, setLoaded] = useState(false);
  const [activeNav, setActiveNav] = useState<NavSection>('general');
  const [toast, setToast] = useState<string | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [overlayStep, setOverlayStep] = useState(0);
  const [overlayPeek, setOverlayPeek] = useState(false);
  const [overlayDock, setOverlayDock] = useState<PeekDockMode>('center');
  const [overlayRestoreState, setOverlayRestoreState] = useState<OverlayPeekState | undefined>(
    undefined,
  );
  const [overlayInitialSnapshot, setOverlayInitialSnapshot] = useState<
    SwitcherSnapshot | undefined
  >(undefined);
  const [overlayMountKey, setOverlayMountKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resolvedTheme = useResolvedTheme(settings.theme);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1800);
  }, []);

  const refreshSettings = useCallback(() => {
    void sendRuntimeMessage<EasyTabSettings>({ type: 'GET_SETTINGS' })
      .then((loadedSettings) => setSettings(loadedSettings))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void Promise.all([
      sendRuntimeMessage<EasyTabSettings>({ type: 'GET_SETTINGS' }),
      sendRuntimeMessage<string>({ type: 'GET_SHORTCUT' }),
    ]).then(([loadedSettings, activeShortcut]) => {
      setSettings(loadedSettings);
      setShortcut(activeShortcut);
      setLoaded(true);
    });
  }, []);

  // Native overlay inside EasyTab's own options page (no content script needed)
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;
    const handleRuntimeMessage = (
      message: ContentMessage,
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response: { ok: boolean }) => void,
    ) => {
      if (!message || typeof message.type !== 'string') return false;
      if (message.type === 'CLOSE_OVERLAY') {
        setOverlayOpen(false);
        setOverlayPeek(false);
        setOverlayRestoreState(undefined);
        setOverlayInitialSnapshot(undefined);
        refreshSettings();
        sendResponse({ ok: true });
        return false;
      }
      if (message.type !== 'OPEN_OR_STEP_OVERLAY') return false;
      const nextPeek = Boolean(message.peekOverlay);
      setOverlayPeek(nextPeek);
      setOverlayDock(message.dock ?? 'center');
      setOverlayRestoreState(message.restoreState);
      setOverlayInitialSnapshot(message.initialSnapshot);
      setOverlayOpen((prevOpen) => {
        if (prevOpen && !message.restoreState) {
          setOverlayStep((s) => s + 1);
        } else {
          setOverlayStep(0);
          setOverlayMountKey((k) => k + 1);
        }
        return true;
      });
      sendResponse({ ok: true });
      return false;
    };
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    return () => {
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
    };
  }, [refreshSettings]);

  const closeOverlay = useCallback(
    (reason?: 'confirm' | 'cancel' | 'backdrop') => {
      const wasPeek = overlayPeek;
      setOverlayOpen(false);
      setOverlayPeek(false);
      setOverlayRestoreState(undefined);
      setOverlayInitialSnapshot(undefined);
      if (wasPeek) {
        if (reason === 'cancel') {
          void sendRuntimeMessage({ type: 'CANCEL_OVERLAY_PEEK' }).catch(() => {});
        } else if (reason === 'backdrop') {
          void sendRuntimeMessage({ type: 'CONFIRM_OVERLAY_PEEK' }).catch(() => {});
        }
      }
      refreshSettings();
    },
    [overlayPeek, refreshSettings],
  );

  const handleExport = useCallback(() => {
    const json = serializeSettings(settings);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'easytab-settings.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(t('optExportedToast'));
  }, [settings, showToast]);

  const handleImportFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      try {
        const text = await file.text();
        const imported = parseImportedSettings(text);
        const saved = await sendRuntimeMessage<EasyTabSettings>({
          type: 'SAVE_SETTINGS',
          patch: imported,
        });
        setSettings(saved);
        showToast(t('optImportedToast'));
      } catch {
        showToast(t('optImportInvalidToast'));
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [showToast],
  );

  const update = useCallback(
    async <K extends keyof EasyTabSettings>(key: K, value: EasyTabSettings[K]) => {
      const next = { ...settings, [key]: value };
      setSettings(next);
      try {
        const saved = await sendRuntimeMessage<EasyTabSettings>({
          type: 'SAVE_SETTINGS',
          patch: { [key]: value },
        });
        setSettings(saved);
        showToast(t('optSavedToast'));
      } catch (err) {
        showToast(t('toastError', err instanceof Error ? err.message : String(err)));
      }
    },
    [settings, showToast],
  );

  const handleReset = useCallback(async () => {
    if (!window.confirm(t('optResetConfirm'))) return;
    const reset = await sendRuntimeMessage<EasyTabSettings>({ type: 'RESET_SETTINGS' });
    setSettings(reset);
    showToast(t('optResetToast'));
  }, [showToast]);

  const handleUngroupAll = useCallback(async () => {
    try {
      const res = await sendRuntimeMessage<{ ungroupedCount: number }>({
        type: 'UNGROUP_ALL_TABS',
      });
      if (res.ungroupedCount > 0) {
        showToast(t('toastUngroupedResult', String(res.ungroupedCount)));
      } else {
        showToast(t('toastUngroupedNone'));
      }
    } catch (err) {
      showToast(t('toastError', err instanceof Error ? err.message : String(err)));
    }
  }, [showToast]);

  const navItems: Array<{ id: NavSection; label: string; icon: preact.JSX.Element }> = [
    {
      id: 'general',
      label: t('optNavGeneral'),
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="3.5" width="12" height="9" rx="2" stroke="currentColor" stroke-width="1.4" />
          <path d="M5 7h1M8 7h1M11 7h1M5.5 9.8h5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      ),
    },
    {
      id: 'grouping',
      label: t('optNavGrouping'),
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="2.5" width="5" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
          <rect x="9" y="2.5" width="5" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
          <rect x="2" y="9" width="12" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
        </svg>
      ),
    },
    {
      id: 'appearance',
      label: t('optNavAppearance'),
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.4" />
          <path d="M8 2.5a5.5 5.5 0 010 11V2.5z" fill="currentColor" opacity="0.25" />
        </svg>
      ),
    },
  ];

  const sectionHeading =
    activeNav === 'general'
      ? t('optionsSectionBehavior')
      : activeNav === 'grouping'
        ? t('optionsSectionGrouping')
        : t('optionsSectionAppearance');

  return (
    <div class="opt-shell" data-theme={resolvedTheme} data-accent={settings.accentColor}>
      {/* Left Sidebar */}
      <aside class="opt-sidebar">
        <div class="flex flex-col gap-[20px]">
          <div class="flex items-center gap-[10px] px-[6px]">
            <img src="/icon/48.png" alt="EasyTab" width={32} height={32} class="rounded-[8px]" />
            <div class="min-w-0">
              <div class="text-[14px] font-semibold text-[var(--opt-ink)] leading-tight">
                EasyTab
              </div>
              <div class="text-[11px] text-[var(--opt-faint)] leading-tight mt-[2px]">
                v
                {typeof chrome !== 'undefined' && chrome.runtime?.getManifest
                  ? chrome.runtime.getManifest().version
                  : '0.12.0'}
              </div>
            </div>
          </div>

          <nav class="opt-nav-list flex flex-col gap-[2px]" aria-label={t('optionsTitle')}>
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                class="opt-nav-btn"
                data-active={activeNav === item.id ? 'true' : 'false'}
                onClick={() => setActiveNav(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div class="opt-sidebar-footer flex flex-col gap-[8px] pt-[12px] border-t border-[var(--opt-border)]">
          <span class="px-[8px] text-[11px] text-[var(--opt-faint)]">{t('optResetDoneHint')}</span>
          <button type="button" class="opt-btn-quiet text-left" onClick={() => void handleReset()}>
            {t('optResetDefaults')}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main class="opt-main">
        <div class="opt-content">
          {/* Interactive Live Preview */}
          <section class="flex flex-col gap-[8px]">
            <div class="flex items-center justify-between px-[2px]">
              <h1 class="m-0 text-[20px] font-semibold tracking-[-0.015em] text-[var(--opt-ink)]">
                {sectionHeading}
              </h1>
              <span class="text-[12px] text-[var(--opt-muted)]">{t('optLivePreview')}</span>
            </div>
            <LivePreview settings={settings} resolvedTheme={resolvedTheme} />
          </section>

          {/* General & Shortcut */}
          {activeNav === 'general' && (
            <>
              <section class="opt-group">
                <SettingRow label={t('optCurrentShortcut')} description={t('optShortcutHint')}>
                  {loaded && shortcut ? (
                    <KeycapShortcut shortcut={shortcut} />
                  ) : (
                    <span class="rounded-[6px] bg-[var(--opt-danger-soft)] px-[9px] py-[4px] text-[12px] font-medium text-[var(--opt-danger)]">
                      {loaded ? t('optShortcutUnbound') : '...'}
                    </span>
                  )}
                  <button
                    type="button"
                    class="opt-btn-primary"
                    onClick={() => void sendRuntimeMessage({ type: 'OPEN_SHORTCUTS_PAGE' })}
                  >
                    {t('optOpenShortcuts')}
                  </button>
                </SettingRow>
              </section>

              <section class="opt-group">
                <SettingRow
                  label={t('optPresentationMode')}
                  description={t('optPresentationModeDesc')}
                >
                  <SegmentedControl<PresentationMode>
                    ariaLabel={t('optPresentationMode')}
                    value={settings.presentationMode}
                    onChange={(v) => void update('presentationMode', v)}
                    options={[
                      { value: 'overlay', label: t('optSegOverlay') },
                      { value: 'popup', label: t('optSegPopup') },
                    ]}
                  />
                </SettingRow>

                <SettingRow label={t('optTriggerMode')} description={t('optTriggerModeDesc')}>
                  <SegmentedControl<TriggerMode>
                    ariaLabel={t('optTriggerMode')}
                    value={settings.triggerMode}
                    onChange={(v) => void update('triggerMode', v)}
                    options={[
                      { value: 'toggle', label: t('optSegToggle') },
                      { value: 'hold-release', label: t('optSegHold') },
                    ]}
                  />
                </SettingRow>

                <SettingRow label={t('optTabScope')} description={t('optTabScopeDesc')}>
                  <SegmentedControl<TabScope>
                    ariaLabel={t('optTabScope')}
                    value={settings.tabScope}
                    onChange={(v) => void update('tabScope', v)}
                    options={[
                      { value: 'allWindows', label: t('optScopeAllWindows') },
                      { value: 'currentWindow', label: t('optScopeCurrentWindow') },
                    ]}
                  />
                </SettingRow>
              </section>

              <section class="opt-group">
                <SettingRow label={t('optBackupTitle')} description={t('optBackupDesc')}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    class="hidden"
                    onChange={(e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      void handleImportFile(file);
                    }}
                  />
                  <button
                    type="button"
                    class="opt-btn-quiet"
                    style={{
                      borderColor: 'var(--opt-border)',
                      backgroundColor: 'var(--opt-surface)',
                      color: 'var(--opt-ink)',
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {t('optImportBtn')}
                  </button>
                  <button type="button" class="opt-btn-primary" onClick={handleExport}>
                    {t('optExportBtn')}
                  </button>
                </SettingRow>
              </section>
            </>
          )}

          {/* Grouping & Domain Auto-Group */}
          {activeNav === 'grouping' && (
            <>
              <section class="opt-group">
                <SettingRow label={t('optDefaultView')} description={t('optDefaultViewDesc')}>
                  <SegmentedControl<ViewMode>
                    ariaLabel={t('optDefaultView')}
                    value={settings.defaultViewMode}
                    onChange={(v) => void update('defaultViewMode', v)}
                    options={[
                      { value: 'mru', label: t('viewMru') },
                      { value: 'tabGroups', label: t('viewTabGroups') },
                      { value: 'window', label: t('viewWindow') },
                      { value: 'domain', label: t('viewDomain') },
                    ]}
                  />
                </SettingRow>

                <SettingRow label={t('optGroupLayout')} description={t('optGroupLayoutDesc')}>
                  <SegmentedControl<GroupLayoutMode>
                    ariaLabel={t('optGroupLayout')}
                    value={settings.groupLayout}
                    onChange={(v) => void update('groupLayout', v)}
                    options={[
                      { value: 'cards', label: t('optLayoutCards') },
                      { value: 'sidebar', label: t('optLayoutSidebar') },
                      { value: 'grid', label: t('optLayoutGrid') },
                      { value: 'pills', label: t('optLayoutPills') },
                    ]}
                  />
                </SettingRow>

                <SettingRow
                  label={t('optDomainGranularity')}
                  description={t('optDomainGranularityDesc')}
                >
                  <SegmentedControl<DomainGranularity>
                    ariaLabel={t('optDomainGranularity')}
                    value={settings.domainGranularity}
                    onChange={(v) => void update('domainGranularity', v)}
                    options={[
                      { value: 'etld1', label: t('optSegEtld1') },
                      { value: 'subdomain', label: t('optSegSubdomain') },
                      { value: 'hostname', label: t('optSegHostname') },
                    ]}
                  />
                </SettingRow>
              </section>

              <AdvancedDisclosure
                title={t('optAdvancedGroupingTitle')}
                summary={t('optAdvancedGroupingSummary')}
                defaultOpen={settings.enableNativeGroupActions}
              >
                <SettingRow
                  label={t('optSidebarHoverSwitch')}
                  description={t('optSidebarHoverSwitchDesc')}
                >
                  <Toggle
                    checked={settings.sidebarHoverSwitch}
                    onChange={(v) => void update('sidebarHoverSwitch', v)}
                    label={t('optSidebarHoverSwitch')}
                  />
                </SettingRow>

                <SettingRow
                  label={t('optHighlightSubdomain')}
                  description={t('optHighlightSubdomainDesc')}
                >
                  <Toggle
                    checked={settings.highlightSubdomainPrefix}
                    onChange={(v) => void update('highlightSubdomainPrefix', v)}
                    label={t('optHighlightSubdomain')}
                  />
                </SettingRow>

                <SettingRow
                  label={t('optEnableNativeGroupActions')}
                  description={t('optEnableNativeGroupActionsDesc')}
                >
                  <Toggle
                    checked={settings.enableNativeGroupActions}
                    onChange={(v) => void update('enableNativeGroupActions', v)}
                    label={t('optEnableNativeGroupActions')}
                  />
                </SettingRow>

                {settings.enableNativeGroupActions && (
                  <>
                    <SettingRow
                      label={t('optMinTabsToGroup')}
                      description={t('optMinTabsToGroupDesc')}
                    >
                      <Stepper
                        ariaLabel={t('optMinTabsToGroup')}
                        value={settings.minTabsToGroup}
                        min={1}
                        max={20}
                        onChange={(v) => void update('minTabsToGroup', v)}
                      />
                    </SettingRow>

                    <SettingRow label={t('optSkipGrouped')} description={t('optSkipGroupedDesc')}>
                      <Toggle
                        checked={settings.skipGrouped}
                        onChange={(v) => void update('skipGrouped', v)}
                        label={t('optSkipGrouped')}
                      />
                    </SettingRow>

                    <SettingRow label={t('optSkipPinned')} description={t('optSkipPinnedDesc')}>
                      <Toggle
                        checked={settings.skipPinned}
                        onChange={(v) => void update('skipPinned', v)}
                        label={t('optSkipPinned')}
                      />
                    </SettingRow>
                  </>
                )}

                <SettingRow label={t('optUngroupAll')} description={t('optUngroupAllDesc')}>
                  <button
                    type="button"
                    class="opt-btn-quiet"
                    style={{
                      borderColor: 'var(--opt-border)',
                      backgroundColor: 'var(--opt-surface)',
                    }}
                    onClick={() => void handleUngroupAll()}
                  >
                    {t('optUngroupAllBtn')}
                  </button>
                </SettingRow>
              </AdvancedDisclosure>
            </>
          )}

          {/* Appearance & Badges */}
          {activeNav === 'appearance' && (
            <>
              <section class="opt-group">
                <SettingRow label={t('optTheme')}>
                  <SegmentedControl<ThemeMode>
                    ariaLabel={t('optTheme')}
                    value={settings.theme}
                    onChange={(v) => void update('theme', v)}
                    options={[
                      { value: 'system', label: t('optThemeSystem') },
                      { value: 'light', label: t('optThemeLight') },
                      { value: 'dark', label: t('optThemeDark') },
                    ]}
                  />
                </SettingRow>

                <SettingRow label={t('optAccentColor')}>
                  <div class="flex items-center gap-[9px]" role="radiogroup" aria-label={t('optAccentColor')}>
                    {ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.value}
                        type="button"
                        role="radio"
                        aria-checked={settings.accentColor === swatch.value}
                        aria-label={swatch.value}
                        data-active={settings.accentColor === swatch.value ? 'true' : 'false'}
                        class="opt-swatch"
                        style={{
                          backgroundColor: swatch.hex,
                          ['--swatch-color' as string]: swatch.hex,
                        }}
                        onClick={() => void update('accentColor', swatch.value)}
                      />
                    ))}
                  </div>
                </SettingRow>

                <SettingRow label={t('optGlassStyle')} description={t('optGlassStyleDesc')}>
                  <SegmentedControl<GlassStyleMode>
                    ariaLabel={t('optGlassStyle')}
                    value={settings.glassStyle}
                    onChange={(v) => void update('glassStyle', v)}
                    options={[
                      { value: 'frosted', label: t('optGlassFrosted') },
                      { value: 'crystal', label: t('optGlassCrystal') },
                      { value: 'solid', label: t('optGlassSolid') },
                    ]}
                  />
                </SettingRow>

                <SettingRow label={t('optPanelSize')} description={t('optPanelSizeDesc')}>
                  <SegmentedControl<PanelSizeMode>
                    ariaLabel={t('optPanelSize')}
                    value={settings.panelSize}
                    onChange={(v) => void update('panelSize', v)}
                    options={[
                      { value: 'compact', label: t('optSizeCompact') },
                      { value: 'standard', label: t('optSizeStandard') },
                      { value: 'wide', label: t('optSizeWide') },
                    ]}
                  />
                </SettingRow>

                <SettingRow label={t('optDensity')}>
                  <SegmentedControl<DensityMode>
                    ariaLabel={t('optDensity')}
                    value={settings.density}
                    onChange={(v) => void update('density', v)}
                    options={[
                      { value: 'compact', label: t('optDensityCompact') },
                      { value: 'comfortable', label: t('optDensityComfortable') },
                    ]}
                  />
                </SettingRow>
              </section>

              <section class="opt-group">
                <SettingRow
                  label={t('optEnableLivePeek')}
                  description={t('optEnableLivePeekDesc')}
                >
                  <Toggle
                    checked={settings.previewMode === 'peek'}
                    onChange={(v) => void update('previewMode', v ? 'peek' : 'off')}
                    label={t('optEnableLivePeek')}
                  />
                </SettingRow>

                {settings.previewMode === 'peek' && (
                  <>
                    <SettingRow label={t('optPeekDock')} description={t('optPeekDockDesc')}>
                      <SegmentedControl<PeekDockMode>
                        ariaLabel={t('optPeekDock')}
                        value={settings.peekDock}
                        onChange={(v) => void update('peekDock', v)}
                        options={[
                          { value: 'center', label: t('optPeekDockCenter') },
                          { value: 'left', label: t('optPeekDockLeft') },
                          { value: 'right', label: t('optPeekDockRight') },
                          { value: 'remember', label: t('optPeekDockRemember') },
                        ]}
                      />
                    </SettingRow>

                    <SettingRow label={t('optPeekOpacity')} description={t('optPeekOpacityDesc')}>
                      <SegmentedControl<PeekOpacityMode>
                        ariaLabel={t('optPeekOpacity')}
                        value={settings.peekOpacity}
                        onChange={(v) => void update('peekOpacity', v)}
                        options={[
                          { value: 'standard', label: t('optPeekOpacityStandard') },
                          { value: 'sheer', label: t('optPeekOpacitySheer') },
                          { value: 'ultra', label: t('optPeekOpacityUltra') },
                        ]}
                      />
                    </SettingRow>

                    <AdvancedDisclosure
                      inline
                      title={t('optAdvancedPeekTitle')}
                      summary={t('optAdvancedPeekSummary')}
                    >
                      <SettingRow
                        label={t('optPreviewTrigger')}
                        description={t('optPreviewTriggerDesc')}
                      >
                        <SegmentedControl<PreviewTriggerMode>
                          ariaLabel={t('optPreviewTrigger')}
                          value={settings.previewTrigger}
                          onChange={(v) => void update('previewTrigger', v)}
                          options={[
                            { value: 'hover', label: t('optPreviewTriggerHover') },
                            { value: 'hover-and-keyboard', label: t('optPreviewTriggerBoth') },
                          ]}
                        />
                      </SettingRow>

                      <SettingRow label={t('optPeekDelay')} description={t('optPeekDelayDesc')}>
                        <SegmentedControl<PeekDelayMode>
                          ariaLabel={t('optPeekDelay')}
                          value={settings.peekDelay}
                          onChange={(v) => void update('peekDelay', v)}
                          options={[
                            { value: 'fast', label: t('optPeekDelayFast') },
                            { value: 'balanced', label: t('optPeekDelayBalanced') },
                            { value: 'steady', label: t('optPeekDelaySteady') },
                          ]}
                        />
                      </SettingRow>

                      <SettingRow
                        label={t('optPeekSkipDiscarded')}
                        description={t('optPeekSkipDiscardedDesc')}
                      >
                        <Toggle
                          checked={settings.peekSkipDiscarded}
                          onChange={(v) => void update('peekSkipDiscarded', v)}
                          label={t('optPeekSkipDiscarded')}
                        />
                      </SettingRow>

                      <SettingRow
                        label={t('optPeekAutoGhost')}
                        description={t('optPeekAutoGhostDesc')}
                      >
                        <Toggle
                          checked={settings.peekAutoGhost}
                          onChange={(v) => void update('peekAutoGhost', v)}
                          label={t('optPeekAutoGhost')}
                        />
                      </SettingRow>

                      {settings.peekAutoGhost && (
                        <>
                          <SettingRow
                            label={t('optPeekGhostDelay')}
                            description={t('optPeekGhostDelayDesc')}
                          >
                            <Stepper
                              ariaLabel={t('optPeekGhostDelay')}
                              value={settings.peekGhostDelayMs}
                              min={100}
                              max={1500}
                              step={100}
                              suffix="ms"
                              onChange={(v) => void update('peekGhostDelayMs', v)}
                            />
                          </SettingRow>

                          <SettingRow
                            label={t('optPeekGhostDuration')}
                            description={t('optPeekGhostDurationDesc')}
                          >
                            <Stepper
                              ariaLabel={t('optPeekGhostDuration')}
                              value={settings.peekGhostDurationMs}
                              min={400}
                              max={4000}
                              step={200}
                              suffix="ms"
                              onChange={(v) => void update('peekGhostDurationMs', v)}
                            />
                          </SettingRow>

                          <SettingRow
                            label={t('optPeekGhostDepth')}
                            description={t('optPeekGhostDepthDesc')}
                          >
                            <SegmentedControl<PeekGhostDepthMode>
                              ariaLabel={t('optPeekGhostDepth')}
                              value={settings.peekGhostDepth}
                              onChange={(v) => void update('peekGhostDepth', v)}
                              options={[
                                { value: 'gentle', label: t('optPeekGhostGentle') },
                                { value: 'deep', label: t('optPeekGhostDeep') },
                                { value: 'invisible', label: t('optPeekGhostInvisible') },
                              ]}
                            />
                          </SettingRow>
                        </>
                      )}
                    </AdvancedDisclosure>
                  </>
                )}
              </section>

              <AdvancedDisclosure
                title={t('optAdvancedAppearanceTitle')}
                summary={t('optAdvancedAppearanceSummary')}
              >
                <SettingRow label={t('optSidebarWidth')} description={t('optSidebarWidthDesc')}>
                  <Stepper
                    ariaLabel={t('optSidebarWidth')}
                    value={settings.sidebarWidth}
                    min={180}
                    max={320}
                    step={20}
                    suffix="px"
                    onChange={(v) => void update('sidebarWidth', v)}
                  />
                </SettingRow>

                <SettingRow label={t('optShowSearchBar')} description={t('optShowSearchBarDesc')}>
                  <Toggle
                    checked={settings.showSearchBar}
                    onChange={(v) => void update('showSearchBar', v)}
                    label={t('optShowSearchBar')}
                  />
                </SettingRow>

                <SettingRow
                  label={t('optShowUrlSubtitle')}
                  description={t('optShowUrlSubtitleDesc')}
                >
                  <Toggle
                    checked={settings.showUrlSubtitle}
                    onChange={(v) => void update('showUrlSubtitle', v)}
                    label={t('optShowUrlSubtitle')}
                  />
                </SettingRow>

                <SettingRow label={t('optShowWindowBadge')}>
                  <Toggle
                    checked={settings.showWindowBadge}
                    onChange={(v) => void update('showWindowBadge', v)}
                    label={t('optShowWindowBadge')}
                  />
                </SettingRow>

                <SettingRow label={t('optShowGroupBadge')}>
                  <Toggle
                    checked={settings.showGroupBadge}
                    onChange={(v) => void update('showGroupBadge', v)}
                    label={t('optShowGroupBadge')}
                  />
                </SettingRow>

                <SettingRow label={t('optShowQuickNumbers')}>
                  <Toggle
                    checked={settings.showQuickNumbers}
                    onChange={(v) => void update('showQuickNumbers', v)}
                    label={t('optShowQuickNumbers')}
                  />
                </SettingRow>
              </AdvancedDisclosure>
            </>
          )}
        </div>
      </main>

      {overlayOpen && (
        <div
          style={{
            position: 'fixed',
            inset: '0',
            zIndex: 2147483647,
            display: 'flex',
            alignItems: 'center',
            justifyContent: overlayPeek ? getOverlayDockAlignment(overlayDock) : 'center',
            padding: overlayPeek ? '24px 24px' : '24px 16px',
            backgroundColor: overlayPeek ? 'transparent' : 'rgba(0, 0, 0, 0.18)',
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeOverlay(overlayPeek ? 'backdrop' : 'cancel');
            }
          }}
        >
          <SwitcherApp
            key={overlayMountKey}
            hostMode="overlay"
            peekMode={overlayPeek}
            stepSignal={overlayStep}
            restoreState={overlayRestoreState}
            initialSnapshot={overlayInitialSnapshot}
            onPeekModeChange={(nextPeek, nextDock) => {
              setOverlayPeek(nextPeek);
              setOverlayDock(nextDock);
            }}
            onRequestClose={closeOverlay}
          />
        </div>
      )}

      {toast && (
        <div
          role="status"
          class="fixed bottom-[24px] right-[24px] rounded-full bg-[rgba(20,22,28,0.88)] px-[14px] py-[6px] text-[12px] font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<OptionsApp />, root);
}
