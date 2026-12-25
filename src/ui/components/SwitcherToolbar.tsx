import { t } from '../../core/i18n';
import type {
  DomainGranularity,
  EasyTabSettings,
  GroupLayoutMode,
  HostMode,
  TabSection,
  ViewMode,
} from '../../core/types';
import { isValidFaviconUrl } from './GroupHeader';

const VIEW_MODES: readonly ViewMode[] = ['mru', 'tabGroups', 'window', 'domain'];

export function sectionFavicon(section: TabSection): string | undefined {
  if (section.kind !== 'domain') return undefined;
  return section.tabs.find((item) => isValidFaviconUrl(item.favIconUrl))?.favIconUrl;
}

export function layoutLabel(mode: GroupLayoutMode): string {
  switch (mode) {
    case 'cards':
      return t('optLayoutCards');
    case 'sidebar':
      return t('optLayoutSidebar');
    case 'grid':
      return t('optLayoutGrid');
    case 'pills':
      return t('optLayoutPills');
  }
}

function viewLabel(mode: ViewMode): string {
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
}

interface SwitcherToolbarProps {
  hostMode: HostMode;
  activePeekMode: boolean;
  isOverlayPeek: boolean;
  isRestrictedFallback: boolean;
  peekBannerText: string;
  isSkippedBanner: boolean;
  settings: EasyTabSettings;
  shortcut?: string;
  query: string;
  searchInputRef: { current: HTMLInputElement | null };
  viewMode: ViewMode;
  groupLayout: GroupLayoutMode;
  domainGranularity: DomainGranularity;
  isGroupedView: boolean;
  nativeGroupEnabled: boolean;
  closableDuplicateCount: number;
  sections: readonly TabSection[];
  filteredTabCount: number;
  selectedSectionId: string | null;
  renderSectionTitle: (section: TabSection) => preact.ComponentChildren;
  onQueryChange: (next: string) => void;
  onSearchFocusChange: (focused: boolean) => void;
  onSelectViewMode: (mode: ViewMode) => void;
  onSwitchDomainGranularity: (granularity: DomainGranularity) => void;
  onCloseDuplicates: () => void;
  onRunGroupByDomain: () => void;
  onToggleLivePeek: () => void;
  onCycleLayout: () => void;
  onOpenSettings: () => void;
  onRestorePeekCancel: () => void;
  onSelectSectionId: (id: string | null) => void;
}

export function SwitcherToolbar({
  hostMode,
  activePeekMode,
  isOverlayPeek,
  isRestrictedFallback,
  peekBannerText,
  isSkippedBanner,
  settings,
  shortcut,
  query,
  searchInputRef,
  viewMode,
  groupLayout,
  domainGranularity,
  isGroupedView,
  nativeGroupEnabled,
  closableDuplicateCount,
  sections,
  filteredTabCount,
  selectedSectionId,
  renderSectionTitle,
  onQueryChange,
  onSearchFocusChange,
  onSelectViewMode,
  onSwitchDomainGranularity,
  onCloseDuplicates,
  onRunGroupByDomain,
  onToggleLivePeek,
  onCycleLayout,
  onOpenSettings,
  onRestorePeekCancel,
  onSelectSectionId,
}: SwitcherToolbarProps) {
  const isLivePeekSettingOn = settings.previewMode === 'peek';

  return (
    <>
      {/* Live Peek dynamic status bar + one-click restore */}
      {activePeekMode && (
        <div
          class={`et-ghost-fade relative shrink-0 flex items-center justify-between gap-[8px] border-b border-[var(--et-divider)] px-[12px] py-[5px] text-[11px] font-medium ${
            isSkippedBanner
              ? 'bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)]'
              : 'bg-[var(--et-accent-fill)] text-[var(--et-accent)]'
          }`}
        >
          <div class="flex min-w-0 flex-1 items-center gap-[6px]">
            <span
              class={`h-[6px] w-[6px] shrink-0 rounded-full ${
                isSkippedBanner ? 'bg-[var(--et-text-faint)]' : 'bg-[var(--et-accent)]'
              }`}
            />
            <span class="truncate" title={peekBannerText}>
              {peekBannerText}
            </span>
          </div>
          <button
            type="button"
            onClick={onRestorePeekCancel}
            class="shrink-0 rounded-[5px] border border-[var(--et-accent-ring)] bg-[var(--et-panel-bg)] px-[7px] py-[1.5px] text-[10px] font-semibold text-[var(--et-accent)] transition-colors hover:bg-[var(--et-accent)] hover:text-white"
          >
            {t('peekRestoreBtn')}
          </button>
          {isOverlayPeek && settings.peekAutoGhost && (
            <div class="et-peek-progress" aria-hidden="true" />
          )}
        </div>
      )}

      {/* Fallback notice on restricted pages */}
      {!activePeekMode && hostMode !== 'overlay' && isRestrictedFallback && (
        <div class="shrink-0 border-b border-[var(--et-divider)] bg-[var(--et-accent-fill)] px-[14px] py-[5px] text-[11px] text-[var(--et-text-muted)]">
          {t('fallbackNotice')}
        </div>
      )}

      {/* Search bar (optional via settings) */}
      {settings.showSearchBar && (
        <div class="et-ghost-fade shrink-0 flex items-center gap-[10px] border-b border-[var(--et-divider)] px-[14px] py-[11px]">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            class="shrink-0 text-[var(--et-text-faint)]"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5" />
            <path
              d="M10.7 10.7L13.7 13.7"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onInput={(e) => onQueryChange((e.target as HTMLInputElement).value)}
            onFocus={() => onSearchFocusChange(true)}
            onBlur={() => onSearchFocusChange(false)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchAriaLabel')}
            class="h-[24px] min-w-0 flex-1 bg-transparent text-[14px] text-[var(--et-text)] placeholder:text-[var(--et-text-faint)] outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                searchInputRef.current?.focus();
              }}
              class="flex h-[20px] w-[20px] items-center justify-center rounded-full bg-[var(--et-badge-bg)] text-[12px] text-[var(--et-text-muted)] hover:text-[var(--et-text)]"
            >
              ×
            </button>
          ) : shortcut ? (
            <kbd class="et-kbd shrink-0">{shortcut}</kbd>
          ) : null}
        </div>
      )}

      {/* View switcher, dedup, live peek toggle, layout switcher & settings */}
      <div class="et-ghost-fade shrink-0 flex items-center justify-between gap-[8px] border-b border-[var(--et-divider)] px-[12px] py-[7px]">
        <div class="flex items-center gap-[2px] rounded-[8px] bg-[var(--et-surface-subtle)] p-[2.5px]">
          {VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onSelectViewMode(mode)}
              style={
                viewMode === mode
                  ? {
                      background: 'var(--et-seg-active-bg)',
                      boxShadow: 'var(--et-seg-active-shadow)',
                    }
                  : undefined
              }
              class={`rounded-[6px] px-[9px] py-[3px] text-[11px] whitespace-nowrap transition-colors ${
                viewMode === mode
                  ? 'font-semibold text-[var(--et-text)]'
                  : 'font-medium text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
              }`}
            >
              {viewLabel(mode)}
            </button>
          ))}
        </div>

        <div class="flex items-center gap-[5px]">
          {viewMode === 'domain' && (
            <div
              class="flex items-center gap-[1px] rounded-[7px] bg-[var(--et-surface-subtle)] p-[2px]"
              title={t('domainToggleTitle')}
            >
              <button
                type="button"
                onClick={() => onSwitchDomainGranularity('etld1')}
                style={
                  domainGranularity === 'etld1'
                    ? {
                        background: 'var(--et-seg-active-bg)',
                        boxShadow: 'var(--et-seg-active-shadow)',
                      }
                    : undefined
                }
                class={`rounded-[5px] px-[7px] py-[2px] text-[10px] whitespace-nowrap transition-colors ${
                  domainGranularity === 'etld1'
                    ? 'font-semibold text-[var(--et-text)]'
                    : 'font-medium text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
                }`}
              >
                {t('domainToggleRoot')}
              </button>
              <button
                type="button"
                onClick={() => onSwitchDomainGranularity('subdomain')}
                style={
                  domainGranularity !== 'etld1'
                    ? {
                        background: 'var(--et-seg-active-bg)',
                        boxShadow: 'var(--et-seg-active-shadow)',
                      }
                    : undefined
                }
                class={`rounded-[5px] px-[7px] py-[2px] text-[10px] whitespace-nowrap transition-colors ${
                  domainGranularity !== 'etld1'
                    ? 'font-semibold text-[var(--et-text)]'
                    : 'font-medium text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
                }`}
              >
                {t('domainToggleSub')}
              </button>
            </div>
          )}

          {closableDuplicateCount > 0 && (
            <button
              type="button"
              onClick={onCloseDuplicates}
              title={t('actionCloseDuplicatesTitle', String(closableDuplicateCount))}
              aria-label={t('actionCloseDuplicatesTitle', String(closableDuplicateCount))}
              class="flex h-[26px] items-center gap-[4px] rounded-[7px] bg-[var(--et-surface-subtle)] px-[8px] text-[11px] font-medium whitespace-nowrap text-[var(--et-text-muted)] transition-colors hover:bg-[var(--et-accent-fill)] hover:text-[var(--et-accent)]"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="5" y="2.5" width="8.5" height="8.5" rx="1.5" stroke="currentColor" stroke-width="1.35" />
                <path
                  d="M10.5 13.5H4a1.5 1.5 0 01-1.5-1.5V5.5"
                  stroke="currentColor"
                  stroke-width="1.35"
                  stroke-linecap="round"
                />
              </svg>
              <span class="tabular-nums">
                {t('actionCloseDuplicates', String(closableDuplicateCount))}
              </span>
            </button>
          )}

          {nativeGroupEnabled && (
            <button
              type="button"
              onClick={onRunGroupByDomain}
              title={t('actionAutoGroupDomains')}
              class="flex h-[26px] items-center gap-[5px] rounded-[7px] bg-[var(--et-accent-fill)] px-[8px] text-[11px] font-medium whitespace-nowrap text-[var(--et-accent)] hover:opacity-85"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2" y="2.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="9" y="2.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="2" y="9.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="9" y="9.5" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
              </svg>
              <span>{t('actionAutoGroupDomains')}</span>
            </button>
          )}

          {/* Quick in-panel Live Peek toggle */}
          <button
            type="button"
            aria-pressed={isLivePeekSettingOn}
            onClick={onToggleLivePeek}
            title={t(isLivePeekSettingOn ? 'actionToggleLivePeekOn' : 'actionToggleLivePeekOff')}
            aria-label={t(
              isLivePeekSettingOn ? 'actionToggleLivePeekOn' : 'actionToggleLivePeekOff',
            )}
            class={`flex h-[26px] w-[26px] items-center justify-center rounded-[7px] transition-colors ${
              isLivePeekSettingOn
                ? 'bg-[var(--et-accent-fill)] text-[var(--et-accent)]'
                : 'bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]'
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M1.75 8C3.1 4.9 5.35 3.4 8 3.4C10.65 3.4 12.9 4.9 14.25 8C12.9 11.1 10.65 12.6 8 12.6C5.35 12.6 3.1 11.1 1.75 8Z"
                stroke="currentColor"
                stroke-width="1.35"
                stroke-linejoin="round"
              />
              <circle cx="8" cy="8" r="2.1" stroke="currentColor" stroke-width="1.35" />
              {!isLivePeekSettingOn && (
                <path
                  d="M3 13L13 3"
                  stroke="currentColor"
                  stroke-width="1.35"
                  stroke-linecap="round"
                />
              )}
            </svg>
          </button>

          {isGroupedView && (
            <button
              type="button"
              onClick={onCycleLayout}
              title={`${t('actionCycleLayout')}: ${layoutLabel(groupLayout)}`}
              aria-label={t('actionCycleLayout')}
              class="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                {groupLayout === 'sidebar' ? (
                  <>
                    <rect x="2" y="2.5" width="4" height="11" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="7.5" y="2.5" width="6.5" height="11" rx="1" stroke="currentColor" stroke-width="1.35" />
                  </>
                ) : groupLayout === 'grid' ? (
                  <>
                    <rect x="2" y="2.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="9" y="2.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="2" y="9" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.35" />
                    <rect x="9" y="9" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.35" />
                  </>
                ) : groupLayout === 'pills' ? (
                  <>
                    <rect x="2" y="2.5" width="4.5" height="2.5" rx="1.25" fill="currentColor" />
                    <rect x="7.5" y="2.5" width="4.5" height="2.5" rx="1.25" stroke="currentColor" stroke-width="1.1" />
                    <rect x="2" y="6.8" width="12" height="6.7" rx="1.2" stroke="currentColor" stroke-width="1.35" />
                  </>
                ) : (
                  <>
                    <rect x="2" y="2.5" width="12" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.35" />
                    <rect x="2" y="9" width="12" height="4.5" rx="1.2" stroke="currentColor" stroke-width="1.35" />
                  </>
                )}
              </svg>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            title={t('actionOpenSettings')}
            aria-label={t('actionOpenSettings')}
            class="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-[var(--et-surface-subtle)] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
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

      {/* Scheme D: Top horizontal pill directory */}
      {isGroupedView && groupLayout === 'pills' && sections.length > 0 && (
        <div class="shrink-0 et-scroll-x flex items-center gap-[6px] overflow-x-auto border-b border-[var(--et-divider)] px-[12px] py-[7px]">
          <button
            type="button"
            onClick={() => onSelectSectionId(null)}
            class={`inline-flex shrink-0 items-center gap-[5px] rounded-full border px-[10px] py-[3px] text-[11px] font-medium transition-colors ${
              selectedSectionId === null
                ? 'border-[var(--et-accent)] bg-[var(--et-accent-fill)] text-[var(--et-accent)]'
                : 'border-[var(--et-card-border)] bg-[var(--et-card-bg)] text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
            }`}
          >
            <span>{t('groupAll')}</span>
            <span class="tabular-nums opacity-75">{filteredTabCount}</span>
          </button>

          {sections.map((section) => {
            const active = selectedSectionId === section.id;
            const fav = sectionFavicon(section);
            return (
              <button
                key={section.id}
                type="button"
                data-grp-accent={section.color ?? 'grey'}
                onClick={() => onSelectSectionId(active ? null : section.id)}
                title={section.title}
                class={`inline-flex shrink-0 items-center gap-[6px] rounded-full border px-[10px] py-[3px] text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--et-grp-accent)] bg-[var(--et-accent-fill)] text-[var(--et-text)]'
                    : 'border-[var(--et-card-border)] bg-[var(--et-card-bg)] text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
                }`}
              >
                {fav ? (
                  <img
                    src={fav}
                    alt=""
                    width={13}
                    height={13}
                    class="h-[13px] w-[13px] shrink-0 rounded-[3px] object-contain"
                  />
                ) : (
                  <span
                    data-color={section.color ?? 'grey'}
                    class="et-grp-dot h-[7px] w-[7px] shrink-0 rounded-full"
                  />
                )}
                <span class="max-w-[160px] truncate">{renderSectionTitle(section)}</span>
                <span class="tabular-nums opacity-70">{section.count}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
