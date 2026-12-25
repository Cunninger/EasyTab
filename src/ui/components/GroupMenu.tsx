import { useEffect, useRef, useState } from 'preact/hooks';
import { CHROME_GROUP_COLORS, pickStableGroupColor } from '../../core/domain';
import { t } from '../../core/i18n';
import type { ChromeGroupColor, TabGroupInfo, TabItem } from '../../core/types';

interface GroupMenuProps {
  tab: TabItem;
  groups: readonly TabGroupInfo[];
  onMoveToGroup: (groupId: number | null) => void;
  onCreateGroup: (title: string, color: ChromeGroupColor) => void;
  onClose: () => void;
}

export function GroupMenu({ tab, groups, onMoveToGroup, onCreateGroup, onClose }: GroupMenuProps) {
  const [newTitle, setNewTitle] = useState('');
  const [selectedColor, setSelectedColor] = useState<ChromeGroupColor>(() =>
    pickStableGroupColor(tab.title || tab.url),
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const windowGroups = groups.filter((g) => g.windowId === tab.windowId);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onCreateGroup(trimmed, selectedColor);
  };

  return (
    <div
      class="absolute inset-0 z-20 flex items-center justify-center rounded-[14px] bg-[var(--et-backdrop)] p-[16px]"
      onClick={onClose}
    >
      <div
        class="w-full max-w-[340px] rounded-[12px] border border-[var(--et-panel-border)] bg-[var(--et-menu-bg)] p-[12px] shadow-[0_18px_48px_rgba(0,0,0,0.32)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <div class="mb-[8px] flex items-center justify-between">
          <div class="min-w-0">
            <div class="text-[12px] font-semibold text-[var(--et-text)]">{t('groupMenuTitle')}</div>
            <div class="truncate text-[11px] text-[var(--et-text-faint)]">{tab.title}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            class="rounded-[5px] px-[6px] py-[2px] text-[11px] text-[var(--et-text-muted)] hover:bg-[var(--et-surface-hover)] hover:text-[var(--et-text)]"
          >
            {t('groupMenuBack')}
          </button>
        </div>

        {/* Create new native group */}
        <form onSubmit={handleSubmit} class="mb-[10px] space-y-[7px]">
          <div class="flex items-center gap-[6px]">
            <input
              ref={inputRef}
              type="text"
              value={newTitle}
              onInput={(e) => setNewTitle((e.target as HTMLInputElement).value)}
              placeholder={t('groupMenuNewPlaceholder')}
              class="h-[30px] min-w-0 flex-1 rounded-[7px] border border-[var(--et-divider)] bg-[var(--et-input-bg)] px-[9px] text-[12px] text-[var(--et-text)] outline-none focus:border-[var(--et-accent)]"
            />
            <button
              type="submit"
              disabled={!newTitle.trim()}
              class="h-[30px] shrink-0 rounded-[7px] bg-[var(--et-accent)] px-[10px] text-[12px] font-medium text-white disabled:opacity-40"
            >
              {t('groupMenuCreate')}
            </button>
          </div>
          <div class="flex items-center gap-[6px] px-[2px]">
            {CHROME_GROUP_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setSelectedColor(color)}
                aria-label={color}
                data-color={color}
                class={`et-grp-dot h-[14px] w-[14px] rounded-full transition-transform ${
                  selectedColor === color
                    ? 'scale-125 ring-2 ring-[var(--et-accent)] ring-offset-1 ring-offset-transparent'
                    : 'opacity-75 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </form>

        <div class="my-[8px] h-[1px] bg-[var(--et-divider)]" />

        {/* Existing groups in this window */}
        <div class="et-scroll max-h-[180px] space-y-[2px] overflow-y-auto">
          {tab.groupId !== -1 && (
            <button
              type="button"
              onClick={() => onMoveToGroup(null)}
              class="flex h-[30px] w-full items-center gap-[8px] rounded-[7px] px-[8px] text-left text-[12px] text-[var(--et-danger)] hover:bg-[var(--et-danger-bg)]"
            >
              <span>{t('groupMenuRemove')}</span>
            </button>
          )}

          {windowGroups.length === 0 ? (
            <div class="py-[10px] text-center text-[11px] text-[var(--et-text-faint)]">
              {t('groupMenuNoExisting')}
            </div>
          ) : (
            windowGroups.map((group) => {
              const isCurrent = tab.groupId === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => onMoveToGroup(group.id)}
                  class={`flex h-[30px] w-full items-center justify-between gap-[8px] rounded-[7px] px-[8px] text-left text-[12px] hover:bg-[var(--et-surface-hover)] ${
                    isCurrent ? 'bg-[var(--et-accent-fill)] font-semibold' : ''
                  }`}
                >
                  <span class="flex min-w-0 items-center gap-[7px]">
                    <span
                      data-color={group.color}
                      class="et-grp-dot h-[8px] w-[8px] shrink-0 rounded-full"
                    />
                    <span class="truncate text-[var(--et-text)]">
                      {group.title || t('groupUntitled')}
                    </span>
                  </span>
                  {isCurrent && (
                    <span class="text-[11px] text-[var(--et-accent)]">✓</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
