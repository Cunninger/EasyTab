import { render } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { DEFAULT_SETTINGS } from '../../core/defaults';
import { t } from '../../core/i18n';
import type {
  DensityMode,
  DomainGranularity,
  EasyTabSettings,
  PresentationMode,
  TabScope,
  ThemeMode,
  TriggerMode,
  ViewMode,
} from '../../core/types';
import { sendRuntimeMessage } from '../../ui/api';
import { useResolvedTheme } from '../../ui/hooks/useResolvedTheme';
import '../../ui/styles.css';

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
    <div class="flex items-center justify-between gap-[16px] py-[12px]">
      <div class="min-w-0 flex-1">
        <div class="text-[13px] font-medium text-[var(--et-text)]">{label}</div>
        {description && (
          <div class="mt-[2px] text-[12px] text-[var(--et-text-faint)]">{description}</div>
        )}
      </div>
      <div class="shrink-0">{children}</div>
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
      class={`relative inline-flex h-[22px] w-[38px] items-center rounded-full transition-colors ${
        checked ? 'bg-[var(--et-accent)]' : 'bg-[var(--et-badge-bg)]'
      }`}
    >
      <span
        class={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

function OptionsApp() {
  const [settings, setSettings] = useState<EasyTabSettings>(DEFAULT_SETTINGS);
  const [shortcut, setShortcut] = useState<string>('');
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const resolvedTheme = useResolvedTheme(settings.theme);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1800);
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

  const selectClass =
    'h-[32px] rounded-[7px] border border-[var(--et-divider)] bg-[var(--et-input-bg)] px-[10px] text-[12px] text-[var(--et-text)] outline-none focus:border-[var(--et-accent)]';

  return (
    <div
      data-theme={resolvedTheme}
      data-density="compact"
      style={{
        minHeight: '100vh',
        backgroundColor: resolvedTheme === 'dark' ? '#16181e' : '#f2f4f8',
      }}
      class="et-root px-[20px] py-[32px]"
    >
      <div class="mx-auto max-w-[680px] space-y-[18px]">
        {/* Header */}
        <div class="flex items-center justify-between gap-[12px]">
          <div class="flex items-center gap-[12px]">
            <img
              src="/icon/48.png"
              alt="EasyTab"
              width={40}
              height={40}
              class="rounded-[10px] shadow-sm"
            />
            <div>
              <h1 class="m-0 text-[20px] font-semibold text-[var(--et-text)]">
                {t('optionsTitle')}
              </h1>
              <p class="m-0 mt-[2px] text-[12px] text-[var(--et-text-muted)]">
                {t('optionsSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleReset()}
            class="h-[32px] rounded-[7px] border border-[var(--et-divider)] bg-[var(--et-input-bg)] px-[12px] text-[12px] font-medium text-[var(--et-text-muted)] hover:text-[var(--et-danger)]"
          >
            {t('optResetDefaults')}
          </button>
        </div>

        {/* Shortcut Section */}
        <section class="et-glass rounded-[12px] px-[18px] py-[6px]">
          <h2 class="m-0 pt-[10px] pb-[4px] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--et-text-faint)]">
            {t('optionsSectionShortcut')}
          </h2>
          <SettingRow label={t('optCurrentShortcut')} description={t('optShortcutHint')}>
            <div class="flex items-center gap-[8px]">
              <kbd
                class={`rounded-[6px] border px-[10px] py-[4px] font-sans text-[12px] font-semibold ${
                  shortcut
                    ? 'border-[var(--et-divider)] bg-[var(--et-input-bg)] text-[var(--et-text)]'
                    : 'border-[var(--et-danger)] bg-[var(--et-danger-bg)] text-[var(--et-danger)]'
                }`}
              >
                {loaded ? shortcut || t('optShortcutUnbound') : '...'}
              </kbd>
              <button
                type="button"
                onClick={() => void sendRuntimeMessage({ type: 'OPEN_SHORTCUTS_PAGE' })}
                class="h-[30px] rounded-[7px] bg-[var(--et-accent)] px-[11px] text-[12px] font-medium text-white hover:opacity-90"
              >
                {t('optOpenShortcuts')}
              </button>
            </div>
          </SettingRow>
        </section>

        {/* Behavior & Trigger Section */}
        <section class="et-glass divide-y divide-[var(--et-divider)] rounded-[12px] px-[18px] py-[4px]">
          <h2 class="m-0 pt-[12px] pb-[8px] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--et-text-faint)]">
            {t('optionsSectionBehavior')}
          </h2>

          <SettingRow label={t('optPresentationMode')} description={t('optPresentationModeDesc')}>
            <select
              class={selectClass}
              value={settings.presentationMode}
              onChange={(e) =>
                void update(
                  'presentationMode',
                  (e.target as HTMLSelectElement).value as PresentationMode,
                )
              }
            >
              <option value="overlay">{t('optPresentationOverlay')}</option>
              <option value="popup">{t('optPresentationPopup')}</option>
            </select>
          </SettingRow>

          <SettingRow label={t('optTriggerMode')} description={t('optTriggerModeDesc')}>
            <select
              class={selectClass}
              value={settings.triggerMode}
              onChange={(e) =>
                void update('triggerMode', (e.target as HTMLSelectElement).value as TriggerMode)
              }
            >
              <option value="toggle">{t('optTriggerToggle')}</option>
              <option value="hold-release">{t('optTriggerHold')}</option>
            </select>
          </SettingRow>

          <SettingRow label={t('optTabScope')} description={t('optTabScopeDesc')}>
            <select
              class={selectClass}
              value={settings.tabScope}
              onChange={(e) =>
                void update('tabScope', (e.target as HTMLSelectElement).value as TabScope)
              }
            >
              <option value="allWindows">{t('optScopeAllWindows')}</option>
              <option value="currentWindow">{t('optScopeCurrentWindow')}</option>
            </select>
          </SettingRow>
        </section>

        {/* Grouping & Domain Auto-Group Section */}
        <section class="et-glass divide-y divide-[var(--et-divider)] rounded-[12px] px-[18px] py-[4px]">
          <h2 class="m-0 pt-[12px] pb-[8px] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--et-text-faint)]">
            {t('optionsSectionGrouping')}
          </h2>

          <SettingRow label={t('optDefaultView')} description={t('optDefaultViewDesc')}>
            <select
              class={selectClass}
              value={settings.defaultViewMode}
              onChange={(e) =>
                void update('defaultViewMode', (e.target as HTMLSelectElement).value as ViewMode)
              }
            >
              <option value="mru">{t('viewMru')}</option>
              <option value="tabGroups">{t('viewTabGroups')}</option>
              <option value="window">{t('viewWindow')}</option>
              <option value="domain">{t('viewDomain')}</option>
            </select>
          </SettingRow>

          <SettingRow
            label={t('optDomainGranularity')}
            description={t('optDomainGranularityDesc')}
          >
            <select
              class={selectClass}
              value={settings.domainGranularity}
              onChange={(e) =>
                void update(
                  'domainGranularity',
                  (e.target as HTMLSelectElement).value as DomainGranularity,
                )
              }
            >
              <option value="etld1">{t('optGranularityEtld1')}</option>
              <option value="hostname">{t('optGranularityHostname')}</option>
            </select>
          </SettingRow>

          <SettingRow label={t('optMinTabsToGroup')} description={t('optMinTabsToGroupDesc')}>
            <input
              type="number"
              min={1}
              max={20}
              value={settings.minTabsToGroup}
              onChange={(e) => {
                const raw = Number((e.target as HTMLInputElement).value);
                if (Number.isFinite(raw)) void update('minTabsToGroup', raw);
              }}
              class={`${selectClass} w-[72px] text-center tabular-nums`}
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
        </section>

        {/* Appearance & Badges Section */}
        <section class="et-glass divide-y divide-[var(--et-divider)] rounded-[12px] px-[18px] py-[4px]">
          <h2 class="m-0 pt-[12px] pb-[8px] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--et-text-faint)]">
            {t('optionsSectionAppearance')}
          </h2>

          <SettingRow label={t('optTheme')}>
            <select
              class={selectClass}
              value={settings.theme}
              onChange={(e) =>
                void update('theme', (e.target as HTMLSelectElement).value as ThemeMode)
              }
            >
              <option value="system">{t('optThemeSystem')}</option>
              <option value="light">{t('optThemeLight')}</option>
              <option value="dark">{t('optThemeDark')}</option>
            </select>
          </SettingRow>

          <SettingRow label={t('optDensity')}>
            <select
              class={selectClass}
              value={settings.density}
              onChange={(e) =>
                void update('density', (e.target as HTMLSelectElement).value as DensityMode)
              }
            >
              <option value="compact">{t('optDensityCompact')}</option>
              <option value="comfortable">{t('optDensityComfortable')}</option>
            </select>
          </SettingRow>

          <SettingRow label={t('optShowSearchBar')} description={t('optShowSearchBarDesc')}>
            <Toggle
              checked={settings.showSearchBar}
              onChange={(v) => void update('showSearchBar', v)}
              label={t('optShowSearchBar')}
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
        </section>
      </div>

      {toast && (
        <div class="fixed bottom-[24px] left-1/2 -translate-x-1/2 rounded-full bg-[rgba(20,22,28,0.9)] px-[16px] py-[7px] text-[12px] font-medium text-white shadow-lg">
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
