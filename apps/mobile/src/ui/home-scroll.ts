export const homeCardOverlap = 20;
const compactCardGap = 12;

export function getHomeScrollMetrics(
  viewportHeight: number,
  heroHeight: number,
) {
  const collapseDistance = Math.max(
    0,
    heroHeight - homeCardOverlap - compactCardGap,
  );

  return {
    collapseDistance,
    minContentHeight: viewportHeight + collapseDistance,
  };
}
