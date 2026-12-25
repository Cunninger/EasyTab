import { formatCompactUrlPath } from '../../core/domain';
import { t } from '../../core/i18n';
import type { RecentlyClosedItem } from '../../core/types';
import { isValidFaviconUrl } from './GroupHeader';
import { HighlightText } from './HighlightText';

interface RecentlyClosedSectionProps {
  items: readonly RecentlyClosedItem[];
  query: string;
  onRestoreSession: (sessionId: string) => void;
}

export function RecentlyClosedSection({
  items,
  query,
  onRestoreSession,
}: RecentlyClosedSectionProps) {
  if (items.length === 0) return null;

  return (
    <div class="et-group-card mt-[8px] flex flex-col" data-grp-accent="grey" data-bar="left">
      <div class="flex h-[28px] items-center justify-between border-b border-[var(--et-divider)] bg-[var(--et-card-header-bg)] px-[10px] text-[11px] font-semibold text-[var(--et-text-muted)]">
        <span>{t('recentlyClosedTitle')}</span>
        <span class="rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[0.5px] text-[10px] tabular-nums">
          {items.length}
        </span>
      </div>
      <div class="flex flex-col p-[5px]" style={{ gap: 'var(--et-row-gap)' }}>
        {items.map((item) => {
          const pathHint = formatCompactUrlPath(item.url);
          const hasFav = isValidFaviconUrl(item.favIconUrl);
          return (
            <button
              key={item.sessionId}
              type="button"
              onClick={() => onRestoreSession(item.sessionId)}
              style={{
                height: 'var(--et-row-height)',
                paddingLeft: 'var(--et-row-px)',
                paddingRight: 'var(--et-row-px)',
              }}
              class="flex w-full cursor-pointer items-center justify-between gap-[8px] rounded-[8px] border border-transparent bg-transparent text-left transition-colors hover:bg-[var(--et-surface-hover)]"
            >
              <div class="flex min-w-0 flex-1 items-center gap-[9px] opacity-80">
                <div
                  style={{ width: 'var(--et-icon-size)', height: 'var(--et-icon-size)' }}
                  class="flex shrink-0 items-center justify-center overflow-hidden rounded-[4px]"
                >
                  {hasFav ? (
                    <img
                      src={item.favIconUrl}
                      alt=""
                      width={16}
                      height={16}
                      class="h-full w-full object-contain"
                    />
                  ) : (
                    <span class="text-[11px] text-[var(--et-text-faint)]">↺</span>
                  )}
                </div>
                <div class="flex min-w-0 flex-1 items-baseline gap-[8px]">
                  <span
                    style={{ fontSize: 'var(--et-font-row)' }}
                    class="truncate font-medium text-[var(--et-text)]"
                    title={item.title}
                  >
                    <HighlightText text={item.title} query={query} />
                  </span>
                  {pathHint && (
                    <span
                      class="max-w-[180px] shrink-0 truncate text-[11px] text-[var(--et-text-faint)]"
                      title={item.url}
                    >
                      <HighlightText text={pathHint} query={query} allowFuzzy={false} />
                    </span>
                  )}
                </div>
              </div>
              <span class="shrink-0 rounded-[5px] bg-[var(--et-accent-fill)] px-[7px] py-[1.5px] text-[10px] font-semibold text-[var(--et-accent)]">
                {t('actionRestoreTab')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
