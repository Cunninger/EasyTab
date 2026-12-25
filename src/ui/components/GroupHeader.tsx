import { useState } from 'preact/hooks';
import { splitDomainDisplay } from '../../core/domain';
import { t } from '../../core/i18n';
import type { TabSection } from '../../core/types';

interface GroupHeaderProps {
  section: TabSection;
  collapsed: boolean;
  faviconUrl?: string;
  highlightSubdomainPrefix?: boolean;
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
  highlightSubdomainPrefix = true,
  onToggleCollapse,
  onGroupDomain,
  onCloseSectionTabs,
}: GroupHeaderProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showGroupDomainBtn = section.kind === 'domain' && Boolean(onGroupDomain);
  const showCloseBtn =
    (section.kind === 'domain' || section.kind === 'nativeGroup') && Boolean(onCloseSectionTabs);
  const showFavicon = section.kind === 'domain' && !imgFailed && isValidFaviconUrl(faviconUrl);

  const domainParts =
    section.kind === 'domain' && highlightSubdomainPrefix
      ? splitDomainDisplay(section.title)
      : null;

  return (
    <div
      class={`group/hdr flex h-[34px] items-center justify-between gap-[6px] px-[9px] select-none bg-[var(--et-card-header-bg)] ${
        collapsed ? '' : 'border-b border-[var(--et-divider)]'
      }`}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        title={section.title}
        aria-label={collapsed ? t('actionExpandGroup') : t('actionCollapseGroup')}
        class="flex min-w-0 flex-1 items-center gap-[8px] rounded-[5px] py-[2px] text-left hover:opacity-90"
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
          <span class="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[5px] bg-[var(--et-surface-subtle)]">
            <img
              src={faviconUrl}
              alt=""
              width={14}
              height={14}
              onError={() => setImgFailed(true)}
              class="h-[14px] w-[14px] rounded-[2px] object-contain"
            />
          </span>
        ) : section.color ? (
          <span
            data-color={section.color}
            class="et-grp-dot h-[8px] w-[8px] shrink-0 rounded-full"
          />
        ) : null}

        <span class="truncate text-[12px] tracking-[0.005em]">
          {domainParts && domainParts.secondary ? (
            <>
              <span class="font-semibold text-[var(--et-text)]">{domainParts.primary}</span>
              <span class="font-normal text-[var(--et-text-faint)]">{domainParts.secondary}</span>
            </>
          ) : (
            <span class="font-semibold text-[var(--et-text)]">{section.title}</span>
          )}
        </span>

        <span class="inline-flex h-[17px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--et-badge-bg)] px-[5px] text-[10px] font-semibold tabular-nums text-[var(--et-text-muted)]">
          {section.count}
        </span>
      </button>

      {(showGroupDomainBtn || showCloseBtn) && (
        <div class="flex shrink-0 items-center gap-[4px] opacity-0 transition-opacity duration-100 group-hover/hdr:opacity-100 focus-within:opacity-100">
          {showGroupDomainBtn && (
            <button
              type="button"
              onClick={onGroupDomain}
              class="rounded-[5px] bg-[var(--et-badge-bg)] px-[7px] py-[2px] text-[10px] font-medium text-[var(--et-accent)] hover:bg-[var(--et-accent-fill)]"
            >
              {t('actionGroupThisDomain')}
            </button>
          )}
          {showCloseBtn && (
            <button
              type="button"
              onClick={onCloseSectionTabs}
              title={t('actionCloseGroup')}
              class="rounded-[5px] bg-[var(--et-badge-bg)] px-[7px] py-[2px] text-[10px] font-medium text-[var(--et-text-muted)] hover:bg-[var(--et-danger-bg)] hover:text-[var(--et-danger)]"
            >
              {t('actionCloseGroup')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
