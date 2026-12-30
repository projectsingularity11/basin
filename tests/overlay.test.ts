import { it, expect } from 'vitest';
import { DEFAULT, makeIntervention } from '../src/engine/model';
import { pilotTerrain, widths, cellCenter } from '../src/lib/geo/pilot';
import { locateCell, cellPolygons, depthLayer } from '../src/lib/geo/overlay';

it('maps the first, last and protected cell back onto each projected pilot grid', () => {
  for (const width of widths) {
    const g = pilotTerrain(width);
    for (const i of [0, 31, 32, 528, 992, 1023]) {
      const coordinate = cellCenter(g, i);
      expect(coordinate).toHaveLength(2);
      const [lon, lat] = coordinate;
      expect(locateCell(g, [lon, lat])).toBe(i);
    }
    expect(locateCell(g, [g.center[0] + 0.1, g.center[1]])).toBeUndefined();
    const rings = cellPolygons(g);
    expect(rings[0][0]).toEqual(rings[0][4]);
    expect(rings[0][3]).toEqual(rings[1][0]);
    expect(rings[0][1]).toEqual(rings[32][0]);
  }
});
it('draws only the treated cells and keeps exact unscaled values in map features', () => {
  const geographic = pilotTerrain(480);
  const s = { ...DEFAULT, geographic, size: 32, cellSize: 15 };
  const intervention = { ...makeIntervention(s, 0, 'detention', 100), radius: 1 };
  const depths = Array(1024).fill(0);
  depths[528] = 0.417;
  const { features } = depthLayer(
    { ...s, interventions: [intervention] },
    cellPolygons(geographic),
    depths,
    528,
  );
  expect(features.filter((f) => f.properties?.site).map((f) => f.properties?.cell)).toEqual([
    0, 1, 32, 33,
  ]);
  expect(features[528].properties).toEqual({
    cell: 528,
    depth: 0.417,
    site: false,
    selected: true,
  });
});
