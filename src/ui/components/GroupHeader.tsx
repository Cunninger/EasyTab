import { t } from '../../core/i18n';
import type { TabSection } from '../../core/types';

interface GroupHeaderProps {
  section: TabSection;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onGroupDomain?: () => void;
  onCloseSectionTabs?: () => void;
}

export function GroupHeader({
  section,
  collapsed,
  onToggleCollapse,
  onGroupDomain,
  onCloseSectionTabs,
}: GroupHeaderProps) {
  const showGroupDomainBtn = section.kind === 'domain' && Boolean(onGroupDomain);
  const showCloseBtn =
    (section.kind === 'domain' || section.kind === 'nativeGroup') && Boolean(onCloseSectionTabs);

  return (
    <div class="group/hdr flex h-[26px] items-center justify-between gap-[6px] px-[6px] pt-[4px] select-none">
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? t('actionExpandGroup') : t('actionCollapseGroup')}
        class="flex min-w-0 flex-1 items-center gap-[6px] rounded-[5px] px-[4px] py-[2px] text-left hover:bg-[var(--et-surface-subtle)]"
      >
        <svg
          width="11"
          height="11"
          viewBox="0 0 12 12"
          fill="none"
          class={`shrink-0 text-[var(--et-text-faint)] transition-transform duration-100 ${
            collapsed ? '-rotate-90' : ''
          }`}
          aria-hidden="true"
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>

        {section.color && (
          <span
            data-color={section.color}
            class="et-grp-dot h-[8px] w-[8px] shrink-0 rounded-full"
          />
        )}

        <span class="truncate text-[11px] font-semibold tracking-[0.01em] text-[var(--et-text-muted)]">
          {section.title}
        </span>

        <span class="inline-flex h-[16px] min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[var(--et-badge-bg)] px-[5px] text-[10px] font-medium tabular-nums text-[var(--et-text-faint)]">
          {section.count}
        </span>
      </button>

      {(showGroupDomainBtn || showCloseBtn) && (
        <div class="flex shrink-0 items-center gap-[4px] opacity-0 transition-opacity duration-100 group-hover/hdr:opacity-100 focus-within:opacity-100">
          {showGroupDomainBtn && (
            <button
              type="button"
              onClick={onGroupDomain}
              class="rounded-[4px] bg-[var(--et-surface-subtle)] px-[6px] py-[1px] text-[10px] font-medium text-[var(--et-accent)] hover:bg-[var(--et-accent-fill)]"
            >
              {t('actionGroupThisDomain')}
            </button>
          )}
          {showCloseBtn && (
            <button
              type="button"
              onClick={onCloseSectionTabs}
              title={t('actionCloseGroup')}
              class="rounded-[4px] bg-[var(--et-surface-subtle)] px-[6px] py-[1px] text-[10px] font-medium text-[var(--et-text-muted)] hover:bg-[var(--et-danger-bg)] hover:text-[var(--et-danger)]"
            >
              {t('actionCloseGroup')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
