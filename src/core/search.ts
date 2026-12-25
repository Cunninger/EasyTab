import { matchPinyinToken, mergeTextRanges, type TextRange } from './pinyin';
import type { TabGroupInfo, TabItem } from './types';

export type { TextRange };

export interface SearchableClosedTab {
  sessionId: string;
  title: string;
  url: string;
  favIconUrl?: string;
  closedAt?: number;
}

export function tokenizeQuery(rawQuery: string): string[] {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).filter(Boolean);
}

const WORD_BOUNDARY_PREV_REGEX = /[\s\-_./:?&|·()[\]]/;

function isWordOrCamelBoundary(field: string, index: number): boolean {
  if (index === 0) return true;
  const prev = field[index - 1] ?? '';
  if (WORD_BOUNDARY_PREV_REGEX.test(prev)) return true;
  const curr = field[index] ?? '';
  return /^[A-Z]$/.test(curr) && /^[a-z0-9]$/.test(prev);
}

function matchAcronymInitials(
  field: string,
  lowerText: string,
  token: string,
): { score: number; ranges: TextRange[] } | null {
  if (token.length < 2) return null;

  const initials: number[] = [];
  for (let i = 0; i < field.length; i += 1) {
    const ch = lowerText[i] ?? '';
    if (/^[a-z0-9]$/.test(ch) && isWordOrCamelBoundary(field, i)) {
      initials.push(i);
    }
  }

  if (initials.length < token.length) return null;

  for (let start = 0; start <= initials.length - token.length; start += 1) {
    let ok = true;
    const ranges: TextRange[] = [];
    for (let k = 0; k < token.length; k += 1) {
      const charIdx = initials[start + k]!;
      if (lowerText[charIdx] !== token[k]) {
        ok = false;
        break;
      }
      ranges.push([charIdx, charIdx + 1]);
    }
    if (ok) {
      const baseScore = start === 0 ? 280 : Math.max(150, 240 - start * 15);
      return {
        score: baseScore + token.length * 14,
        ranges: mergeTextRanges(ranges),
      };
    }
  }

  return null;
}

function fuzzySubsequenceMatch(
  field: string,
  lowerText: string,
  token: string,
): { score: number; ranges: TextRange[] } | null {
  if (token.length < 3) return null;

  for (let start = 0; start < lowerText.length; start += 1) {
    if (lowerText[start] !== token[0] || !isWordOrCamelBoundary(field, start)) {
      continue;
    }

    let ti = start;
    let qi = 0;
    let streak = 0;
    let score = 0;
    let lastMatch = -2;
    const ranges: TextRange[] = [];

    while (ti < lowerText.length && qi < token.length) {
      if (lowerText[ti] === token[qi]) {
        streak = ti === lastMatch + 1 ? streak + 1 : 1;
        score += 2 + streak * 3;
        if (isWordOrCamelBoundary(field, ti)) {
          score += 5;
        }
        ranges.push([ti, ti + 1]);
        lastMatch = ti;
        qi += 1;
      }
      ti += 1;
    }

    if (qi === token.length) {
      const span = lastMatch - start + 1;
      const maxSpan = Math.ceil(token.length * 2.5);
      if (span <= maxSpan && score > 0) {
        return { score, ranges: mergeTextRanges(ranges) };
      }
    }
  }

  return null;
}

export function matchFieldToken(
  field: string,
  token: string,
  allowFuzzy = true,
): { score: number; ranges: TextRange[] } | null {
  if (!field || !token) return null;
  const lower = field.toLowerCase();

  if (lower === token) {
    return {
      score: 1000 + token.length * 4,
      ranges: [[0, field.length]],
    };
  }

  if (lower.startsWith(token)) {
    return {
      score: 650 + token.length * 2,
      ranges: [[0, token.length]],
    };
  }

  const idx = lower.indexOf(token);
  if (idx !== -1) {
    const boundaryBonus = isWordOrCamelBoundary(field, idx) ? 60 : 0;
    return {
      score: Math.max(120, 420 - idx * 2) + boundaryBonus,
      ranges: [[idx, idx + token.length]],
    };
  }

  if (!allowFuzzy) {
    return null;
  }

  // Pinyin full / initial match on Chinese titles & group names
  const pinyinHit = matchPinyinToken(field, token);
  if (pinyinHit) {
    return pinyinHit;
  }

  // Word / CamelCase acronym initials (e.g. "etd" -> "EasyTab Docs")
  const acronymHit = matchAcronymInitials(field, lower, token);
  if (acronymHit) {
    return acronymHit;
  }

  return fuzzySubsequenceMatch(field, lower, token);
}

function scoreSingleToken(
  title: string,
  groupTitle: string,
  url: string,
  token: string,
): number {
  const titleHit = matchFieldToken(title, token, true);
  const groupHit = groupTitle ? matchFieldToken(groupTitle, token, true) : null;
  const urlHit = matchFieldToken(url, token, false);

  const titleScore = titleHit ? titleHit.score * 3 : -1;
  const groupScore = groupHit ? groupHit.score * 2.5 : -1;
  const urlScore = urlHit ? urlHit.score * 1.5 : -1;

  return Math.max(titleScore, groupScore, urlScore);
}

export function computeTextHighlightRanges(
  text: string,
  rawQuery: string,
  allowFuzzy = true,
): TextRange[] {
  if (!text) return [];
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) return [];

  const allRanges: TextRange[] = [];
  for (const token of tokens) {
    const hit = matchFieldToken(text, token, allowFuzzy);
    if (hit) {
      allRanges.push(...hit.ranges);
    }
  }
  return mergeTextRanges(allRanges);
}

export function filterAndRankTabs(
  tabs: readonly TabItem[],
  groupsById: ReadonlyMap<number, TabGroupInfo>,
  rawQuery: string,
): TabItem[] {
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) return tabs.slice();

  const scored: Array<{ tab: TabItem; score: number; originalIndex: number }> = [];

  for (let i = 0; i < tabs.length; i += 1) {
    const tab = tabs[i];
    if (!tab) continue;
    const groupTitle = tab.groupId !== -1 ? (groupsById.get(tab.groupId)?.title ?? '') : '';

    let totalScore = 0;
    let allMatched = true;

    for (const token of tokens) {
      const tokenScore = scoreSingleToken(tab.title, groupTitle, tab.url, token);
      if (tokenScore <= 0) {
        allMatched = false;
        break;
      }
      totalScore += tokenScore;
    }

    if (allMatched && totalScore > 0) {
      const multiTokenBonus = tokens.length > 1 ? tokens.length * 60 : 0;
      scored.push({ tab, score: totalScore + multiTokenBonus, originalIndex: i });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  return scored.map((entry) => entry.tab);
}

export function filterRecentlyClosed<T extends SearchableClosedTab>(
  items: readonly T[],
  rawQuery: string,
  limit = 6,
): T[] {
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0 || items.length === 0) return [];

  const scored: Array<{ item: T; score: number; idx: number }> = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item) continue;

    let totalScore = 0;
    let allMatched = true;
    for (const token of tokens) {
      const s = scoreSingleToken(item.title, '', item.url, token);
      if (s <= 0) {
        allMatched = false;
        break;
      }
      totalScore += s;
    }
    if (allMatched && totalScore > 0) {
      scored.push({ item, score: totalScore, idx: i });
    }
  }

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));
  return scored.slice(0, limit).map((e) => e.item);
}
