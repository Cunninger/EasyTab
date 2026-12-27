import { useState } from 'preact/hooks';
import { formatCompactUrlPath } from '../../core/domain';
import { t } from '../../core/i18n';
import type { EasyTabSettings, TabGroupInfo, TabItem } from '../../core/types';
import { HighlightText } from './HighlightText';

interface TabRowProps {
  tab: TabItem;
  groupInfo?: TabGroupInfo;
  selected: boolean;
  quickNumber?: number;
  highlightQuery?: string;
  isDuplicate?: boolean;
  showWindowBadge: boolean;
  showGroupBadge: boolean;
  showQuickNumbers: boolean;
  multiWindow: boolean;
  hideGroupPill?: boolean;
  showGroupAction?: boolean;
  settings: EasyTabSettings;
  onSelect: () => void;
  onActivate: () => void;
  onClose: () => void;
  onToggleMute: () => void;
  onTogglePin: () => void;
  onOpenGroupMenu: () => void;
  onHoverEnter?: (el: HTMLDivElement) => void;
  onHoverMove?: () => void;
  onHoverLeave?: () => void;
  rowRef?: (el: HTMLDivElement | null) => void;
}

function DefaultGlobeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      class="shrink-0 opacity-60"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.25" />
      <ellipse cx="8" cy="8" rx="2.75" ry="6.25" stroke="currentColor" stroke-width="1.1" />
      <path d="M2 8h12" stroke="currentColor" stroke-width="1.1" />
    </svg>
  );
}

export function TabRow({
  tab,
  groupInfo,
  selected,
  quickNumber,
  highlightQuery,
  isDuplicate = false,
  showWindowBadge,
  showGroupBadge,
  showQuickNumbers,
  multiWindow,
  hideGroupPill,
  showGroupAction = false,
  settings,
  onSelect,
  onActivate,
  onClose,
  onToggleMute,
  onTogglePin,
  onOpenGroupMenu,
  onHoverEnter,
  onHoverMove,
  onHoverLeave,
  rowRef,
}: TabRowProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const hasValidFavicon =
    !imgFailed &&
    Boolean(tab.favIconUrl) &&
    (tab.favIconUrl!.startsWith('http://') ||
      tab.favIconUrl!.startsWith('https://') ||
      tab.favIconUrl!.startsWith('data:image/'));

  const stopAndRun = (e: MouseEvent, fn: () => void) => {
    e.stopPropagation();
    e.preventDefault();
    fn();
  };

  return (
    <div
      ref={rowRef}
      role="option"
      aria-selected={selected}
      data-selected={selected ? 'true' : 'false'}
      onMouseMove={() => {
        if (onHoverMove) {
          onHoverMove();
        } else if (!selected) {
          onSelect();
        }
      }}
      onMouseEnter={(e) => onHoverEnter?.(e.currentTarget)}
      onMouseLeave={() => onHoverLeave?.()}
      onClick={onActivate}
      style={{
        height: 'var(--et-row-height)',
        paddingLeft: 'var(--et-row-px)',
        paddingRight: 'var(--et-row-px)',
        borderRadius: '8px',
        border: selected
          ? '1.5px solid var(--et-accent-ring)'
          : '1.5px solid transparent',
        backgroundColor: selected ? 'var(--et-accent-fill)' : 'transparent',
        boxShadow: selected ? '0 0 0 1px var(--et-accent-fill)' : 'none',
      }}
      class="group relative flex w-full shrink-0 cursor-pointer items-center justify-between gap-[8px] transition-[background-color,border-color] duration-75"
    >
      {/* Left: favicon + title */}
      <div class="flex min-w-0 flex-1 items-center gap-[9px]">
        <div
          style={{ width: 'var(--et-icon-size)', height: 'var(--et-icon-size)' }}
          class="flex shrink-0 items-center justify-center overflow-hidden rounded-[4px]"
        >
          {hasValidFavicon ? (
            <img
              src={tab.favIconUrl}
              alt=""
              width={18}
              height={18}
              class="h-full w-full object-contain"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <DefaultGlobeIcon />
          )}
        </div>

        <div class="flex min-w-0 flex-1 items-baseline gap-[8px]">
          <span
            style={{
              fontSize: 'var(--et-font-row)',
              color: 'var(--et-text)',
            }}
            class={`truncate font-medium ${tab.discarded ? 'opacity-65' : ''}`}
            title={tab.title}
          >
            <HighlightText text={tab.title} query={highlightQuery} />
          </span>
          {settings.showUrlSubtitle && (() => {
            const pathHint = formatCompactUrlPath(tab.url);
            return pathHint ? (
              <span
                class="shrink-0 max-w-[190px] truncate text-[11px] font-normal text-[var(--et-text-faint)]"
                title={tab.url}
              >
                <HighlightText text={pathHint} query={highlightQuery} allowFuzzy={false} />
              </span>
            ) : null;
          })()}
          {isDuplicate && (
            <span class="shrink-0 rounded-[4px] bg-[var(--et-badge-bg)] px-[5px] py-[0.5px] text-[10px] font-medium text-[var(--et-text-faint)]">
              {t('badgeDuplicate')}
            </span>
          )}
        </div>
      </div>

      {/* Right: hover quick actions + compact AltTab-style badges */}
      <div class="flex shrink-0 items-center gap-[6px]">
        {/* Quick actions shown on hover or keyboard selection */}
        <div
          class={`items-center gap-[2px] ${
            selected ? 'flex' : 'hidden group-hover:flex'
          }`}
        >
          {showGroupAction && (
            <button
              type="button"
              onClick={(e) => stopAndRun(e, onOpenGroupMenu)}
              title={t('actionManageGroup')}
              aria-label={t('actionManageGroup')}
              class="flex h-[22px] w-[22px] items-center justify-center rounded-[5px] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <rect x="2" y="3" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="9" y="3" width="5" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
                <rect x="2" y="9" width="12" height="4" rx="1" stroke="currentColor" stroke-width="1.4" />
              </svg>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => stopAndRun(e, onTogglePin)}
            title={tab.pinned ? t('actionUnpinTab') : t('actionPinTab')}
            aria-label={tab.pinned ? t('actionUnpinTab') : t('actionPinTab')}
            class={`flex h-[22px] w-[22px] items-center justify-center rounded-[5px] hover:bg-[var(--et-surface-hover)] ${
              tab.pinned ? 'text-[var(--et-accent)]' : 'text-[var(--et-text-muted)] hover:text-[var(--et-text)]'
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
              <path
                d="M9.5 2.5L13.5 6.5L11.5 8.5L10.5 7.5L7.5 10.5L6.5 13L5.5 12L3 14L5 11.5L4 10.5L6.5 9.5L9.5 6.5L8.5 5.5L9.5 2.5Z"
                stroke="currentColor"
                stroke-width="1.25"
                stroke-linejoin="round"
                fill={tab.pinned ? 'currentColor' : 'none'}
              />
            </svg>
          </button>

          {(tab.audible || tab.muted) && (
            <button
              type="button"
              onClick={(e) => stopAndRun(e, onToggleMute)}
              title={tab.muted ? t('actionUnmuteTab') : t('actionMuteTab')}
              aria-label={tab.muted ? t('actionUnmuteTab') : t('actionMuteTab')}
              class="flex h-[22px] w-[22px] items-center justify-center rounded-[5px] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
            >
              {tab.muted ? (
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <path d="M2.5 6H5.5L9 3V13L5.5 10H2.5V6Z" stroke="currentColor" stroke-width="1.3" />
                  <path d="M11.5 6L14.5 10M14.5 6L11.5 10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <path d="M2.5 6H5.5L9 3V13L5.5 10H2.5V6Z" stroke="currentColor" stroke-width="1.3" />
                  <path d="M11.5 5.5C12.5 6.6 12.5 9.4 11.5 10.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
                </svg>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => stopAndRun(e, onClose)}
            title={t('actionCloseTab')}
            aria-label={t('actionCloseTab')}
            class="flex h-[22px] w-[22px] items-center justify-center rounded-[5px] text-[var(--et-text-muted)] hover:bg-[var(--et-danger-bg)] hover:text-[var(--et-danger)]"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
              <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        {/* Status mini-icons when not hovered/selected */}
        <div class={`items-center gap-[4px] ${selected ? 'hidden' : 'flex group-hover:hidden'}`}>
          {tab.pinned && (
            <span
              title={t('badgePinned')}
              class="inline-flex h-[15px] w-[15px] items-center justify-center rounded-full border border-[var(--et-badge-border)] text-[9px] text-[var(--et-text-muted)]"
            >
              P
            </span>
          )}
          {tab.muted && (
            <span
              title={t('badgeMuted')}
              class="inline-flex h-[15px] w-[15px] items-center justify-center text-[var(--et-text-faint)]"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                <path d="M2.5 6H5.5L9 3V13L5.5 10H2.5V6Z" stroke="currentColor" stroke-width="1.3" />
                <path d="M11.5 6L14.5 10M14.5 6L11.5 10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
              </svg>
            </span>
          )}
          {!tab.muted && tab.audible && (
            <span
              title={t('badgeAudible')}
              class="inline-flex h-[15px] w-[15px] items-center justify-center text-[var(--et-accent)]"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                <path d="M2.5 6H5.5L9 3V13L5.5 10H2.5V6Z" stroke="currentColor" stroke-width="1.3" />
                <path d="M11.5 5.5C12.5 6.6 12.5 9.4 11.5 10.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
              </svg>
            </span>
          )}
          {tab.discarded && (
            <span
              title={t('badgeDiscarded')}
              class="inline-block h-[6px] w-[6px] rounded-full bg-[var(--et-text-faint)] opacity-70"
            />
          )}
        </div>

        {/* Native group dot/pill */}
        {showGroupBadge && !hideGroupPill && groupInfo && (
          <span
            class="inline-flex max-w-[92px] items-center gap-[4px] rounded-full bg-[var(--et-badge-bg)] px-[6px] py-[1px] text-[10px] font-medium text-[var(--et-badge-text)]"
            title={groupInfo.title || t('groupUntitled')}
          >
            <span
              data-color={groupInfo.color}
              class="et-grp-dot h-[6px] w-[6px] shrink-0 rounded-full"
            />
            {groupInfo.title ? <span class="truncate">{groupInfo.title}</span> : null}
          </span>
        )}

        {/* Circled window index badge (inspired by macOS AltTab screenshot) */}
        {showWindowBadge && multiWindow && (
          <span
            title={t('groupWindowTitle', String(tab.windowIndex))}
            class="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-[var(--et-badge-border)] text-[10px] font-semibold tabular-nums text-[var(--et-badge-text)]"
          >
            {tab.windowIndex}
          </span>
        )}

        {/* Quick-jump number keycap (1-9) */}
        {showQuickNumbers && quickNumber !== undefined && quickNumber >= 1 && quickNumber <= 9 && (
          <span
            class="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-[4px] bg-[var(--et-badge-bg)] px-[4px] text-[10px] font-semibold tabular-nums text-[var(--et-text-muted)]"
            aria-hidden="true"
          >
            {quickNumber}
          </span>
        )}
      </div>
    </div>
  );
}
