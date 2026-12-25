import { t } from '../../core/i18n';
import { formatAltShortcut } from '../../core/shortcut';

interface SwitcherFooterProps {
  isHoldReleaseActive: boolean;
  nativeGroupEnabled: boolean;
  closableDuplicateCount: number;
  toast: string | null;
  undoCount: number;
  onUndoClose: () => void;
}

export function SwitcherFooter({
  isHoldReleaseActive,
  nativeGroupEnabled,
  closableDuplicateCount,
  toast,
  undoCount,
  onUndoClose,
}: SwitcherFooterProps) {
  return (
    <>
      <div class="et-ghost-fade shrink-0 flex items-center justify-between gap-[8px] border-t border-[var(--et-divider)] px-[13px] py-[7px] text-[10px] text-[var(--et-text-faint)]">
        <div class="flex items-center gap-[12px]">
          <span class="inline-flex items-center gap-[4px]">
            <kbd class="et-kbd">↑↓</kbd>
            {t('footerNavigate')}
          </span>
          <span class="inline-flex items-center gap-[4px]">
            <kbd class="et-kbd">{isHoldReleaseActive ? 'Release' : '↵'}</kbd>
            {isHoldReleaseActive ? t('footerRelease') : t('footerSwitch')}
          </span>
          {closableDuplicateCount > 0 && (
            <span class="inline-flex items-center gap-[4px]">
              <kbd class="et-kbd">{formatAltShortcut('D')}</kbd>
              {t('footerDedup')}
            </span>
          )}
          {nativeGroupEnabled && (
            <span class="inline-flex items-center gap-[4px]">
              <kbd class="et-kbd">{formatAltShortcut('G')}</kbd>
              {t('footerGroup')}
            </span>
          )}
          <span class="inline-flex items-center gap-[4px]">
            <kbd class="et-kbd">{formatAltShortcut('W')}</kbd>
            {t('footerClose')}
          </span>
        </div>
        <span class="inline-flex items-center gap-[4px]">
          <kbd class="et-kbd">Esc</kbd>
          {t('footerCancel')}
        </span>
      </div>

      {toast && (
        <div
          class={`${
            undoCount > 0 ? 'pointer-events-auto' : 'pointer-events-none'
          } absolute bottom-[38px] left-1/2 -translate-x-1/2 flex items-center gap-[8px] rounded-full bg-[rgba(20,22,28,0.92)] px-[13px] py-[5px] text-[11px] font-medium text-white shadow-lg`}
        >
          <span>{toast}</span>
          {undoCount > 0 && (
            <button
              type="button"
              onClick={onUndoClose}
              class="cursor-pointer rounded-full border-0 bg-[var(--et-accent)] px-[8px] py-[1.5px] text-[10.5px] font-semibold text-white hover:opacity-90"
            >
              {t('actionUndoClose')}
            </button>
          )}
        </div>
      )}
    </>
  );
}
