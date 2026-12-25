import { describe, expect, it } from 'vitest';
import { canElementScrollInDirection, hasScrollableOverflow } from '../scroll';

describe('scroll containment', () => {
  it('returns false when element has no overflow', () => {
    const metrics = {
      scrollTop: 0,
      scrollHeight: 300,
      clientHeight: 300,
      scrollLeft: 0,
      scrollWidth: 400,
      clientWidth: 400,
    };
    expect(canElementScrollInDirection(metrics, 0, 50)).toBe(false);
    expect(canElementScrollInDirection(metrics, 0, -50)).toBe(false);
    expect(hasScrollableOverflow(metrics)).toBe(false);
  });

  it('allows scrolling within vertical bounds and blocks at top/bottom edges', () => {
    const atTop = {
      scrollTop: 0,
      scrollHeight: 800,
      clientHeight: 400,
      scrollLeft: 0,
      scrollWidth: 400,
      clientWidth: 400,
    };
    expect(canElementScrollInDirection(atTop, 0, -10)).toBe(false);
    expect(canElementScrollInDirection(atTop, 0, 10)).toBe(true);

    const middle = { ...atTop, scrollTop: 200 };
    expect(canElementScrollInDirection(middle, 0, -10)).toBe(true);
    expect(canElementScrollInDirection(middle, 0, 10)).toBe(true);

    const atBottom = { ...atTop, scrollTop: 400 };
    expect(canElementScrollInDirection(atBottom, 0, -10)).toBe(true);
    expect(canElementScrollInDirection(atBottom, 0, 10)).toBe(false);
  });

  it('handles horizontal scrollable strips and blocks at left/right edges', () => {
    const atLeft = {
      scrollTop: 0,
      scrollHeight: 40,
      clientHeight: 40,
      scrollLeft: 0,
      scrollWidth: 900,
      clientWidth: 500,
    };
    expect(canElementScrollInDirection(atLeft, -20, 0)).toBe(false);
    expect(canElementScrollInDirection(atLeft, 20, 0)).toBe(true);
    expect(hasScrollableOverflow(atLeft)).toBe(true);

    const atRight = { ...atLeft, scrollLeft: 400 };
    expect(canElementScrollInDirection(atRight, -20, 0)).toBe(true);
    expect(canElementScrollInDirection(atRight, 20, 0)).toBe(false);
  });
});
