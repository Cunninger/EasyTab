export interface ParsedShortcut {
  alt: boolean;
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
  key: string; // normalized lowercase key
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.platform || navigator.userAgent || '';
  return /mac/i.test(platform);
}

export function formatAltShortcut(letter: string, isMac = isMacPlatform()): string {
  return isMac ? `⌥${letter}` : `Alt+${letter}`;
}

export function parseShortcutString(shortcut: string): ParsedShortcut {
  const parsed: ParsedShortcut = { alt: false, ctrl: false, meta: false, shift: false, key: '' };
  let remaining = shortcut.trim();
  if (!remaining) return parsed;

  // Handle macOS Chrome glyph notation (e.g. "⌥Q", "⌘⇧E", "⌃⌥Space")
  const glyphMap: Array<[string, keyof Omit<ParsedShortcut, 'key'>]> = [
    ['⌥', 'alt'],
    ['⌃', 'ctrl'],
    ['⌘', 'meta'],
    ['⇧', 'shift'],
  ];
  for (const [glyph, prop] of glyphMap) {
    if (remaining.includes(glyph)) {
      parsed[prop] = true;
      remaining = remaining.replaceAll(glyph, '+');
    }
  }

  const parts = remaining
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  for (const part of parts) {
    if (part === 'alt' || part === 'option') parsed.alt = true;
    else if (part === 'ctrl' || part === 'control' || part === 'macctrl') parsed.ctrl = true;
    else if (part === 'command' || part === 'meta' || part === 'cmd') parsed.meta = true;
    else if (part === 'shift') parsed.shift = true;
    else parsed.key = part;
  }

  return parsed;
}

export function extractActionLetter(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const codeMatch = /^Key([A-Z])$/.exec(e.code);
  if (codeMatch && codeMatch[1]) {
    return codeMatch[1].toLowerCase();
  }
  return e.key.toLowerCase();
}

export function extractDigit(e: Pick<KeyboardEvent, 'key' | 'code'>): number | null {
  const codeMatch = /^Digit([1-9])$/.exec(e.code);
  if (codeMatch && codeMatch[1]) {
    return Number(codeMatch[1]);
  }
  if (/^[1-9]$/.test(e.key)) {
    return Number(e.key);
  }
  return null;
}
