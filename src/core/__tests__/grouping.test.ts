import { describe, expect, it } from 'vitest';
import { buildGroupedSections, planDomainAutoGroup } from '../grouping';
import type { TabGroupInfo, TabItem, WindowInfo } from '../types';

const labels = {
  ungrouped: 'Ungrouped',
  internal: 'Internal',
  untitledGroup: 'Untitled',
  windowTitle: (i: number) => `Window ${i}`,
};

function makeTab(overrides: Partial<TabItem> & { id: number; url: string }): TabItem {
  return {
    windowId: 1,
    windowIndex: 1,
    index: 0,
    title: `Tab ${overrides.id}`,
    groupId: -1,
    pinned: false,
    audible: false,
    muted: false,
    discarded: false,
    active: false,
    ...overrides,
  };
}

describe('buildGroupedSections', () => {
  const windows: WindowInfo[] = [
    { id: 1, windowIndex: 1, focused: true },
    { id: 2, windowIndex: 2, focused: false },
  ];
  const groups: TabGroupInfo[] = [
    { id: 10, windowId: 1, title: 'Work', color: 'blue', collapsed: false },
  ];
  const tabs: TabItem[] = [
    makeTab({ id: 1, url: 'https://docs.github.com/a', groupId: 10 }),
    makeTab({ id: 2, url: 'https://github.com/b', groupId: -1 }),
    makeTab({ id: 3, url: 'https://example.com', windowId: 2, windowIndex: 2 }),
    makeTab({ id: 4, url: 'chrome://extensions', windowId: 1 }),
  ];

  it('builds flat mru view', () => {
    const sections = buildGroupedSections(tabs, groups, windows, 'mru', 'etld1', labels);
    expect(sections).toHaveLength(1);
    expect(sections[0]!.kind).toBe('mru');
    expect(sections[0]!.tabs.map((t) => t.id)).toEqual([1, 2, 3, 4]);
  });

  it('builds native tabGroups view with ungrouped section', () => {
    const sections = buildGroupedSections(tabs, groups, windows, 'tabGroups', 'etld1', labels);
    expect(sections.map((s) => s.title)).toEqual(['Work', 'Ungrouped']);
    expect(sections[0]!.tabs.map((t) => t.id)).toEqual([1]);
    expect(sections[1]!.tabs.map((t) => t.id)).toEqual([2, 3, 4]);
  });

  it('builds window view sorted by windowIndex', () => {
    const sections = buildGroupedSections(tabs, groups, windows, 'window', 'etld1', labels);
    expect(sections.map((s) => s.title)).toEqual(['Window 1', 'Window 2']);
    expect(sections[0]!.count).toBe(3);
    expect(sections[1]!.count).toBe(1);
  });

  it('builds domain view merging subdomains and placing internal last', () => {
    const sections = buildGroupedSections(tabs, groups, windows, 'domain', 'etld1', labels);
    expect(sections.map((s) => s.title)).toEqual(['github.com', 'example.com', 'Internal']);
    expect(sections[0]!.count).toBe(2);
    expect(sections[2]!.kind).toBe('internal');
  });

  it('de-collides colors of adjacent non-internal domain sections', () => {
    const manyDomains: TabItem[] = [
      'alpha.com',
      'beta.com',
      'gamma.com',
      'delta.com',
      'epsilon.com',
      'zeta.com',
      'eta.com',
      'theta.com',
      'iota.com',
    ].map((host, i) => makeTab({ id: i + 1, url: `https://${host}/` }));

    const sections = buildGroupedSections(manyDomains, [], windows, 'domain', 'etld1', labels);
    for (let i = 1; i < sections.length; i += 1) {
      expect(sections[i]!.color).not.toBe(sections[i - 1]!.color);
    }
  });
});

describe('planDomainAutoGroup', () => {
  it('groups domains meeting threshold and skips below threshold', () => {
    const tabs: TabItem[] = [
      makeTab({ id: 1, url: 'https://github.com/a' }),
      makeTab({ id: 2, url: 'https://docs.github.com/b' }),
      makeTab({ id: 3, url: 'https://gist.github.com/c' }),
      makeTab({ id: 4, url: 'https://example.com' }),
      makeTab({ id: 5, url: 'chrome://settings' }),
    ];
    const plan = planDomainAutoGroup(tabs, [], {
      granularity: 'etld1',
      minTabsToGroup: 2,
      skipGrouped: true,
      skipPinned: true,
    });
    expect(plan).toHaveLength(1);
    expect(plan[0]!.domainKey).toBe('github.com');
    expect(plan[0]!.tabIds).toEqual([1, 2, 3]);
    expect(plan[0]!.existingGroupId).toBeNull();
  });

  it('respects skipGrouped and skipPinned flags', () => {
    const tabs: TabItem[] = [
      makeTab({ id: 1, url: 'https://github.com/a', pinned: true }),
      makeTab({ id: 2, url: 'https://github.com/b', groupId: 99 }),
      makeTab({ id: 3, url: 'https://github.com/c' }),
    ];
    const plan = planDomainAutoGroup(tabs, [], {
      granularity: 'etld1',
      minTabsToGroup: 2,
      skipGrouped: true,
      skipPinned: true,
    });
    expect(plan).toHaveLength(0);

    const planNoSkip = planDomainAutoGroup(tabs, [], {
      granularity: 'etld1',
      minTabsToGroup: 2,
      skipGrouped: false,
      skipPinned: false,
    });
    expect(planNoSkip[0]!.tabIds).toEqual([1, 2, 3]);
  });

  it('isolates grouping by window boundary and reuses existing same-name group', () => {
    const tabs: TabItem[] = [
      makeTab({ id: 1, url: 'https://github.com/a', windowId: 1 }),
      makeTab({ id: 2, url: 'https://github.com/b', windowId: 1 }),
      makeTab({ id: 3, url: 'https://github.com/c', windowId: 2, windowIndex: 2 }),
      makeTab({ id: 4, url: 'https://github.com/d', windowId: 2, windowIndex: 2 }),
    ];
    const existing: TabGroupInfo[] = [
      { id: 50, windowId: 1, title: 'github.com', color: 'green', collapsed: false },
    ];
    const plan = planDomainAutoGroup(tabs, existing, {
      granularity: 'etld1',
      minTabsToGroup: 2,
      skipGrouped: true,
      skipPinned: true,
    });
    expect(plan).toHaveLength(2);
    const win1 = plan.find((p) => p.windowId === 1)!;
    const win2 = plan.find((p) => p.windowId === 2)!;
    expect(win1.existingGroupId).toBe(50);
    expect(win1.color).toBe('green');
    expect(win2.existingGroupId).toBeNull();
  });

  it('supports single-domain grouping even when only 1 tab matches', () => {
    const tabs: TabItem[] = [
      makeTab({ id: 1, url: 'https://linear.app/issue/1' }),
      makeTab({ id: 2, url: 'https://github.com/a' }),
      makeTab({ id: 3, url: 'https://github.com/b' }),
    ];
    const plan = planDomainAutoGroup(tabs, [], {
      granularity: 'etld1',
      minTabsToGroup: 2,
      skipGrouped: true,
      skipPinned: true,
      targetDomainKey: 'linear.app',
    });
    expect(plan).toHaveLength(1);
    expect(plan[0]!.tabIds).toEqual([1]);
  });

  it('splits docs and api subdomains while merging www with root in subdomain granularity', () => {
    const subTabs: TabItem[] = [
      makeTab({ id: 1, url: 'https://www.github.com/a' }),
      makeTab({ id: 2, url: 'https://github.com/b' }),
      makeTab({ id: 3, url: 'https://docs.github.com/c' }),
      makeTab({ id: 4, url: 'https://v2.docs.github.com/d' }),
      makeTab({ id: 5, url: 'https://api.github.com/e' }),
    ];

    const sections = buildGroupedSections(
      subTabs,
      [],
      [{ id: 1, windowIndex: 1, focused: true }],
      'domain',
      'subdomain',
      labels,
    );
    expect(sections.map((s) => `${s.title}:${s.count}`)).toEqual([
      'docs.github.com:2',
      'github.com:2',
      'api.github.com:1',
    ]);

    const plan = planDomainAutoGroup(subTabs, [], {
      granularity: 'subdomain',
      minTabsToGroup: 2,
      skipGrouped: true,
      skipPinned: true,
    });
    expect(plan.map((p) => `${p.domainKey}:${p.tabIds.join(',')}`).sort()).toEqual([
      'docs.github.com:3,4',
      'github.com:1,2',
    ]);
  });
});
