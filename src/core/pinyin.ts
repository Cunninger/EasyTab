import pinyin from 'tiny-pinyin';

export type TextRange = [number, number];

export interface PinyinMatchResult {
  score: number;
  ranges: TextRange[];
}

interface ParsedUnit {
  charStart: number;
  charEnd: number;
  pinyin: string; // lowercased pinyin syllable or single ascii alnum char
  isHanzi: boolean;
}

const CJK_REGEX = /[\u3400-\u9fff]/;
const ASCII_QUERY_REGEX = /^[a-z0-9]+$/;
const CACHE_LIMIT = 500;
const unitCache = new Map<string, ParsedUnit[]>();

function getParsedUnits(text: string): ParsedUnit[] {
  const cached = unitCache.get(text);
  if (cached) return cached;

  if (!pinyin.isSupported()) {
    return [];
  }

  const tokens = pinyin.parse(text);
  const units: ParsedUnit[] = [];
  let cursor = 0;

  for (const tok of tokens) {
    const len = tok.source.length;
    const start = cursor;
    const end = cursor + len;
    cursor = end;

    if (tok.type === 2 && tok.target) {
      units.push({
        charStart: start,
        charEnd: end,
        pinyin: tok.target.toLowerCase(),
        isHanzi: true,
      });
    } else if (/^[a-z0-9]$/i.test(tok.source)) {
      units.push({
        charStart: start,
        charEnd: end,
        pinyin: tok.source.toLowerCase(),
        isHanzi: false,
      });
    }
  }

  if (unitCache.size >= CACHE_LIMIT) {
    const oldestKey = unitCache.keys().next().value;
    if (oldestKey !== undefined) {
      unitCache.delete(oldestKey);
    }
  }
  unitCache.set(text, units);
  return units;
}

/**
 * Recursive syllable matcher supporting full pinyin ("yunwei"),
 * mixed initial + full ("ywei", "yunw"), and consecutive initials ("yw").
 */
function matchUnitsFrom(
  units: readonly ParsedUnit[],
  unitIdx: number,
  query: string,
  qIdx: number,
): number {
  if (qIdx >= query.length) return unitIdx;
  if (unitIdx >= units.length) return -1;

  const u = units[unitIdx];
  if (!u || !u.pinyin) return -1;

  const rem = query.slice(qIdx);

  if (u.isHanzi) {
    // 1. Full syllable match (or syllable prefix if this finishes the query)
    if (u.pinyin.startsWith(rem)) {
      return unitIdx + 1;
    }
    if (rem.startsWith(u.pinyin)) {
      const fullHit = matchUnitsFrom(units, unitIdx + 1, query, qIdx + u.pinyin.length);
      if (fullHit !== -1) return fullHit;
    }
    // 2. Single-letter initial match (when query continues to next unit)
    if (u.pinyin[0] === query[qIdx]) {
      if (qIdx + 1 === query.length) return unitIdx + 1;
      const initHit = matchUnitsFrom(units, unitIdx + 1, query, qIdx + 1);
      if (initHit !== -1) return initHit;
    }
    return -1;
  }

  // ASCII character unit
  if (u.pinyin[0] === query[qIdx]) {
    return matchUnitsFrom(units, unitIdx + 1, query, qIdx + 1);
  }
  return -1;
}

export function matchPinyinToken(text: string, rawToken: string): PinyinMatchResult | null {
  const token = rawToken.toLowerCase();
  if (!token || !ASCII_QUERY_REGEX.test(token) || !CJK_REGEX.test(text)) {
    return null;
  }

  const units = getParsedUnits(text);
  if (units.length === 0) return null;

  // 1. Contiguous syllable / initial match starting at each unit
  for (let start = 0; start < units.length; start += 1) {
    const endUnit = matchUnitsFrom(units, start, token, 0);
    if (endUnit !== -1 && endUnit > start) {
      let hasHanziInSpan = false;
      for (let i = start; i < endUnit; i += 1) {
        if (units[i]?.isHanzi) {
          hasHanziInSpan = true;
          break;
        }
      }
      if (!hasHanziInSpan) continue;

      const first = units[start]!;
      const last = units[endUnit - 1]!;
      const baseScore = start === 0 ? 520 : Math.max(160, 400 - first.charStart * 6);
      const lengthBonus = token.length * 8;
      return {
        score: baseScore + lengthBonus,
        ranges: [[first.charStart, last.charEnd]],
      };
    }
  }

  return null;
}

export function mergeTextRanges(ranges: readonly TextRange[]): TextRange[] {
  if (ranges.length <= 1) return ranges.slice();
  const sorted = ranges
    .filter(([s, e]) => e > s)
    .slice()
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const merged: TextRange[] = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      if (end > last[1]) last[1] = end;
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}
