import { describe, expect, it } from 'vitest';
import {
  extractActionLetter,
  extractDigit,
  formatAltShortcut,
  parseShortcutString,
} from '../shortcut';

describe('shortcut', () => {
  it('parses standard plus-separated shortcuts', () => {
    expect(parseShortcutString('Alt+Q')).toEqual({
      alt: true,
      ctrl: false,
      meta: false,
      shift: false,
      key: 'q',
    });
    expect(parseShortcutString('MacCtrl+Shift+K')).toEqual({
      alt: false,
      ctrl: true,
      meta: false,
      shift: true,
      key: 'k',
    });
    expect(parseShortcutString('Option+Space')).toEqual({
      alt: true,
      ctrl: false,
      meta: false,
      shift: false,
      key: 'space',
    });
  });

  it('parses Chrome macOS glyph notation without plus signs', () => {
    expect(parseShortcutString('⌥Q')).toEqual({
      alt: true,
      ctrl: false,
      meta: false,
      shift: false,
      key: 'q',
    });
    expect(parseShortcutString('⌘⇧E')).toEqual({
      alt: false,
      ctrl: false,
      meta: true,
      shift: true,
      key: 'e',
    });
    expect(parseShortcutString('⌃⌥Space')).toEqual({
      alt: true,
      ctrl: true,
      meta: false,
      shift: false,
      key: 'space',
    });
  });

  it('extracts physical action letters even when macOS Option yields symbols', () => {
    expect(extractActionLetter({ key: '∑', code: 'KeyW' })).toBe('w');
    expect(extractActionLetter({ key: '©', code: 'KeyG' })).toBe('g');
    expect(extractActionLetter({ key: 'µ', code: 'KeyM' })).toBe('m');
    expect(extractActionLetter({ key: 'p', code: '' })).toBe('p');
  });

  it('extracts digits even when macOS Option yields symbols', () => {
    expect(extractDigit({ key: '¡', code: 'Digit1' })).toBe(1);
    expect(extractDigit({ key: '™', code: 'Digit2' })).toBe(2);
    expect(extractDigit({ key: '9', code: '' })).toBe(9);
    expect(extractDigit({ key: 'a', code: 'KeyA' })).toBeNull();
  });

  it('formats Alt/Option shortcut hint per platform', () => {
    expect(formatAltShortcut('G', true)).toBe('⌥G');
    expect(formatAltShortcut('W', false)).toBe('Alt+W');
  });
});
