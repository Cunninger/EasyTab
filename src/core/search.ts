import type { TabGroupInfo, TabItem } from './types';

function fuzzySubsequenceScore(text: string, query: string): number {
  let ti = 0;
  let qi = 0;
  let streak = 0;
  let score = 0;
  let lastMatch = -2;

  while (ti < text.length && qi < query.length) {
    if (text[ti] === query[qi]) {
      streak = ti === lastMatch + 1 ? streak + 1 : 1;
      score += 1 + streak * 2;
      const prevChar = ti > 0 ? text[ti - 1] : '';
      if (ti === 0 || (prevChar && /[\s\-_./:?&]/.test(prevChar))) {
        score += 4;
      }
      lastMatch = ti;
      qi += 1;
    }
    ti += 1;
  }

  return qi === query.length ? score : -1;
}

function scoreField(field: string, query: string, weight: number): number {
  if (!field) return -1;
  const lower = field.toLowerCase();
  if (lower === query) return (1000 + query.length * 4) * weight;
  if (lower.startsWith(query)) return (600 + query.length * 2) * weight;
  const idx = lower.indexOf(query);
  if (idx !== -1) return Math.max(100, 400 - idx) * weight;
  const fuzzy = fuzzySubsequenceScore(lower, query);
  return fuzzy > 0 ? fuzzy * weight : -1;
}

export function filterAndRankTabs(
  tabs: readonly TabItem[],
  groupsById: ReadonlyMap<number, TabGroupInfo>,
  rawQuery: string,
): TabItem[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return tabs.slice();

  const scored: Array<{ tab: TabItem; score: number; originalIndex: number }> = [];

  for (let i = 0; i < tabs.length; i += 1) {
    const tab = tabs[i];
    if (!tab) continue;
    const groupTitle = tab.groupId !== -1 ? (groupsById.get(tab.groupId)?.title ?? '') : '';

    const titleScore = scoreField(tab.title, query, 3);
    const groupScore = scoreField(groupTitle, query, 2.5);
    const urlScore = scoreField(tab.url, query, 1.5);

    const best = Math.max(titleScore, groupScore, urlScore);
    if (best > 0) {
      scored.push({ tab, score: best, originalIndex: i });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  return scored.map((entry) => entry.tab);
}
