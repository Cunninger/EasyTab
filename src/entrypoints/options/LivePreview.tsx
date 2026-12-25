import { t } from '../../core/i18n';
import type { ChromeGroupColor, EasyTabSettings, ViewMode } from '../../core/types';

interface LivePreviewProps {
  settings: EasyTabSettings;
  resolvedTheme: 'light' | 'dark';
}

interface DemoSection {
  id: string;
  label: string;
  color: ChromeGroupColor;
  rows: Array<{
    id: number;
    title: string;
    windowIndex: number;
    selected?: boolean;
    quickNumber: number;
  }>;
}

const VIEW_TABS: readonly ViewMode[] = ['mru', 'tabGroups', 'window', 'domain'];

export function LivePreview({ settings, resolvedTheme }: LivePreviewProps) {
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

  const isGrouped = settings.defaultViewMode !== 'mru';
  const layout = settings.groupLayout;

  const demoSections: DemoSection[] =
    settings.defaultViewMode === 'domain' &&
    (settings.domainGranularity === 'subdomain' || settings.domainGranularity === 'hostname')
      ? [
          {
            id: 'gh',
            label: 'github.com',
            color: 'cyan',
            rows: [{ id: 1, title: 'EasyTab — Pull Requests', windowIndex: 1, selected: true, quickNumber: 1 }],
          },
          {
            id: 'docs',
            label: 'docs.github.com',
            color: 'purple',
            rows: [{ id: 2, title: 'Extensions API Reference', windowIndex: 1, quickNumber: 2 }],
          },
        ]
      : settings.defaultViewMode === 'window'
        ? [
            {
              id: 'w1',
              label: t('groupWindowTitle', '1'),
              color: 'blue',
              rows: [
                { id: 1, title: 'EasyTab — Pull Requests', windowIndex: 1, selected: true, quickNumber: 1 },
                { id: 2, title: 'Extensions API Reference', windowIndex: 1, quickNumber: 2 },
              ],
            },
            {
              id: 'w2',
              label: t('groupWindowTitle', '2'),
              color: 'orange',
              rows: [{ id: 3, title: 'Design Systems · X', windowIndex: 2, quickNumber: 3 }],
            },
          ]
        : [
            {
              id: 'g1',
              label: settings.defaultViewMode === 'tabGroups' ? 'Code' : 'github.com',
              color: 'cyan',
              rows: [
                { id: 1, title: 'EasyTab — Pull Requests', windowIndex: 1, selected: true, quickNumber: 1 },
                { id: 2, title: 'Extensions API Reference', windowIndex: 1, quickNumber: 2 },
              ],
            },
            {
              id: 'g2',
              label: settings.defaultViewMode === 'tabGroups' ? 'Reading' : 'x.com',
              color: 'orange',
              rows: [{ id: 3, title: 'Design Systems · X', windowIndex: 2, quickNumber: 3 }],
            },
          ];

  const renderCard = (sec: DemoSection, bar: 'left' | 'top') => (
    <div
      key={sec.id}
      data-grp-accent={sec.color}
      data-bar={bar}
      class="et-group-card flex flex-col"
    >
      <div class="flex h-[24px] items-center gap-[5px] border-b border-[var(--et-divider)] bg-[var(--et-card-header-bg)] px-[7px]">
        <span data-color={sec.color} class="et-grp-dot h-[7px] w-[7px] shrink-0 rounded-full" />
        <span class="truncate text-[10px] font-semibold text-[var(--et-text)]">{sec.label}</span>
        <span class="inline-flex h-[13px] min-w-[13px] items-center justify-center rounded-full bg-[var(--et-badge-bg)] px-[3px] text-[8px] font-semibold text-[var(--et-text-muted)]">
          {sec.rows.length}
        </span>
      </div>
      <div class="flex flex-col p-[3px]" style={{ gap: 'var(--et-row-gap)' }}>
        {sec.rows.map((row) => (
          <div
            key={row.id}
            style={{
              height: 'calc(var(--et-row-height) - 4px)',
              paddingLeft: '7px',
              paddingRight: '7px',
              borderRadius: '6px',
              border: row.selected ? '2px solid var(--et-accent-ring)' : '2px solid transparent',
              backgroundColor: row.selected ? 'var(--et-accent-fill)' : 'transparent',
            }}
            class="flex items-center justify-between gap-[6px]"
          >
            <div class="flex min-w-0 flex-1 items-center gap-[6px]">
              <span
                data-color={sec.color}
                class="et-grp-dot h-[11px] w-[11px] shrink-0 rounded-[3px] opacity-85"
              />
              <span class="truncate text-[11px] font-medium text-[var(--et-text)]">{row.title}</span>
            </div>
            <div class="flex shrink-0 items-center gap-[3px]">
              {settings.showWindowBadge && settings.tabScope === 'allWindows' && (
                <span class="inline-flex h-[14px] w-[14px] items-center justify-center rounded-full border border-[var(--et-badge-border)] text-[8px] font-semibold text-[var(--et-badge-text)]">
                  {row.windowIndex}
                </span>
              )}
              {settings.showQuickNumbers && (
                <span class="inline-flex h-[14px] min-w-[14px] items-center justify-center rounded-[3px] bg-[var(--et-badge-bg)] px-[3px] text-[8px] font-semibold text-[var(--et-text-muted)]">
                  {row.quickNumber}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div class="opt-preview-stage">
      <div
        data-theme={resolvedTheme}
        data-density={settings.density}
        class="et-root et-glass w-full max-w-[520px] rounded-[12px] overflow-hidden"
        aria-hidden="true"
      >
        {settings.showSearchBar && (
          <div class="flex items-center gap-[7px] border-b border-[var(--et-divider)] px-[11px] py-[6px]">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" class="shrink-0 text-[var(--et-text-faint)]">
              <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5" />
              <path d="M10.7 10.7L13.7 13.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
            <span class="text-[11px] text-[var(--et-text-faint)]">{t('searchPlaceholder')}</span>
          </div>
        )}

        <div class="flex items-center justify-between gap-[6px] border-b border-[var(--et-divider)] px-[9px] py-[4px]">
          <div class="flex items-center gap-[2px] rounded-[6px] bg-[var(--et-surface-subtle)] p-[2px]">
            {VIEW_TABS.map((mode) => (
              <span
                key={mode}
                class={`rounded-[4px] px-[6px] py-[2px] text-[9px] font-medium ${
                  settings.defaultViewMode === mode
                    ? 'bg-[var(--et-accent)] text-white'
                    : 'text-[var(--et-text-muted)]'
                }`}
              >
                {viewLabel(mode)}
              </span>
            ))}
          </div>
          <span class="rounded-[5px] bg-[var(--et-surface-subtle)] px-[6px] py-[2px] text-[9px] font-medium text-[var(--et-accent)]">
            {t('actionAutoGroupDomains')}
          </span>
        </div>

        {isGrouped && layout === 'pills' && (
          <div class="flex items-center gap-[4px] border-b border-[var(--et-divider)] px-[9px] py-[5px]">
            <span class="rounded-full border border-[var(--et-accent)] bg-[var(--et-accent-fill)] px-[7px] py-[1px] text-[9px] font-medium text-[var(--et-accent)]">
              {t('groupAll')} 3
            </span>
            {demoSections.map((sec) => (
              <span
                key={sec.id}
                class="inline-flex items-center gap-[4px] rounded-full border border-[var(--et-card-border)] bg-[var(--et-card-bg)] px-[7px] py-[1px] text-[9px] text-[var(--et-text-muted)]"
              >
                <span data-color={sec.color} class="et-grp-dot h-[5px] w-[5px] rounded-full" />
                {sec.label}
              </span>
            ))}
          </div>
        )}

        {!isGrouped ? (
          <div class="flex flex-col p-[7px]" style={{ gap: 'var(--et-row-gap)' }}>
            {demoSections.flatMap((s) => s.rows).map((row) => (
              <div
                key={row.id}
                style={{
                  height: 'calc(var(--et-row-height) - 2px)',
                  paddingLeft: '8px',
                  paddingRight: '8px',
                  borderRadius: '7px',
                  border: row.selected ? '2px solid var(--et-accent-ring)' : '2px solid transparent',
                  backgroundColor: row.selected ? 'var(--et-accent-fill)' : 'transparent',
                }}
                class="flex items-center justify-between gap-[6px]"
              >
                <span class="truncate text-[11px] font-medium text-[var(--et-text)]">{row.title}</span>
                <div class="flex shrink-0 items-center gap-[4px]">
                  {settings.showGroupBadge && (
                    <span class="rounded-full bg-[var(--et-badge-bg)] px-[5px] py-[1px] text-[8px] text-[var(--et-badge-text)]">
                      Code
                    </span>
                  )}
                  {settings.showWindowBadge && settings.tabScope === 'allWindows' && (
                    <span class="inline-flex h-[14px] w-[14px] items-center justify-center rounded-full border border-[var(--et-badge-border)] text-[8px] font-semibold">
                      {row.windowIndex}
                    </span>
                  )}
                  {settings.showQuickNumbers && (
                    <span class="inline-flex h-[14px] min-w-[14px] items-center justify-center rounded-[3px] bg-[var(--et-badge-bg)] px-[3px] text-[8px] font-semibold">
                      {row.quickNumber}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : layout === 'sidebar' ? (
          <div class="flex">
            <div class="w-[126px] shrink-0 border-r border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[5px] space-y-[3px]">
              <div class="rounded-[5px] border border-[var(--et-accent)] bg-[var(--et-accent-fill)] px-[6px] py-[3px] text-[9px] font-semibold text-[var(--et-accent)]">
                {t('groupAll')} (3)
              </div>
              {demoSections.map((sec) => (
                <div
                  key={sec.id}
                  data-grp-accent={sec.color}
                  style={{ borderLeft: '3px solid var(--et-grp-accent)' }}
                  class="flex items-center justify-between rounded-[5px] px-[6px] py-[3px] text-[9px] text-[var(--et-text-muted)]"
                >
                  <span class="truncate">{sec.label}</span>
                  <span>{sec.rows.length}</span>
                </div>
              ))}
            </div>
            <div class="flex-1 min-w-0 p-[6px] flex flex-col gap-[6px]">
              {demoSections.map((sec) => renderCard(sec, 'left'))}
            </div>
          </div>
        ) : layout === 'grid' ? (
          <div
            class="p-[7px]"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '7px',
              alignItems: 'start',
            }}
          >
            {demoSections.map((sec) => renderCard(sec, 'top'))}
          </div>
        ) : (
          <div class="p-[7px] flex flex-col gap-[7px]">
            {demoSections.map((sec) => renderCard(sec, 'left'))}
          </div>
        )}
      </div>
    </div>
  );
}
