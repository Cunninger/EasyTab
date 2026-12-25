import type { GroupLayoutMode, PanelSizeMode } from './types';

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

export interface PeekBoundsOptions {
  isGroupedView: boolean;
  groupLayout: GroupLayoutMode;
  panelSize: PanelSizeMode;
}

export interface RestoreTarget {
  windowId: number;
  tabId: number;
}

export function computePeekWindowBounds(
  originWindow: WindowRectInput | null | undefined,
  options: PeekBoundsOptions,
): PeekWindowBounds {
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
    height = Math.max(420, Math.min(desiredHeight, Math.max(420, Math.round(originWindow.height - 110))));
  }

  let left: number | undefined;
  let top: number | undefined;
  if (
    originWindow &&
    typeof originWindow.left === 'number' &&
    typeof originWindow.top === 'number'
  ) {
    left = Math.round(originWindow.left + 24);
    top = Math.round(originWindow.top + 84);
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
