import { describe, expect, it } from 'vitest';
import { analyzeDuplicateTabs, normalizeDuplicateUrlKey } from '../duplicates';
import type { TabItem } from '../types';

function makeTab(id: number, url: string, opts?: { pinned?: boolean; active?: boolean }): TabItem {
  return {
    id,
    windowId: 1,
    windowIndex: 1,
    index: id,
    title: `Tab ${id}`,
    url,
    groupId: -1,
    pinned: Boolean(opts?.pinned),
    audible: false,
    muted: false,
    discarded: false,
    active: Boolean(opts?.active),
  };
}

describe('duplicate tab detection', () => {
  it('normalizes trailing slashes and host casing while preserving query & SPA hash routes', () => {
    expect(normalizeDuplicateUrlKey('https://GitHub.com/Cunninger/EasyTab/')).toBe(
      'https://github.com/Cunninger/EasyTab',
    );
    expect(normalizeDuplicateUrlKey('https://github.com/Cunninger/EasyTab#')).toBe(
      'https://github.com/Cunninger/EasyTab',
    );
    expect(normalizeDuplicateUrlKey('https://op.yukework.com/index.html#/orders')).not.toBe(
      normalizeDuplicateUrlKey('https://op.yukework.com/index.html#/users'),
    );
    expect(normalizeDuplicateUrlKey('chrome://newtab/')).toBeNull();
    expect(normalizeDuplicateUrlKey('about:blank')).toBeNull();
  });

  it('keeps the active tab or freshest MRU tab and marks older copies as closable', () => {
    const tabs: TabItem[] = [
      makeTab(10, 'https://x.com/home'),
      makeTab(11, 'https://x.com/home/', { active: true }),
      makeTab(12, 'https://x.com/home#'),
      makeTab(20, 'https://github.com/Cunninger/EasyTab'),
      makeTab(21, 'https://github.com/Cunninger/EasyTab/'),
    ];

    const res = analyzeDuplicateTabs(tabs, 11);
    // Bucket 1 (x.com/home): active tab 11 is kept -> 10 & 12 are closable
    // Bucket 2 (EasyTab): first MRU tab 20 is kept -> 21 is closable
    expect(res.closableTabIds).toEqual([10, 12, 21]);
    expect(res.duplicateGroupCount).toBe(2);
    expect(res.duplicateTabIdSet.has(11)).toBe(false);
    expect(res.duplicateTabIdSet.has(20)).toBe(false);
  });

  it('never closes pinned tabs even when identical URLs exist', () => {
    const tabs: TabItem[] = [
      makeTab(1, 'https://mail.google.com/mail/u/0/#inbox', { active: true }),
      makeTab(2, 'https://mail.google.com/mail/u/0/#inbox', { pinned: true }),
      makeTab(3, 'https://docs.example.com/', { pinned: true }),
      makeTab(4, 'https://docs.example.com/', { pinned: true }),
    ];

    const res = analyzeDuplicateTabs(tabs, 1);
    // Bucket 1: pinned tab 2 is kept, unpinned tab 1 is closable
    // Bucket 2: both tabs 3 & 4 are pinned -> neither is closed
    expect(res.closableTabIds).toEqual([1]);
    expect(res.duplicateGroupCount).toBe(1);
  });
});
