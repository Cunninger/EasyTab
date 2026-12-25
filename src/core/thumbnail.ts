import type { TabThumbnailEntry } from './types';

export const MAX_THUMBNAIL_ENTRIES = 50;
export const THUMBNAIL_WIDTH = 480;
export const THUMBNAIL_HEIGHT = 300;

export type ThumbnailCacheMap = Record<string, TabThumbnailEntry>;

export interface RectLike {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PopoverSize {
  width: number;
  height: number;
}

export type PopoverSide = 'right' | 'left' | 'dock-right';

export interface PopoverPosition {
  left: number;
  top: number;
  side: PopoverSide;
}

export function upsertThumbnail(
  cache: ThumbnailCacheMap,
  tabId: number,
  entry: TabThumbnailEntry,
  maxEntries = MAX_THUMBNAIL_ENTRIES,
): ThumbnailCacheMap {
  if (maxEntries <= 0) return {};
  const next: ThumbnailCacheMap = {
    ...cache,
    [String(tabId)]: entry,
  };
  return trimThumbnails(next, maxEntries);
}

export function removeThumbnail(cache: ThumbnailCacheMap, tabId: number): ThumbnailCacheMap {
  const key = String(tabId);
  if (!(key in cache)) return cache;
  const next: ThumbnailCacheMap = { ...cache };
  delete next[key];
  return next;
}

export function getValidThumbnail(
  cache: ThumbnailCacheMap,
  tabId: number,
  currentUrl: string,
): string | null {
  if (!currentUrl) return null;
  const entry = cache[String(tabId)];
  if (!entry || entry.url !== currentUrl || !entry.dataUrl) {
    return null;
  }
  return entry.dataUrl;
}

export function pruneThumbnails(
  cache: ThumbnailCacheMap,
  validTabIds: ReadonlySet<number>,
  maxEntries = MAX_THUMBNAIL_ENTRIES,
): ThumbnailCacheMap {
  if (maxEntries <= 0) return {};
  const filtered: ThumbnailCacheMap = {};
  for (const [key, entry] of Object.entries(cache)) {
    const id = Number(key);
    if (
      Number.isInteger(id) &&
      validTabIds.has(id) &&
      entry &&
      typeof entry.dataUrl === 'string' &&
      typeof entry.url === 'string' &&
      typeof entry.capturedAt === 'number'
    ) {
      filtered[key] = entry;
    }
  }
  return trimThumbnails(filtered, maxEntries);
}

function trimThumbnails(cache: ThumbnailCacheMap, maxEntries: number): ThumbnailCacheMap {
  const entries = Object.entries(cache);
  if (entries.length <= maxEntries) return cache;
  entries.sort((a, b) => b[1].capturedAt - a[1].capturedAt);
  const kept: ThumbnailCacheMap = {};
  for (const [key, value] of entries.slice(0, maxEntries)) {
    kept[key] = value;
  }
  return kept;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function computePopoverPosition(
  panelRect: RectLike,
  anchorRect: RectLike,
  viewport: ViewportSize,
  cardSize: PopoverSize = { width: 280, height: 256 },
): PopoverPosition | null {
  const gap = 10;
  const edgeMargin = 10;

  if (viewport.width < 640) {
    return null;
  }

  let side: PopoverSide;
  let left: number;

  if (panelRect.right + gap + cardSize.width + edgeMargin <= viewport.width) {
    side = 'right';
    left = Math.round(panelRect.right + gap);
  } else if (panelRect.left - gap - cardSize.width - edgeMargin >= 0) {
    side = 'left';
    left = Math.round(panelRect.left - gap - cardSize.width);
  } else {
    side = 'dock-right';
    left = Math.round(Math.max(edgeMargin, viewport.width - cardSize.width - edgeMargin));
  }

  const idealTop = anchorRect.top + anchorRect.height / 2 - cardSize.height / 2;
  let minTop = Math.max(edgeMargin, panelRect.top);
  let maxTop = Math.min(viewport.height - cardSize.height - edgeMargin, panelRect.bottom - cardSize.height);
  if (maxTop < minTop) {
    minTop = edgeMargin;
    maxTop = Math.max(edgeMargin, viewport.height - cardSize.height - edgeMargin);
  }

  const top = Math.round(clamp(idealTop, minTop, maxTop));
  return { left, top, side };
}

export function formatCleanPreviewUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  let cleaned = rawUrl.replace(/^https?:\/\//i, '');
  if (cleaned.endsWith('/') && cleaned.length > 1) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned;
}
