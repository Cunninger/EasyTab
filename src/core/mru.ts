export interface MruTabCandidate {
  id: number;
  active?: boolean;
  lastAccessed?: number;
}

export const MAX_MRU_ENTRIES = 500;

export function recordTabActivation(mru: readonly number[], tabId: number): number[] {
  const next = [tabId, ...mru.filter((id) => id !== tabId)];
  return next.length > MAX_MRU_ENTRIES ? next.slice(0, MAX_MRU_ENTRIES) : next;
}

export function removeTabFromMru(mru: readonly number[], tabId: number): number[] {
  return mru.filter((id) => id !== tabId);
}

export function reconcileMru(
  storedMru: readonly number[],
  tabs: readonly MruTabCandidate[],
  activeTabId: number | null,
): number[] {
  const validIds = new Set(tabs.map((t) => t.id));
  const result: number[] = [];
  const seen = new Set<number>();

  if (activeTabId !== null && validIds.has(activeTabId)) {
    result.push(activeTabId);
    seen.add(activeTabId);
  }

  for (const id of storedMru) {
    if (validIds.has(id) && !seen.has(id)) {
      result.push(id);
      seen.add(id);
    }
  }

  const missing = tabs
    .filter((t) => !seen.has(t.id))
    .slice()
    .sort((a, b) => {
      const aActive = a.active ? 1 : 0;
      const bActive = b.active ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const aTime = a.lastAccessed ?? 0;
      const bTime = b.lastAccessed ?? 0;
      if (aTime !== bTime) return bTime - aTime;
      return b.id - a.id;
    });

  for (const t of missing) {
    result.push(t.id);
    seen.add(t.id);
  }

  return result;
}

export function sortTabsByMru<T extends { id: number }>(
  tabs: readonly T[],
  mruOrder: readonly number[],
): T[] {
  const rank = new Map<number, number>();
  mruOrder.forEach((id, idx) => rank.set(id, idx));
  return tabs.slice().sort((a, b) => {
    const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return a.id - b.id;
  });
}

export function getInitialSelectionIndex(
  visibleTabIds: readonly number[],
  activeTabId: number | null,
): number {
  if (visibleTabIds.length === 0) return -1;
  if (visibleTabIds.length === 1) return 0;
  if (activeTabId !== null && visibleTabIds[0] === activeTabId) {
    return 1;
  }
  return 0;
}
