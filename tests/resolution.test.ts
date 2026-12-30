import { it, expect } from 'vitest';
import { DEFAULT, simulate, validateScenario } from '../src/engine/model';
import { pilotTerrain, widths, cellCenter, pilotTexture } from '../src/lib/geo/pilot';

it('preserves the pilot raster, domain and projected orientation at every scale', () => {
  for (const w of widths) {
    const g = pilotTerrain(w);
    expect(g.elevations.length).toBe(1024);
    expect(g.projectedBounds[2] - g.projectedBounds[0]).toBeCloseTo(w);
    expect(cellCenter(g, 0)[1]).toBeGreaterThan(cellCenter(g, 1023)[1]);
    const s = validateScenario({ ...DEFAULT, size: g.size, cellSize: g.cellSize, geographic: g });
    expect(pilotTexture(s.geographic)).toBe('/pilot/' + w + '.webp');
    const r = simulate(s);
    const last = r.frames.at(-1)!;
    expect(last.rainfall).toBeCloseTo(0.06 * w * w, 6);
    expect(Math.abs(last.residual) / last.rainfall).toBeLessThan(1e-9);
    console.log(
      'library',
      w,
      r.maxDepth,
      r.peakOutflow,
      last.outflow,
      last.residual,
      r.diagnostics.steps,
    );
  }
});
it('measures time and grid sensitivity on a fixed 240 m plane draining through open edges', () => {
  for (const size of [12, 16, 24, 32]) {
    const rates: number[] = [];
    for (const maxStepSeconds of [10, 5, 2.5, 1.25]) {
      const r = simulate({
        ...DEFAULT,
        terrain: 'flat',
        size,
        cellSize: 240 / size,
        maxStepSeconds,
      });
      const end = r.frames.at(-1)!;
      expect(Math.abs(end.residual)).toBeLessThan(1e-6);
      rates.push(r.peakOutflow);
      console.log('plane', size, maxStepSeconds, r.peakOutflow, end.outflow, end.residual);
    }
    expect(Math.abs(rates[3] - rates[2])).toBeLessThan(Math.abs(rates[3] - rates[0]));
  }
});

import { cellPolygons, depthLayer, locateCell } from '../src/lib/geo/overlay';
it('projects every pilot cell to a closed map polygon and selects the matching index', () => {
  const g = pilotTerrain(3220);
  const layer = depthLayer(
    { ...DEFAULT, size: 32, geographic: g },
    cellPolygons(g),
    g.elevations,
    300,
  );
  expect(layer.features[300].properties?.selected).toBe(true);
  expect(locateCell(g, [0, 0])).toBeUndefined();
  for (let i = 0; i < 1024; i++) {
    const ring = layer.features[i].geometry.coordinates[0];
    expect(ring[0]).toEqual(ring.at(-1));
    expect(locateCell(g, cellCenter(g, i) as [number, number])).toBe(i);
  }
});
it('rejects imported grids with inconsistent or invalid georeferencing', () => {
  const g = pilotTerrain(480);
  for (const edit of [
    { center: [222, 40] },
    { crs: 'EPSG:4326' },
    { projectedBounds: [1, 2, 3, 4] },
    { bounds: [0, 1, 2, 3] },
  ]) {
    expect(() =>
      validateScenario({
        ...DEFAULT,
        size: g.size,
        cellSize: g.cellSize,
        geographic: { ...g, ...edit },
      }),
    ).toThrow();
  }
});
