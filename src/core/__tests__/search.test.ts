import { describe, expect, it } from 'vitest';
import { filterAndRankTabs } from '../search';
import type { TabGroupInfo, TabItem } from '../types';

function makeTab(id: number, title: string, url: string, groupId = -1): TabItem {
  return {
    id,
    windowId: 1,
    windowIndex: 1,
    index: id,
    title,
    url,
    groupId,
    pinned: false,
    audible: false,
    muted: false,
    discarded: false,
    active: false,
  };
}

describe('filterAndRankTabs', () => {
  const groups = new Map<number, TabGroupInfo>([
    [1, { id: 1, windowId: 1, title: 'Monitoring', color: 'orange', collapsed: false }],
  ]);
  const tabs: TabItem[] = [
    makeTab(1, 'Dashboard - Production', 'https://grafana.internal/d/prod', 1),
    makeTab(2, 'GitHub Pull Requests', 'https://github.com/org/repo/pulls'),
    makeTab(3, 'EasyTab Docs', 'https://example.com/easytab'),
  ];

  it('returns original order when query is blank', () => {
    expect(filterAndRankTabs(tabs, groups, '   ').map((t) => t.id)).toEqual([1, 2, 3]);
  });

  it('matches title, URL, and native group name case-insensitively', () => {
    expect(filterAndRankTabs(tabs, groups, 'monitoring').map((t) => t.id)).toEqual([1]);
    expect(filterAndRankTabs(tabs, groups, 'github.com').map((t) => t.id)).toEqual([2]);
    expect(filterAndRankTabs(tabs, groups, 'ETD').map((t) => t.id)).toEqual([3]);
  });

  it('returns empty array when nothing matches', () => {
    expect(filterAndRankTabs(tabs, groups, 'zzzzzz')).toEqual([]);
  });
});
