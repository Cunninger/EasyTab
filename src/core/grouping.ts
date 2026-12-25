import {
  CHROME_GROUP_COLORS,
  extractDomainKey,
  INTERNAL_DOMAIN_KEY,
  pickStableGroupColor,
} from './domain';
import type {
  ChromeGroupColor,
  DomainGranularity,
  DomainGroupPlanItem,
  TabGroupInfo,
  TabItem,
  TabSection,
  ViewMode,
  WindowInfo,
} from './types';

const VIBRANT_COLORS: readonly ChromeGroupColor[] = CHROME_GROUP_COLORS.filter(
  (c) => c !== 'grey',
);

export interface GroupingLabels {
  ungrouped: string;
  internal: string;
  untitledGroup: string;
  windowTitle: (index: number) => string;
}

export function buildGroupedSections(
  tabs: readonly TabItem[],
  groups: readonly TabGroupInfo[],
  windows: readonly WindowInfo[],
  viewMode: ViewMode,
  granularity: DomainGranularity,
  labels: GroupingLabels,
): TabSection[] {
  if (tabs.length === 0) return [];

  if (viewMode === 'mru') {
    return [
      {
        id: 'mru',
        kind: 'mru',
        title: '',
        count: tabs.length,
        tabs: tabs.slice(),
      },
    ];
  }

  if (viewMode === 'window') {
    const windowById = new Map<number, WindowInfo>();
    windows.forEach((w) => windowById.set(w.id, w));

    const buckets = new Map<number, TabItem[]>();
    for (const tab of tabs) {
      const list = buckets.get(tab.windowId);
      if (list) list.push(tab);
      else buckets.set(tab.windowId, [tab]);
    }

    return Array.from(buckets.entries())
      .map(([windowId, bucketTabs]) => {
        const info = windowById.get(windowId);
        const index = info?.windowIndex ?? bucketTabs[0]?.windowIndex ?? 1;
        return {
          id: `win:${windowId}`,
          kind: 'window' as const,
          title: labels.windowTitle(index),
          count: bucketTabs.length,
          tabs: bucketTabs,
          windowId,
          _order: index,
        };
      })
      .sort((a, b) => a._order - b._order)
      .map(({ _order: _unused, ...section }) => section);
  }

  if (viewMode === 'domain') {
    const buckets = new Map<string, { tabs: TabItem[]; isInternal: boolean }>();
    for (const tab of tabs) {
      const { key, isInternal } = extractDomainKey(tab.url, granularity);
      const bucket = buckets.get(key);
      if (bucket) bucket.tabs.push(tab);
      else buckets.set(key, { tabs: [tab], isInternal });
    }

    const sorted: TabSection[] = Array.from(buckets.entries())
      .map(([key, bucket]) => ({
        id: `dom:${key}`,
        kind: bucket.isInternal ? ('internal' as const) : ('domain' as const),
        title: bucket.isInternal ? labels.internal : key,
        count: bucket.tabs.length,
        tabs: bucket.tabs,
        domainKey: bucket.isInternal ? INTERNAL_DOMAIN_KEY : key,
        color: bucket.isInternal ? ('grey' as ChromeGroupColor) : pickStableGroupColor(key),
      }))
      .sort((a, b) => {
        if (a.kind === 'internal' && b.kind !== 'internal') return 1;
        if (b.kind === 'internal' && a.kind !== 'internal') return -1;
        if (b.count !== a.count) return b.count - a.count;
        return a.title.localeCompare(b.title);
      });

    // De-collide adjacent non-internal domain colors so neighboring bars stay visually distinct
    let prevColor: ChromeGroupColor | null = null;
    for (const sec of sorted) {
      if (sec.kind === 'internal') continue;
      if (prevColor && sec.color === prevColor) {
        const idx = VIBRANT_COLORS.indexOf(sec.color);
        const nextIdx = (idx + 1) % VIBRANT_COLORS.length;
        sec.color = VIBRANT_COLORS[nextIdx] ?? 'cyan';
      }
      prevColor = sec.color ?? null;
    }

    return sorted;
  }

  // viewMode === 'tabGroups'
  const groupById = new Map<number, TabGroupInfo>();
  groups.forEach((g) => groupById.set(g.id, g));

  const groupBuckets = new Map<number, TabItem[]>();
  const ungrouped: TabItem[] = [];

  for (const tab of tabs) {
    if (tab.groupId !== -1 && groupById.has(tab.groupId)) {
      const list = groupBuckets.get(tab.groupId);
      if (list) list.push(tab);
      else groupBuckets.set(tab.groupId, [tab]);
    } else {
      ungrouped.push(tab);
    }
  }

  const sections: TabSection[] = [];
  for (const [groupId, bucketTabs] of groupBuckets.entries()) {
    const info = groupById.get(groupId)!;
    sections.push({
      id: `grp:${groupId}`,
      kind: 'nativeGroup',
      title: info.title.trim() || labels.untitledGroup,
      color: info.color,
      count: bucketTabs.length,
      tabs: bucketTabs,
      windowId: info.windowId,
      nativeGroupId: groupId,
      defaultCollapsed: info.collapsed,
    });
  }

  if (ungrouped.length > 0) {
    sections.push({
      id: 'ungrouped',
      kind: 'ungrouped',
      title: labels.ungrouped,
      count: ungrouped.length,
      tabs: ungrouped,
    });
  }

  return sections;
}

export interface DomainAutoGroupOptions {
  granularity: DomainGranularity;
  minTabsToGroup: number;
  skipGrouped: boolean;
  skipPinned: boolean;
  targetWindowId?: number;
  targetDomainKey?: string;
}

export function planDomainAutoGroup(
  tabs: readonly TabItem[],
  existingGroups: readonly TabGroupInfo[],
  options: DomainAutoGroupOptions,
): DomainGroupPlanItem[] {
  const {
    granularity,
    minTabsToGroup,
    skipGrouped,
    skipPinned,
    targetWindowId,
    targetDomainKey,
  } = options;

  const isSingleDomain = typeof targetDomainKey === 'string' && targetDomainKey.length > 0;
  if (isSingleDomain && targetDomainKey === INTERNAL_DOMAIN_KEY) {
    return [];
  }

  const normalizedTargetDomain = isSingleDomain ? targetDomainKey.toLowerCase() : null;

  // Group eligible tabs strictly within each windowId + domainKey
  const byWindow = new Map<number, Map<string, TabItem[]>>();

  for (const tab of tabs) {
    if (targetWindowId !== undefined && tab.windowId !== targetWindowId) continue;
    if (skipPinned && tab.pinned) continue;
    if (skipGrouped && tab.groupId !== -1) continue;

    const { key, isInternal } = extractDomainKey(tab.url, granularity);
    if (isInternal) continue;
    if (normalizedTargetDomain && key.toLowerCase() !== normalizedTargetDomain) continue;

    let domainMap = byWindow.get(tab.windowId);
    if (!domainMap) {
      domainMap = new Map<string, TabItem[]>();
      byWindow.set(tab.windowId, domainMap);
    }

    const list = domainMap.get(key);
    if (list) list.push(tab);
    else domainMap.set(key, [tab]);
  }

  // Index existing native groups per window by lowercased title
  const existingByWindow = new Map<number, Map<string, TabGroupInfo>>();
  for (const g of existingGroups) {
    const titleKey = g.title.trim().toLowerCase();
    if (!titleKey) continue;
    let map = existingByWindow.get(g.windowId);
    if (!map) {
      map = new Map<string, TabGroupInfo>();
      existingByWindow.set(g.windowId, map);
    }
    if (!map.has(titleKey)) {
      map.set(titleKey, g);
    }
  }

  const plans: DomainGroupPlanItem[] = [];
  const threshold = isSingleDomain ? 1 : Math.max(1, minTabsToGroup);

  for (const [windowId, domainMap] of byWindow.entries()) {
    const windowExisting = existingByWindow.get(windowId);

    for (const [domainKey, domainTabs] of domainMap.entries()) {
      if (domainTabs.length < threshold) continue;

      const existing = windowExisting?.get(domainKey.toLowerCase()) ?? null;
      const tabIds = existing
        ? domainTabs.filter((t) => t.groupId !== existing.id).map((t) => t.id)
        : domainTabs.map((t) => t.id);

      if (tabIds.length === 0) continue;

      plans.push({
        windowId,
        domainKey,
        tabIds,
        existingGroupId: existing ? existing.id : null,
        title: existing ? existing.title : domainKey,
        color: existing ? existing.color : pickStableGroupColor(domainKey),
      });
    }
  }

  return plans;
}
