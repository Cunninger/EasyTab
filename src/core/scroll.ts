export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}

const EPSILON = 1;

export function canElementScrollInDirection(
  metrics: ScrollMetrics,
  deltaX: number,
  deltaY: number,
): boolean {
  if (Math.abs(deltaY) >= Math.abs(deltaX) && deltaY !== 0) {
    if (metrics.scrollHeight - metrics.clientHeight <= EPSILON) return false;
    if (deltaY < 0) return metrics.scrollTop > 0;
    return metrics.scrollTop + metrics.clientHeight < metrics.scrollHeight - EPSILON;
  }

  if (deltaX !== 0) {
    if (metrics.scrollWidth - metrics.clientWidth <= EPSILON) return false;
    if (deltaX < 0) return metrics.scrollLeft > 0;
    return metrics.scrollLeft + metrics.clientWidth < metrics.scrollWidth - EPSILON;
  }

  return false;
}

export function hasScrollableOverflow(metrics: ScrollMetrics): boolean {
  return (
    metrics.scrollHeight - metrics.clientHeight > EPSILON ||
    metrics.scrollWidth - metrics.clientWidth > EPSILON
  );
}
