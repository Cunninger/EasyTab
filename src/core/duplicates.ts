import type { TabItem } from './types';

const IGNORED_DUPLICATE_PREFIXES = [
  'chrome://newtab',
  'edge://newtab',
  'brave://newtab',
  'about:blank',
  'about:newtab',
];

/**
 * Normalizes a tab URL for duplicate comparison while preserving query parameters
 * and SPA hash routes (e.g. #/dashboard or #!/orders) so distinct single-page-app
 * views are never mistakenly merged.
 */
export function normalizeDuplicateUrlKey(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (IGNORED_DUPLICATE_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    const host = parsed.host.toLowerCase();
    let pathname = parsed.pathname || '/';
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.replace(/\/+$/, '');
    }
    const search = parsed.search;
    // Preserve SPA hash routes (#/... or #!...) and non-empty hashes, strip bare '#'
    const hash = parsed.hash === '#' ? '' : parsed.hash;
    return `${protocol}//${host}${pathname}${search}${hash}`;
  } catch {
    return trimmed;
  }
}

export interface DuplicateTabsAnalysis {
  /** Redundant unpinned tab IDs safe to close in one click */
  closableTabIds: number[];
  /** Quick lookup set of redundant tab IDs */
  duplicateTabIdSet: Set<number>;
  /** Number of distinct URL groups that have at least one closable duplicate */
  duplicateGroupCount: number;
}

/**
 * Identifies redundant duplicate tabs across the provided (MRU-ordered) tab list.
 *
 * Keeper priority per normalized URL bucket:
 * 1. Pinned tabs are NEVER closed automatically; if a bucket has any pinned tab,
 *    it serves as keeper and all unpinned copies in that bucket become closable.
 * 2. Active tab (`tab.id === activeTabId`) is kept so dedup never yanks the current tab.
 * 3. Otherwise the first tab in the list (most recently used) is kept.
 */
export function analyzeDuplicateTabs(
  tabs: readonly TabItem[],
  activeTabId: number | null,
): DuplicateTabsAnalysis {
  const buckets = new Map<string, TabItem[]>();

  for (const tab of tabs) {
    const key = normalizeDuplicateUrlKey(tab.url);
    if (!key) continue;
    const list = buckets.get(key);
    if (list) {
      list.push(tab);
    } else {
      buckets.set(key, [tab]);
    }
  }

  const closableTabIds: number[] = [];
  let duplicateGroupCount = 0;

  for (const bucket of buckets.values()) {
    if (bucket.length < 2) continue;

    const pinnedInBucket = bucket.filter((t) => t.pinned);
    let keeperId: number;

    if (pinnedInBucket.length > 0) {
      keeperId = pinnedInBucket[0]!.id;
    } else {
      const activeMatch = activeTabId !== null ? bucket.find((t) => t.id === activeTabId) : undefined;
      keeperId = activeMatch ? activeMatch.id : bucket[0]!.id;
    }

    let addedForBucket = 0;
    for (const tab of bucket) {
      if (tab.id === keeperId || tab.pinned) continue;
      closableTabIds.push(tab.id);
      addedForBucket += 1;
    }

    if (addedForBucket > 0) {
      duplicateGroupCount += 1;
    }
  }

  return {
    closableTabIds,
    duplicateTabIdSet: new Set(closableTabIds),
    duplicateGroupCount,
  };
}
