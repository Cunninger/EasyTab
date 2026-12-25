import { splitDomainDisplay } from '../../core/domain';
import { t } from '../../core/i18n';
import type { ChromeGroupColor, EasyTabSettings, ViewMode } from '../../core/types';

interface LivePreviewProps {
  settings: EasyTabSettings;
  resolvedTheme: 'light' | 'dark';
}

interface DemoSection {
  id: string;
  label: string;
  isDomain?: boolean;
  color: ChromeGroupColor;
  rows: Array<{
    id: number;
    title: string;
    pathHint: string;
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
            id: 'op',
            label: 'op.yukework.com',
            isDomain: true,
            color: 'purple',
            rows: [
              {
                id: 1,
                title: 'Service Console',
                pathHint: '/ops/services',
                windowIndex: 1,
                selected: true,
                quickNumber: 1,
              },
            ],
          },
          {
            id: 'docs',
            label: 'docs.yukework.com',
            isDomain: true,
            color: 'cyan',
            rows: [
              {
                id: 2,
                title: 'Log Search Guide',
                pathHint: '/guide/logs',
                windowIndex: 1,
                quickNumber: 2,
              },
            ],
          },
        ]
      : settings.defaultViewMode === 'window'
        ? [
            {
              id: 'w1',
              label: t('groupWindowTitle', '1'),
              color: 'blue',
              rows: [
                {
                  id: 1,
                  title: 'EasyTab — Pull Requests',
                  pathHint: '/pulls',
                  windowIndex: 1,
                  selected: true,
                  quickNumber: 1,
                },
                {
                  id: 2,
                  title: 'Extensions API Reference',
                  pathHint: '/docs/api',
                  windowIndex: 1,
                  quickNumber: 2,
                },
              ],
            },
            {
              id: 'w2',
              label: t('groupWindowTitle', '2'),
              color: 'orange',
              rows: [
                {
                  id: 3,
                  title: 'Design Systems · X',
                  pathHint: '/home',
                  windowIndex: 2,
                  quickNumber: 3,
                },
              ],
            },
          ]
        : [
            {
              id: 'g1',
              label: settings.defaultViewMode === 'tabGroups' ? 'Code' : 'github.com',
              isDomain: settings.defaultViewMode !== 'tabGroups',
              color: 'cyan',
              rows: [
                {
                  id: 1,
                  title: 'EasyTab — Pull Requests',
                  pathHint: '/pulls',
                  windowIndex: 1,
                  selected: true,
                  quickNumber: 1,
                },
                {
                  id: 2,
                  title: 'Extensions API Reference',
                  pathHint: '/docs/api',
                  windowIndex: 1,
                  quickNumber: 2,
                },
              ],
            },
            {
              id: 'g2',
              label: settings.defaultViewMode === 'tabGroups' ? 'Reading' : 'x.com',
              isDomain: settings.defaultViewMode !== 'tabGroups',
              color: 'orange',
              rows: [
                {
                  id: 3,
                  title: 'Design Systems · X',
                  pathHint: '/home',
                  windowIndex: 2,
                  quickNumber: 3,
                },
              ],
            },
          ];

  const renderLabel = (sec: DemoSection) => {
    if (sec.isDomain && settings.highlightSubdomainPrefix) {
      const parts = splitDomainDisplay(sec.label);
      if (parts.secondary) {
        return (
          <span class="truncate">
            <span class="font-semibold text-[var(--et-text)]">{parts.primary}</span>
            <span class="font-normal text-[var(--et-text-faint)]">{parts.secondary}</span>
          </span>
        );
      }
    }
    return <span class="truncate font-semibold text-[var(--et-text)]">{sec.label}</span>;
  };

  const renderCard = (sec: DemoSection, bar: 'left' | 'top') => (
    <div key={sec.id} data-grp-accent={sec.color} data-bar={bar} class="et-group-card flex flex-col">
      <div class="flex h-[25px] items-center gap-[5px] border-b border-[var(--et-divider)] bg-[var(--et-card-header-bg)] px-[8px] text-[10px]">
        <span data-color={sec.color} class="et-grp-dot h-[7px] w-[7px] shrink-0 rounded-full" />
        {renderLabel(sec)}
        <span class="inline-flex h-[13px] min-w-[13px] items-center justify-center rounded-full bg-[var(--et-badge-bg)] px-[4px] text-[8px] font-semibold text-[var(--et-text-muted)]">
          {sec.rows.length}
        </span>
      </div>
      <div class="flex flex-col p-[4px]" style={{ gap: 'var(--et-row-gap)' }}>
        {sec.rows.map((row) => (
          <div
            key={row.id}
            style={{
              height: 'calc(var(--et-row-height) - 4px)',
              paddingLeft: '7px',
              paddingRight: '7px',
              borderRadius: '6px',
              border: row.selected ? '1.5px solid var(--et-accent-ring)' : '1.5px solid transparent',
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
              {settings.showUrlSubtitle && (
                <span class="truncate text-[9px] text-[var(--et-text-faint)]">{row.pathHint}</span>
              )}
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

  // Scale sidebar preview width gently from setting (180..320 -> 130..186)
  const previewSidebarPx = Math.round(130 + ((settings.sidebarWidth - 180) / 140) * 56);
  const showPeekMock = settings.previewMode === 'peek';
  const showPaneMock = settings.previewMode === 'pane';
  const showPopoverMock = settings.previewMode === 'popover';

  const renderPreviewMockContent = () => (
    <div class="flex flex-col gap-[5px]">
      <div
        class="relative w-full overflow-hidden rounded-[6px] border border-[var(--et-card-border)]"
        style={{
          aspectRatio: '16 / 10',
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--et-accent) 18%, var(--et-card-bg)), var(--et-card-bg))',
        }}
      >
        <div class="flex h-[12px] items-center gap-[2.5px] border-b border-[var(--et-divider)] px-[5px]">
          <span class="h-[4px] w-[4px] rounded-full bg-[#ff5f57]" />
          <span class="h-[4px] w-[4px] rounded-full bg-[#febc2e]" />
          <span class="h-[4px] w-[4px] rounded-full bg-[#28c840]" />
        </div>
        <div class="p-[6px] flex flex-col gap-[3px]">
          <div class="h-[5px] w-[62%] rounded-full bg-[var(--et-accent)] opacity-35" />
          <div class="h-[4px] w-[88%] rounded-full bg-[var(--et-text-faint)] opacity-25" />
          <div class="h-[4px] w-[74%] rounded-full bg-[var(--et-text-faint)] opacity-20" />
        </div>
      </div>
      <div class="truncate text-[9px] font-semibold text-[var(--et-text)]">
        EasyTab — Pull Requests
      </div>
      <div class="truncate text-[8px] text-[var(--et-text-faint)]">
        github.com/Cunninger/EasyTab
      </div>
    </div>
  );

  return (
    <div class="opt-preview-stage relative">
      <div
        data-theme={resolvedTheme}
        data-accent={settings.accentColor}
        data-glass={settings.glassStyle}
        data-density={settings.density}
        class="et-root et-glass w-full max-w-[560px] rounded-[13px] overflow-hidden"
        aria-hidden="true"
      >
        {showPeekMock && (
          <div class="flex items-center gap-[5px] border-b border-[var(--et-divider)] bg-[var(--et-accent-fill)] px-[10px] py-[4px] text-[9px] font-medium text-[var(--et-accent)]">
            <span class="h-[5px] w-[5px] shrink-0 rounded-full bg-[var(--et-accent)]" />
            <span class="truncate">{t('peekBannerHint')}</span>
          </div>
        )}
        {settings.showSearchBar && (
          <div class="flex items-center gap-[7px] border-b border-[var(--et-divider)] px-[11px] py-[7px]">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" class="shrink-0 text-[var(--et-text-faint)]">
              <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5" />
              <path d="M10.7 10.7L13.7 13.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
            <span class="text-[11px] text-[var(--et-text-faint)]">{t('searchPlaceholder')}</span>
          </div>
        )}

        <div class="flex items-center justify-between gap-[6px] border-b border-[var(--et-divider)] px-[9px] py-[5px]">
          <div class="flex items-center gap-[2px] rounded-[6px] bg-[var(--et-surface-subtle)] p-[2px]">
            {VIEW_TABS.map((mode) => (
              <span
                key={mode}
                style={
                  settings.defaultViewMode === mode
                    ? {
                        background: 'var(--et-seg-active-bg)',
                        boxShadow: 'var(--et-seg-active-shadow)',
                      }
                    : undefined
                }
                class={`rounded-[4px] px-[6px] py-[2px] text-[9px] ${
                  settings.defaultViewMode === mode
                    ? 'font-semibold text-[var(--et-text)]'
                    : 'font-medium text-[var(--et-text-muted)]'
                }`}
              >
                {viewLabel(mode)}
              </span>
            ))}
          </div>
          {settings.enableNativeGroupActions && (
            <span class="rounded-[5px] bg-[var(--et-accent-fill)] px-[6px] py-[2px] text-[9px] font-medium text-[var(--et-accent)]">
              {t('actionAutoGroupDomains')}
            </span>
          )}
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

        <div class="flex">
          <div class="min-w-0 flex-1">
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
                  border: row.selected ? '1.5px solid var(--et-accent-ring)' : '1.5px solid transparent',
                  backgroundColor: row.selected ? 'var(--et-accent-fill)' : 'transparent',
                }}
                class="flex items-center justify-between gap-[6px]"
              >
                <div class="flex min-w-0 items-center gap-[6px]">
                  <span class="truncate text-[11px] font-medium text-[var(--et-text)]">{row.title}</span>
                  {settings.showUrlSubtitle && (
                    <span class="truncate text-[9px] text-[var(--et-text-faint)]">{row.pathHint}</span>
                  )}
                </div>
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
            <div
              style={{ width: `${previewSidebarPx}px` }}
              class="shrink-0 border-r border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[6px] space-y-[3px]"
            >
              <div
                data-active="true"
                style={{
                  ['--et-grp-accent' as string]: 'var(--et-accent)',
                  height: '26px',
                  fontSize: '10px',
                }}
                class="et-sidebar-item"
              >
                <span>{t('groupAll')}</span>
                <span class="text-[9px] opacity-70">2</span>
              </div>
              {demoSections.map((sec) => (
                <div
                  key={sec.id}
                  data-grp-accent={sec.color}
                  style={{ height: '26px', fontSize: '9.5px' }}
                  class="et-sidebar-item"
                >
                  {renderLabel(sec)}
                  <span class="text-[9px] opacity-60">{sec.rows.length}</span>
                </div>
              ))}
            </div>
            <div class="flex-1 min-w-0 p-[7px] flex flex-col gap-[7px]">
              {demoSections.map((sec) => renderCard(sec, 'left'))}
            </div>
          </div>
        ) : layout === 'grid' ? (
          <div
            class="p-[8px]"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gridAutoRows: 'max-content',
              gap: '8px',
              alignItems: 'start',
            }}
          >
            {demoSections.map((sec) => renderCard(sec, 'top'))}
          </div>
        ) : (
          <div class="p-[8px] flex flex-col gap-[8px]">
            {demoSections.map((sec) => renderCard(sec, 'left'))}
          </div>
        )}
          </div>
          {showPaneMock && (
            <div class="w-[144px] shrink-0 border-l border-[var(--et-divider)] bg-[var(--et-sidebar-bg)] p-[8px]">
              {renderPreviewMockContent()}
            </div>
          )}
        </div>
      </div>

      {showPopoverMock && (
        <div
          data-theme={resolvedTheme}
          data-accent={settings.accentColor}
          data-glass={settings.glassStyle}
          class="et-root et-glass pointer-events-none hidden sm:block w-[138px] rounded-[10px] p-[6px] shrink-0 -ml-[18px] mt-[26px] z-10"
          aria-hidden="true"
        >
          {renderPreviewMockContent()}
        </div>
      )}
    </div>
  );
}
