import { useEffect } from 'preact/hooks';
import {
  extractActionLetter,
  extractDigit,
  parseShortcutString,
  type ParsedShortcut,
} from '../../core/shortcut';
import type { HostMode, TriggerMode } from '../../core/types';

export { parseShortcutString };

function isPrimaryModifierKey(e: KeyboardEvent, parsed: ParsedShortcut): boolean {
  if (parsed.alt && e.key === 'Alt') return true;
  if (parsed.ctrl && e.key === 'Control') return true;
  if (parsed.meta && (e.key === 'Meta' || e.key === 'OS')) return true;
  return false;
}

function matchesTriggerKey(e: KeyboardEvent, parsed: ParsedShortcut): boolean {
  if (!parsed.key) return false;
  const key = e.key.toLowerCase();
  const code = e.code.toLowerCase();
  const keyMatches = key === parsed.key || code === `key${parsed.key}` || code === parsed.key;
  if (!keyMatches) return false;
  return (
    e.altKey === parsed.alt &&
    e.ctrlKey === parsed.ctrl &&
    e.metaKey === parsed.meta
  );
}

interface UseKeyboardNavOptions {
  enabled: boolean;
  paused: boolean; // e.g. when inline group menu is open
  hostMode: HostMode;
  triggerMode: TriggerMode;
  shortcut: string;
  itemCount: number;
  searchFocused: boolean;
  canUndoClose?: boolean;
  canCloseDuplicates?: boolean;
  onMove: (delta: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onQuickJump: (numberOneBased: number) => void;
  onCloseSelected: () => void;
  onUndoClose?: () => void;
  onCloseDuplicates?: () => void;
  onToggleLivePeek?: () => void;
  onToggleMuteSelected: () => void;
  onTogglePinSelected: () => void;
  onOpenGroupMenu: () => void;
  onCycleView: (delta: number) => void;
  onAutoGroupDomains: () => void;
}

export function useKeyboardNav({
  enabled,
  paused,
  hostMode,
  triggerMode,
  shortcut,
  itemCount,
  searchFocused,
  canUndoClose = false,
  canCloseDuplicates = false,
  onMove,
  onConfirm,
  onCancel,
  onQuickJump,
  onCloseSelected,
  onUndoClose,
  onCloseDuplicates,
  onToggleLivePeek,
  onToggleMuteSelected,
  onTogglePinSelected,
  onOpenGroupMenu,
  onCycleView,
  onAutoGroupDomains,
}: UseKeyboardNavOptions): void {
  const effectiveHoldRelease = hostMode === 'overlay' && triggerMode === 'hold-release';

  useEffect(() => {
    if (!enabled) return;
    const parsed = parseShortcutString(shortcut || 'Alt+Q');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (paused) return;

      // In overlay mode, stop propagation so host page shortcuts never trigger
      if (hostMode === 'overlay') {
        e.stopPropagation();
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }

      // Cmd+Z / Ctrl+Z undoes recently closed tab(s) when an undo action is active
      if (
        canUndoClose &&
        onUndoClose &&
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.code === 'KeyZ'
      ) {
        e.preventDefault();
        onUndoClose();
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (itemCount > 0) onMove(1);
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (itemCount > 0) onMove(-1);
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        if (itemCount > 0) onMove(e.shiftKey ? -1 : 1);
        return;
      }

      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        onConfirm();
        return;
      }

      // Repeated trigger shortcut steps through list
      if (matchesTriggerKey(e, parsed)) {
        e.preventDefault();
        if (itemCount > 0) onMove(e.shiftKey ? -1 : 1);
        return;
      }

      // Quick jump 1-9: Alt/Option+1..9 always works (using e.code for macOS Option symbols);
      // bare 1..9 works when search input isn't focused
      const digit = extractDigit(e);
      if (digit !== null) {
        if (e.altKey || (!searchFocused && !e.metaKey && !e.ctrlKey)) {
          e.preventDefault();
          onQuickJump(digit);
          return;
        }
      }

      // Switch grouping view via Left/Right when not editing search input
      if (!searchFocused && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        onCycleView(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }

      // Action shortcuts (Alt/Option-prefixed using physical key code for macOS)
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = extractActionLetter(e);
        if (k === 'w') {
          e.preventDefault();
          onCloseSelected();
          return;
        }
        if (k === 'm') {
          e.preventDefault();
          onToggleMuteSelected();
          return;
        }
        if (k === 'p') {
          e.preventDefault();
          onTogglePinSelected();
          return;
        }
        if (k === 'g') {
          e.preventDefault();
          if (e.shiftKey) onAutoGroupDomains();
          else onOpenGroupMenu();
          return;
        }
        if (k === 'd') {
          e.preventDefault();
          if (canCloseDuplicates && onCloseDuplicates) {
            onCloseDuplicates();
          } else {
            onAutoGroupDomains();
          }
          return;
        }
        if (k === 'v' && onToggleLivePeek) {
          e.preventDefault();
          onToggleLivePeek();
          return;
        }
      }

      if (!searchFocused && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        onCloseSelected();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!effectiveHoldRelease || paused) return;
      if (hostMode === 'overlay') {
        e.stopPropagation();
      }
      if (isPrimaryModifierKey(e, parsed)) {
        e.preventDefault();
        if (itemCount > 0) onConfirm();
        else onCancel();
      }
    };

    const target: EventTarget = hostMode === 'overlay' ? window : document;
    target.addEventListener('keydown', handleKeyDown as EventListener, true);
    target.addEventListener('keyup', handleKeyUp as EventListener, true);

    return () => {
      target.removeEventListener('keydown', handleKeyDown as EventListener, true);
      target.removeEventListener('keyup', handleKeyUp as EventListener, true);
    };
  }, [
    enabled,
    paused,
    hostMode,
    effectiveHoldRelease,
    shortcut,
    itemCount,
    searchFocused,
    canUndoClose,
    canCloseDuplicates,
    onMove,
    onConfirm,
    onCancel,
    onQuickJump,
    onCloseSelected,
    onUndoClose,
    onCloseDuplicates,
    onToggleLivePeek,
    onToggleMuteSelected,
    onTogglePinSelected,
    onOpenGroupMenu,
    onCycleView,
    onAutoGroupDomains,
  ]);
}
