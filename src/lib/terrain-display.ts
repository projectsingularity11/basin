import { terrain, type Scenario } from '@/engine/model';
/** Fit the observed range to at most one quarter of the horizontal span. */
export function terrainHeightScale(s: Scenario) {
  const z = terrain(s),
    range = Math.max(...z) - Math.min(...z);
  return range === 0 ? 1 : Math.min(30, (s.size * 0.25 * s.cellSize) / range);
}
