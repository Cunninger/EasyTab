import { describe, expect, it } from 'vitest';
import {
  getInitialSelectionIndex,
  reconcileMru,
  recordTabActivation,
  removeTabFromMru,
  sortTabsByMru,
} from '../mru';

describe('mru', () => {
  it('moves activated tab to front without duplicates', () => {
    expect(recordTabActivation([2, 3, 1], 1)).toEqual([1, 2, 3]);
    expect(recordTabActivation([], 10)).toEqual([10]);
  });

  it('removes closed tabs cleanly', () => {
    expect(removeTabFromMru([1, 2, 3], 2)).toEqual([1, 3]);
    expect(removeTabFromMru([1, 2, 3], 99)).toEqual([1, 2, 3]);
  });

  it('reconciles stale IDs and backfills missing tabs by lastAccessed', () => {
    const reconciled = reconcileMru(
      [999, 2, 5],
      [
        { id: 1, lastAccessed: 100 },
        { id: 2, lastAccessed: 200 },
        { id: 3, lastAccessed: 500 },
        { id: 4, active: true, lastAccessed: 300 },
      ],
      4,
    );
    expect(reconciled).toEqual([4, 2, 3, 1]);
  });

  it('sorts tabs by mru order', () => {
    const tabs = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(sortTabsByMru(tabs, [3, 1, 2]).map((t) => t.id)).toEqual([3, 1, 2]);
  });

  it('picks previous active tab index as initial selection', () => {
    expect(getInitialSelectionIndex([], null)).toBe(-1);
    expect(getInitialSelectionIndex([1], 1)).toBe(0);
    expect(getInitialSelectionIndex([10, 20, 30], 10)).toBe(1);
    expect(getInitialSelectionIndex([10, 20, 30], 99)).toBe(0);
  });
});
