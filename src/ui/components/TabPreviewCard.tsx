import { useEffect, useState } from 'preact/hooks';
import { extractDomainKey, pickStableGroupColor } from '../../core/domain';
import { t } from '../../core/i18n';
import { isRestrictedUrl } from '../../core/restricted';
import { formatCleanPreviewUrl } from '../../core/thumbnail';
import type { TabGroupInfo, TabItem } from '../../core/types';
import { isValidFaviconUrl } from './GroupHeader';

interface TabPreviewCardProps {
  tab: TabItem;
  thumbnailUrl: string | null;
  groupInfo?: TabGroupInfo;
  multiWindow: boolean;
  variant: 'popover' | 'pane';
}

function FallbackGlobe() {
  return (
    <svg width="24" height="24" viewBox="0 0 16 16" fill="none" class="opacity-65" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.2" />
      <ellipse cx="8" cy="8" rx="2.75" ry="6.25" stroke="currentColor" stroke-width="1.05" />
      <path d="M2 8h12" stroke="currentColor" stroke-width="1.05" />
    </svg>
  );
}

export function TabPreviewCard({
  tab,
  thumbnailUrl,
  groupInfo,
  multiWindow,
  variant,
}: TabPreviewCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [tab.favIconUrl, tab.id]);

  const domainResult = extractDomainKey(tab.url, 'etld1');
  const displayHost = !domainResult.isInternal
    ? domainResult.key
    : formatCleanPreviewUrl(tab.url).split('/')[0] || 'Tab';
  const accentColor = groupInfo?.color ?? pickStableGroupColor(displayHost);
  const restricted = isRestrictedUrl(tab.url);
  const showFavicon = !imgFailed && isValidFaviconUrl(tab.favIconUrl);
  const cleanUrl = formatCleanPreviewUrl(tab.url);

  const hasChips =
    Boolean(groupInfo) || multiWindow || tab.pinned || tab.audible || tab.muted || tab.discarded;

  return (
    <div
      data-grp-accent={accentColor}
      class={
        variant === 'popover'
          ? 'et-glass et-preview-enter w-[280px] rounded-[13px] p-[9px]'
          : 'flex h-full flex-col'
      }
    >
      {/* 16:10 visual preview frame */}
      <div
        class="relative w-full overflow-hidden rounded-[9px] border border-[var(--et-card-border)] bg-[var(--et-card-bg)]"
        style={{ aspectRatio: '16 / 10' }}
      >
        {thumbnailUrl ? (
          <>
            <img
              src={thumbnailUrl}
              alt=""
              class="h-full w-full object-cover object-top"
            />
            <div
              class="pointer-events-none absolute inset-0 rounded-[9px]"
              style={{ boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.06)' }}
            />
          </>
        ) : (
          <div class="et-preview-fallback flex h-full w-full flex-col items-center justify-center gap-[8px] px-[14px] text-center">
            <div class="flex h-[44px] w-[44px] items-center justify-center rounded-[12px] border border-[var(--et-card-border)] bg-[var(--et-panel-bg)] shadow-sm">
              {showFavicon ? (
                <img
                  src={tab.favIconUrl}
                  alt=""
                  width={26}
                  height={26}
                  class="h-[26px] w-[26px] object-contain"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <FallbackGlobe />
              )}
            </div>
            <div class="flex w-full flex-col items-center gap-[2px]">
              <span class="max-w-full truncate text-[11.5px] font-semibold text-[var(--et-text)]">
                {displayHost}
              </span>
              <span class="max-w-full truncate text-[10px] text-[var(--et-text-faint)]">
                {restricted ? t('previewRestrictedHint') : t('previewNotCaptured')}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Metadata footer */}
      <div class="mt-[9px] flex flex-col gap-[5px] px-[2px]">
        <div
          class="et-line-clamp-2 text-[12.5px] font-semibold leading-[1.35] text-[var(--et-text)]"
          title={tab.title}
        >
          {tab.title}
        </div>
        {cleanUrl && (
          <div
            class="et-line-clamp-2 break-all text-[11px] leading-[1.35] text-[var(--et-text-faint)]"
            title={tab.url}
          >
            {cleanUrl}
          </div>
        )}

        {hasChips && (
          <div class="mt-[2px] flex flex-wrap items-center gap-[4px]">
            {groupInfo && (
              <span class="inline-flex max-w-[130px] items-center gap-[4px] rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1.5px] text-[10px] font-medium text-[var(--et-badge-text)]">
                <span
                  data-color={groupInfo.color}
                  class="et-grp-dot h-[6px] w-[6px] shrink-0 rounded-full"
                />
                <span class="truncate">{groupInfo.title || t('groupUntitled')}</span>
              </span>
            )}
            {multiWindow && (
              <span class="inline-flex items-center rounded-full border border-[var(--et-badge-border)] px-[6px] py-[1px] text-[10px] font-medium text-[var(--et-badge-text)]">
                {t('groupWindowTitle', String(tab.windowIndex))}
              </span>
            )}
            {tab.pinned && (
              <span class="inline-flex items-center rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1.5px] text-[10px] text-[var(--et-text-muted)]">
                {t('badgePinned')}
              </span>
            )}
            {tab.muted ? (
              <span class="inline-flex items-center rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1.5px] text-[10px] text-[var(--et-text-muted)]">
                {t('badgeMuted')}
              </span>
            ) : tab.audible ? (
              <span class="inline-flex items-center rounded-full bg-[var(--et-accent-fill)] px-[6px] py-[1.5px] text-[10px] font-medium text-[var(--et-accent)]">
                {t('badgeAudible')}
              </span>
            ) : null}
            {tab.discarded && (
              <span class="inline-flex items-center rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1.5px] text-[10px] text-[var(--et-text-faint)]">
                {t('badgeDiscarded')}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
