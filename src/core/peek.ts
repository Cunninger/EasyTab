import type {
  GroupLayoutMode,
  PanelSizeMode,
  PeekDelayMode,
  PeekDockMode,
  PeekGhostDepthMode,
} from './types';

export interface WindowRectInput {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
}

export interface PeekWindowBounds {
  width: number;
  height: number;
  left?: number;
  top?: number;
}

export interface SavedPeekBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PeekBoundsOptions {
  isGroupedView: boolean;
  groupLayout: GroupLayoutMode;
  panelSize: PanelSizeMode;
  dock?: PeekDockMode;
  savedBounds?: SavedPeekBounds | null;
}

export interface RestoreTarget {
  windowId: number;
  tabId: number;
}

export function getPeekHoverDelayMs(mode: PeekDelayMode): number {
  switch (mode) {
    case 'fast':
      return 60;
    case 'steady':
      return 220;
    case 'balanced':
    default:
      return 120;
  }
}

export function parseSavedPeekBounds(raw: unknown): SavedPeekBounds | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const { left, top, width, height } = obj;
  if (
    typeof left !== 'number' ||
    typeof top !== 'number' ||
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return null;
  }
  if (width < 360 || height < 360 || width > 2400 || height > 2000) {
    return null;
  }
  return {
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(width),
    height: Math.round(height),
  };
}

export function computePeekWindowBounds(
  originWindow: WindowRectInput | null | undefined,
  options: PeekBoundsOptions,
): PeekWindowBounds {
  const dock = options.dock ?? 'center';

  if (dock === 'remember' && options.savedBounds) {
    return {
      width: options.savedBounds.width,
      height: options.savedBounds.height,
      left: options.savedBounds.left,
      top: options.savedBounds.top,
    };
  }

  const isSidebar = options.isGroupedView && options.groupLayout === 'sidebar';

  const desiredWidth = isSidebar
    ? options.panelSize === 'compact'
      ? 540
      : options.panelSize === 'wide'
        ? 640
        : 590
    : options.panelSize === 'compact'
      ? 440
      : options.panelSize === 'wide'
        ? 540
        : 480;

  const desiredHeight =
    options.panelSize === 'compact' ? 500 : options.panelSize === 'wide' ? 660 : 580;

  let width = desiredWidth;
  let height = desiredHeight;

  if (
    originWindow &&
    typeof originWindow.width === 'number' &&
    typeof originWindow.height === 'number'
  ) {
    const maxByOrigin =
      originWindow.width >= 960
        ? Math.round(originWindow.width * 0.46)
        : Math.round(originWindow.width * 0.65);
    width = Math.max(420, Math.min(desiredWidth, Math.max(420, maxByOrigin)));
    height = Math.max(
      420,
      Math.min(desiredHeight, Math.max(420, Math.round(originWindow.height - 110))),
    );
  }

  let left: number | undefined;
  let top: number | undefined;
  if (
    originWindow &&
    typeof originWindow.left === 'number' &&
    typeof originWindow.top === 'number'
  ) {
    if (
      dock === 'center' &&
      typeof originWindow.width === 'number' &&
      typeof originWindow.height === 'number'
    ) {
      left = Math.round(originWindow.left + (originWindow.width - width) / 2);
      top = Math.round(originWindow.top + Math.max(48, (originWindow.height - height) / 2));
    } else if (dock === 'right' && typeof originWindow.width === 'number') {
      left = Math.round(originWindow.left + originWindow.width - width - 24);
      top = Math.round(originWindow.top + 84);
    } else {
      left = Math.round(originWindow.left + 24);
      top = Math.round(originWindow.top + 84);
    }
  }

  return { width, height, left, top };
}

export function buildRestoreTargets(
  originalActiveByWindow: ReadonlyMap<number, number>,
  touchedWindows: ReadonlySet<number>,
  excludeWindowId?: number,
): RestoreTarget[] {
  const targets: RestoreTarget[] = [];
  for (const windowId of touchedWindows) {
    if (excludeWindowId !== undefined && windowId === excludeWindowId) continue;
    const tabId = originalActiveByWindow.get(windowId);
    if (typeof tabId === 'number') {
      targets.push({ windowId, tabId });
    }
  }
  return targets;
}

export function getOverlayDockAlignment(dock: PeekDockMode): 'center' | 'flex-start' | 'flex-end' {
  if (dock === 'center') return 'center';
  return dock === 'right' ? 'flex-end' : 'flex-start';
}

export function computePeekOverlayWidth(
  isGroupedView: boolean,
  groupLayout: GroupLayoutMode,
  panelSize: PanelSizeMode,
): string {
  if (isGroupedView && groupLayout === 'sidebar') {
    if (panelSize === 'compact') return '520px';
    if (panelSize === 'wide') return '640px';
    return '580px';
  }
  if (panelSize === 'compact') return '440px';
  if (panelSize === 'wide') return '540px';
  return '480px';
}

export function hasPointerMovedBeyondThreshold(
  origin: { x: number; y: number },
  current: { x: number; y: number },
  thresholdPx = 10,
): boolean {
  return Math.hypot(current.x - origin.x, current.y - origin.y) >= thresholdPx;
}

export interface GhostDepthProfile {
  backdropOpacity: number;
  chromeOpacity: number;
  inactiveRowOpacity: number;
  activeRowOpacity: number;
}

export function getGhostDepthProfile(depth: PeekGhostDepthMode): GhostDepthProfile {
  switch (depth) {
    case 'gentle':
      return {
        backdropOpacity: 0.34,
        chromeOpacity: 0.42,
        inactiveRowOpacity: 0.38,
        activeRowOpacity: 1,
      };
    case 'invisible':
      return {
        backdropOpacity: 0.01,
        chromeOpacity: 0.02,
        inactiveRowOpacity: 0.02,
        activeRowOpacity: 0.22,
      };
    case 'deep':
    default:
      return {
        backdropOpacity: 0.06,
        chromeOpacity: 0.12,
        inactiveRowOpacity: 0.1,
        activeRowOpacity: 0.94,
      };
  }
}

export function buildGhostStyleVars(
  durationMs: number,
  depth: PeekGhostDepthMode,
): Record<string, string> {
  const profile = getGhostDepthProfile(depth);
  return {
    '--et-ghost-duration': `${Math.max(400, Math.round(durationMs))}ms`,
    '--et-ghost-backdrop-opacity': String(profile.backdropOpacity),
    '--et-ghost-chrome-opacity': String(profile.chromeOpacity),
    '--et-ghost-row-opacity': String(profile.inactiveRowOpacity),
    '--et-ghost-active-opacity': String(profile.activeRowOpacity),
  };
}

export interface PersistedOverlayPeekSession {
  originWindowId: number;
  originTabId: number;
  currentTabId: number;
}

export function parsePersistedOverlayPeekSession(raw: unknown): PersistedOverlayPeekSession | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const { originWindowId, originTabId, currentTabId } = obj;
  if (
    typeof originWindowId !== 'number' ||
    typeof originTabId !== 'number' ||
    typeof currentTabId !== 'number' ||
    !Number.isFinite(originWindowId) ||
    !Number.isFinite(originTabId) ||
    !Number.isFinite(currentTabId)
  ) {
    return null;
  }
  return {
    originWindowId: Math.trunc(originWindowId),
    originTabId: Math.trunc(originTabId),
    currentTabId: Math.trunc(currentTabId),
  };
}

export type TimeoutResult<T> = { timedOut: false; value: T } | { timedOut: true };

export function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<TimeoutResult<T>> {
  return new Promise<TimeoutResult<T>>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ timedOut: true });
      }
    }, timeoutMs);

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ timedOut: false, value });
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function classifyRuntimeSendError(
  rawMessage: string | undefined,
): 'no-receiver' | 'access-denied' | 'other' {
  const msg = (rawMessage ?? '').toLowerCase();
  if (
    msg.includes('receiving end does not exist') ||
    msg.includes('could not establish connection') ||
    msg.includes('message port closed before a response was received')
  ) {
    return 'no-receiver';
  }
  if (
    msg.includes('cannot access') ||
    msg.includes('showing error page') ||
    msg.includes('extensions gallery')
  ) {
    return 'access-denied';
  }
  return 'other';
}

export function classifyExecuteScriptError(
  err: unknown,
): 'access-denied' | 'tab-gone' | 'other' {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const msg = raw.toLowerCase();
  if (msg.includes('no tab with id') || msg.includes('tab not found')) {
    return 'tab-gone';
  }
  if (
    msg.includes('cannot access') ||
    msg.includes('showing error page') ||
    msg.includes('extensions gallery') ||
    msg.includes('chrome-extension://') ||
    msg.includes('cannot be scripted') ||
    msg.includes('blocked')
  ) {
    return 'access-denied';
  }
  return 'other';
}
