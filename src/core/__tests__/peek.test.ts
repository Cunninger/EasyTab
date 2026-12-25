import { describe, expect, it } from 'vitest';
import {
  buildGhostStyleVars,
  buildRestoreTargets,
  computePeekOverlayWidth,
  computePeekWindowBounds,
  getGhostDepthProfile,
  getOverlayDockAlignment,
  getPeekHoverDelayMs,
  hasPointerMovedBeyondThreshold,
  parseSavedPeekBounds,
} from '../peek';

describe('peek helpers', () => {
  it('computes docked bounds for center, left, and right docking on wide screens', () => {
    const centerBounds = computePeekWindowBounds(
      { left: 100, top: 40, width: 1440, height: 900 },
      { isGroupedView: true, groupLayout: 'sidebar', panelSize: 'standard', dock: 'center' },
    );
    // left: 100 + (1440 - 590) / 2 = 525, top: 40 + (900 - 580) / 2 = 200
    expect(centerBounds).toEqual({
      width: 590,
      height: 580,
      left: 525,
      top: 200,
    });

    const sidebarBounds = computePeekWindowBounds(
      { left: 100, top: 40, width: 1440, height: 900 },
      { isGroupedView: true, groupLayout: 'sidebar', panelSize: 'standard', dock: 'left' },
    );
    expect(sidebarBounds).toEqual({
      width: 590,
      height: 580,
      left: 124,
      top: 124,
    });

    const rightDocked = computePeekWindowBounds(
      { left: 100, top: 40, width: 1440, height: 900 },
      { isGroupedView: false, groupLayout: 'cards', panelSize: 'compact', dock: 'right' },
    );
    // 100 + 1440 - 440 - 24 = 1076
    expect(rightDocked).toEqual({
      width: 440,
      height: 500,
      left: 1076,
      top: 124,
    });
  });

  it('reuses saved bounds when dock is remember and falls back to left when absent', () => {
    const saved = { left: 680, top: 150, width: 520, height: 610 };
    expect(
      computePeekWindowBounds(
        { left: 0, top: 0, width: 1440, height: 900 },
        {
          isGroupedView: true,
          groupLayout: 'sidebar',
          panelSize: 'standard',
          dock: 'remember',
          savedBounds: saved,
        },
      ),
    ).toEqual(saved);

    expect(
      computePeekWindowBounds(
        { left: 0, top: 0, width: 1440, height: 900 },
        {
          isGroupedView: false,
          groupLayout: 'cards',
          panelSize: 'compact',
          dock: 'remember',
          savedBounds: null,
        },
      ),
    ).toEqual({
      width: 440,
      height: 500,
      left: 24,
      top: 84,
    });
  });

  it('validates saved bounds and maps hover delays', () => {
    expect(parseSavedPeekBounds({ left: 12.6, top: 30.2, width: 500.4, height: 600.1 })).toEqual({
      left: 13,
      top: 30,
      width: 500,
      height: 600,
    });
    expect(parseSavedPeekBounds({ left: 0, top: 0, width: 200, height: 600 })).toBeNull();
    expect(parseSavedPeekBounds({ left: Number.NaN, top: 0, width: 500, height: 600 })).toBeNull();
    expect(parseSavedPeekBounds('invalid')).toBeNull();

    expect(getPeekHoverDelayMs('fast')).toBe(60);
    expect(getPeekHoverDelayMs('balanced')).toBe(120);
    expect(getPeekHoverDelayMs('steady')).toBe(220);
  });

  it('clamps width and height on smaller windows', () => {
    const bounds = computePeekWindowBounds(
      { left: 10, top: 20, width: 900, height: 600 },
      { isGroupedView: true, groupLayout: 'sidebar', panelSize: 'wide' },
    );
    expect(bounds).toEqual({
      width: 585,
      height: 490,
      left: 168,
      top: 75,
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

  it('computes overlay dock alignment, compact HUD width, and pointer movement threshold', () => {
    expect(getOverlayDockAlignment('center')).toBe('center');
    expect(getOverlayDockAlignment('left')).toBe('flex-start');
    expect(getOverlayDockAlignment('remember')).toBe('flex-start');
    expect(getOverlayDockAlignment('right')).toBe('flex-end');

    expect(computePeekOverlayWidth(true, 'sidebar', 'standard')).toBe('580px');
    expect(computePeekOverlayWidth(true, 'sidebar', 'compact')).toBe('520px');
    expect(computePeekOverlayWidth(true, 'sidebar', 'wide')).toBe('640px');
    expect(computePeekOverlayWidth(false, 'cards', 'standard')).toBe('480px');
    expect(computePeekOverlayWidth(false, 'cards', 'compact')).toBe('440px');
    expect(computePeekOverlayWidth(false, 'cards', 'wide')).toBe('540px');

    expect(hasPointerMovedBeyondThreshold({ x: 100, y: 100 }, { x: 106, y: 107 }, 10)).toBe(false);
    expect(hasPointerMovedBeyondThreshold({ x: 100, y: 100 }, { x: 106, y: 108 }, 10)).toBe(true);
    expect(hasPointerMovedBeyondThreshold({ x: 0, y: 0 }, { x: 10, y: 0 }, 10)).toBe(true);
  });

  it('builds progressive ghost depth profiles and CSS variables accurately', () => {
    expect(getGhostDepthProfile('gentle').backdropOpacity).toBe(0.34);
    expect(getGhostDepthProfile('deep').backdropOpacity).toBe(0.06);
    expect(getGhostDepthProfile('invisible').activeRowOpacity).toBeLessThan(0.3);

    const vars = buildGhostStyleVars(1800, 'deep');
    expect(vars).toEqual({
      '--et-ghost-duration': '1800ms',
      '--et-ghost-backdrop-opacity': '0.06',
      '--et-ghost-chrome-opacity': '0.12',
      '--et-ghost-row-opacity': '0.1',
      '--et-ghost-active-opacity': '0.94',
    });
  });
});
