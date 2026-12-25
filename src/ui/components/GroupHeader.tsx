import { useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import type { TabSection } from '../../core/types';

interface GroupHeaderProps {
  section: TabSection;
  collapsed: boolean;
  faviconUrl?: string;
  onToggleCollapse: () => void;
  onGroupDomain?: () => void;
  onCloseSectionTabs?: () => void;
}

export function isValidFaviconUrl(url?: string): url is string {
  return Boolean(
    url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:image/')),
  );
}

export function GroupHeader({
  section,
  collapsed,
  faviconUrl,
  onToggleCollapse,
  onGroupDomain,
  onCloseSectionTabs,
}: GroupHeaderProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showGroupDomainBtn = section.kind === 'domain' && Boolean(onGroupDomain);
  const showCloseBtn =
    (section.kind === 'domain' || section.kind === 'nativeGroup') && Boolean(onCloseSectionTabs);
  const showFavicon = section.kind === 'domain' && !imgFailed && isValidFaviconUrl(faviconUrl);

  return (
    <div
      class={`group/hdr flex h-[30px] items-center justify-between gap-[6px] px-[8px] select-none bg-[var(--et-card-header-bg)] ${
        collapsed ? '' : 'border-b border-[var(--et-divider)]'
      }`}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? t('actionExpandGroup') : t('actionCollapseGroup')}
        class="flex min-w-0 flex-1 items-center gap-[7px] rounded-[5px] py-[2px] text-left hover:opacity-85"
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
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>

        {showFavicon ? (
          <img
            src={faviconUrl}
            alt=""
            width={15}
            height={15}
            onError={() => setImgFailed(true)}
            class="h-[15px] w-[15px] shrink-0 rounded-[3px] object-contain"
          />
        ) : section.color ? (
          <span
            data-color={section.color}
            class="et-grp-dot h-[8px] w-[8px] shrink-0 rounded-full"
          />
        ) : null}

        <span class="truncate text-[12px] font-semibold tracking-[0.005em] text-[var(--et-text)]">
          {section.title}
        </span>

        <span class="inline-flex h-[17px] min-w-[17px] shrink-0 items-center justify-center rounded-full bg-[var(--et-badge-bg)] px-[5px] text-[10px] font-semibold tabular-nums text-[var(--et-text-muted)]">
          {section.count}
        </span>
      </button>

      {(showGroupDomainBtn || showCloseBtn) && (
        <div class="flex shrink-0 items-center gap-[4px] opacity-0 transition-opacity duration-100 group-hover/hdr:opacity-100 focus-within:opacity-100">
          {showGroupDomainBtn && (
            <button
              type="button"
              onClick={onGroupDomain}
              class="rounded-[4px] bg-[var(--et-badge-bg)] px-[6px] py-[2px] text-[10px] font-medium text-[var(--et-accent)] hover:bg-[var(--et-accent-fill)]"
            >
              {t('actionGroupThisDomain')}
            </button>
          )}
          {showCloseBtn && (
            <button
              type="button"
              onClick={onCloseSectionTabs}
              title={t('actionCloseGroup')}
              class="rounded-[4px] bg-[var(--et-badge-bg)] px-[6px] py-[2px] text-[10px] font-medium text-[var(--et-text-muted)] hover:bg-[var(--et-danger-bg)] hover:text-[var(--et-danger)]"
            >
              {t('actionCloseGroup')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
