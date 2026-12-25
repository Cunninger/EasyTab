import { describe, expect, it } from 'vitest';
import { buildRestoreTargets, computePeekWindowBounds } from '../peek';

describe('peek helpers', () => {
  it('computes docked bounds for sidebar and single-column layouts on wide screens', () => {
    const sidebarBounds = computePeekWindowBounds(
      { left: 100, top: 40, width: 1440, height: 900 },
      { isGroupedView: true, groupLayout: 'sidebar', panelSize: 'standard' },
    );
    expect(sidebarBounds).toEqual({
      width: 590,
      height: 580,
      left: 124,
      top: 124,
    });

    const compactBounds = computePeekWindowBounds(
      { left: 0, top: 0, width: 1440, height: 900 },
      { isGroupedView: false, groupLayout: 'cards', panelSize: 'compact' },
    );
    expect(compactBounds).toEqual({
      width: 440,
      height: 500,
      left: 24,
      top: 84,
    });
  });

  it('clamps width and height on smaller windows', () => {
    const bounds = computePeekWindowBounds(
      { left: 10, top: 20, width: 900, height: 600 },
      { isGroupedView: true, groupLayout: 'sidebar', panelSize: 'wide' },
    );
    // 900 * 0.65 = 585, height 600 - 110 = 490
    expect(bounds).toEqual({
      width: 585,
      height: 490,
      left: 34,
      top: 104,
    });

    const veryNarrow = computePeekWindowBounds(
      { left: 0, top: 0, width: 600, height: 500 },
      { isGroupedView: false, groupLayout: 'cards', panelSize: 'standard' },
    );
    expect(veryNarrow.width).toBe(420);
    expect(veryNarrow.height).toBe(420);
  });

  it('handles missing origin window dimensions gracefully', () => {
    const bounds = computePeekWindowBounds(null, {
      isGroupedView: false,
      groupLayout: 'cards',
      panelSize: 'standard',
    });
    expect(bounds).toEqual({
      width: 480,
      height: 580,
      left: undefined,
      top: undefined,
    });
  });

  it('builds restore targets excluding confirmed window when specified', () => {
    const original = new Map<number, number>([
      [1, 101],
      [2, 202],
      [3, 303],
    ]);
    const touched = new Set<number>([1, 2, 99]);

    expect(buildRestoreTargets(original, touched)).toEqual([
      { windowId: 1, tabId: 101 },
      { windowId: 2, tabId: 202 },
    ]);
    expect(buildRestoreTargets(original, touched, 2)).toEqual([{ windowId: 1, tabId: 101 }]);
  });
});
