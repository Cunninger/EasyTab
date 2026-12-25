import { describe, expect, it } from 'vitest';
import {
  computeTextHighlightRanges,
  filterAndRankTabs,
  filterRecentlyClosed,
} from '../search';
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

describe('filterAndRankTabs & search highlights', () => {
  const groups = new Map<number, TabGroupInfo>([
    [1, { id: 1, windowId: 1, title: 'Monitoring', color: 'orange', collapsed: false }],
  ]);
  const tabs: TabItem[] = [
    makeTab(1, 'Dashboard - Production', 'https://grafana.internal/d/prod', 1),
    makeTab(2, 'GitHub Pull Requests', 'https://github.com/org/repo/pulls'),
    makeTab(3, 'EasyTab Docs', 'https://example.com/easytab'),
    makeTab(4, 'EasyTab Issues', 'https://github.com/Cunninger/EasyTab/issues'),
    makeTab(5, '服务中心 | 运维管理平台', 'https://op.yukework.com/static/odin'),
  ];

  it('returns original order when query is blank', () => {
    expect(filterAndRankTabs(tabs, groups, '   ').map((t) => t.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it('matches title, URL, and native group name case-insensitively', () => {
    expect(filterAndRankTabs(tabs, groups, 'monitoring').map((t) => t.id)).toEqual([1]);
    expect(filterAndRankTabs(tabs, groups, 'github.com').map((t) => t.id)).toEqual([2, 4]);
    expect(filterAndRankTabs(tabs, groups, 'ETD').map((t) => t.id)).toEqual([3]);
    expect(filterAndRankTabs(tabs, groups, 'ghpr').map((t) => t.id)).toEqual([2]);
  });

  it('supports multi-keyword AND queries across URL, title, and group', () => {
    expect(filterAndRankTabs(tabs, groups, 'github easytab').map((t) => t.id)).toEqual([4]);
    expect(filterAndRankTabs(tabs, groups, 'monitoring prod').map((t) => t.id)).toEqual([1]);
    expect(filterAndRankTabs(tabs, groups, 'yukework ywgl').map((t) => t.id)).toEqual([5]);
    expect(filterAndRankTabs(tabs, groups, 'github nonexistent')).toEqual([]);
  });

  it('matches Chinese titles via full pinyin and pinyin initials', () => {
    expect(filterAndRankTabs(tabs, groups, 'yunwei').map((t) => t.id)).toEqual([5]);
    expect(filterAndRankTabs(tabs, groups, 'fwzx').map((t) => t.id)).toEqual([5]);
  });

  it('computes merged highlight ranges for substring and pinyin matches', () => {
    expect(computeTextHighlightRanges('EasyTab Issues', 'easy iss')).toEqual([
      [0, 4],
      [8, 11],
    ]);
    const cnRanges = computeTextHighlightRanges('服务中心 | 运维管理平台', 'ywgl');
    expect(cnRanges).toEqual([[7, 11]]);
    expect('服务中心 | 运维管理平台'.slice(cnRanges[0]![0], cnRanges[0]![1])).toBe('运维管理');
  });

  it('filters recently closed items with multi-keyword and pinyin support', () => {
    const closed = [
      { sessionId: 's1', title: '钉钉文档 · 架构设计', url: 'https://alidocs.dingtalk.com/doc/1' },
      { sessionId: 's2', title: 'Grafana Logs', url: 'https://log.yukework.com/' },
    ];
    expect(filterRecentlyClosed(closed, 'dingtalk jgsj').map((c) => c.sessionId)).toEqual(['s1']);
    expect(filterRecentlyClosed(closed, 'yukework logs').map((c) => c.sessionId)).toEqual(['s2']);
    expect(filterRecentlyClosed(closed, '')).toEqual([]);
  });

  it('returns empty array when nothing matches', () => {
    expect(filterAndRankTabs(tabs, groups, 'zzzzzz')).toEqual([]);
  });
});
