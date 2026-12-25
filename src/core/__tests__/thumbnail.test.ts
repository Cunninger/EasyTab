import { describe, expect, it } from 'vitest';
import {
  arrayBufferToBase64,
  computePopoverPosition,
  formatCleanPreviewUrl,
  getValidThumbnail,
  pruneThumbnails,
  removeThumbnail,
  type ThumbnailCacheMap,
  upsertThumbnail,
} from '../thumbnail';

describe('thumbnail helpers', () => {
  it('upserts entries and evicts oldest beyond maxEntries', () => {
    let cache: ThumbnailCacheMap = {};
    cache = upsertThumbnail(
      cache,
      1,
      { dataUrl: 'data:image/jpeg;base64,a', url: 'https://a.com', capturedAt: 100 },
      2,
    );
    cache = upsertThumbnail(
      cache,
      2,
      { dataUrl: 'data:image/jpeg;base64,b', url: 'https://b.com', capturedAt: 200 },
      2,
    );
    cache = upsertThumbnail(
      cache,
      3,
      { dataUrl: 'data:image/jpeg;base64,c', url: 'https://c.com', capturedAt: 300 },
      2,
    );
    expect(Object.keys(cache).sort()).toEqual(['2', '3']);

    // Refresh tab 2 so tab 3 becomes oldest when tab 4 arrives
    cache = upsertThumbnail(
      cache,
      2,
      { dataUrl: 'data:image/jpeg;base64,b2', url: 'https://b.com', capturedAt: 400 },
      2,
    );
    cache = upsertThumbnail(
      cache,
      4,
      { dataUrl: 'data:image/jpeg;base64,d', url: 'https://d.com', capturedAt: 500 },
      2,
    );
    expect(Object.keys(cache).sort()).toEqual(['2', '4']);
    expect(cache['2']?.dataUrl).toBe('data:image/jpeg;base64,b2');
  });

  it('removes and invalidates mismatched URLs', () => {
    const cache: ThumbnailCacheMap = {
      '10': { dataUrl: 'data:image/jpeg;base64,x', url: 'https://example.com/a', capturedAt: 10 },
    };
    expect(getValidThumbnail(cache, 10, 'https://example.com/a')).toBe(
      'data:image/jpeg;base64,x',
    );
    expect(getValidThumbnail(cache, 10, 'https://example.com/b')).toBeNull();
    expect(getValidThumbnail(cache, 99, 'https://example.com/a')).toBeNull();

    const removed = removeThumbnail(cache, 10);
    expect(removed).toEqual({});
    expect(removeThumbnail(removed, 10)).toBe(removed);
  });

  it('prunes closed tabs and trims to maxEntries', () => {
    const cache: ThumbnailCacheMap = {
      '1': { dataUrl: 'd1', url: 'https://1.com', capturedAt: 10 },
      '2': { dataUrl: 'd2', url: 'https://2.com', capturedAt: 30 },
      '3': { dataUrl: 'd3', url: 'https://3.com', capturedAt: 20 },
      '4': { dataUrl: 'd4', url: 'https://4.com', capturedAt: 40 },
    };
    const pruned = pruneThumbnails(cache, new Set([1, 2, 3]), 2);
    expect(Object.keys(pruned).sort()).toEqual(['2', '3']);
  });

  it('encodes ArrayBuffer to base64 accurately', () => {
    const bytes = new TextEncoder().encode('EasyTab!').buffer;
    expect(arrayBufferToBase64(bytes)).toBe(btoa('EasyTab!'));
  });

  it('formats preview URL cleanly', () => {
    expect(formatCleanPreviewUrl('https://github.com/Cunninger/EasyTab/')).toBe(
      'github.com/Cunninger/EasyTab',
    );
    expect(formatCleanPreviewUrl('http://localhost:3000/')).toBe('localhost:3000');
    expect(formatCleanPreviewUrl('chrome://extensions')).toBe('chrome://extensions');
    expect(formatCleanPreviewUrl('')).toBe('');
  });

  it('computes popover positions across right, left, dock-right, and narrow viewports', () => {
    const cardSize = { width: 280, height: 256 };

    // Narrow viewport returns null
    expect(
      computePopoverPosition(
        { left: 0, right: 520, top: 0, bottom: 540, width: 520, height: 540 },
        { left: 10, right: 510, top: 100, bottom: 134, width: 500, height: 34 },
        { width: 520, height: 540 },
        cardSize,
      ),
    ).toBeNull();

    // Right side fits cleanly
    const rightPos = computePopoverPosition(
      { left: 420, right: 1020, top: 120, bottom: 760, width: 600, height: 640 },
      { left: 430, right: 1010, top: 200, bottom: 234, width: 580, height: 34 },
      { width: 1440, height: 900 },
      cardSize,
    );
    expect(rightPos).toEqual({ side: 'right', left: 1030, top: 120 });

    // Right cramped, left fits
    const leftPos = computePopoverPosition(
      { left: 360, right: 1120, top: 100, bottom: 740, width: 760, height: 640 },
      { left: 370, right: 1110, top: 420, bottom: 454, width: 740, height: 34 },
      { width: 1280, height: 800 },
      cardSize,
    );
    expect(leftPos).toEqual({ side: 'left', left: 70, top: 309 });

    // Both sides cramped -> docks to right viewport edge and clamps vertically
    const dockPos = computePopoverPosition(
      { left: 160, right: 1120, top: 80, bottom: 720, width: 960, height: 640 },
      { left: 170, right: 1110, top: 700, bottom: 734, width: 940, height: 34 },
      { width: 1280, height: 800 },
      cardSize,
    );
    expect(dockPos).toEqual({ side: 'dock-right', left: 990, top: 464 });
  });
});
