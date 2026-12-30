import proj4 from 'proj4';
import type { GeographicTerrain } from './contracts';
import { gridBounds } from './grid';
import { patchCells, type Scenario } from '../../engine/model';

function projection(g: GeographicTerrain) {
  return proj4(gridBounds(...g.center, g.size * g.cellSize).projection, 'EPSG:4326');
}
export function locateCell(g: GeographicTerrain, point: [number, number]) {
  const [x, y] = projection(g).inverse(point);
  const i = Math.floor((x - g.projectedBounds[0]) / g.cellSize);
  const j = Math.floor((g.projectedBounds[3] - y) / g.cellSize);
  return i < 0 || j < 0 || i >= g.size || j >= g.size ? undefined : j * g.size + i;
}
export function cellPolygons(g: GeographicTerrain) {
  const { size: n, projectedBounds: extent, cellSize: w } = g;
  const crs = projection(g);
  const nodes = Array.from({ length: (n + 1) ** 2 }, (_, i) =>
    crs.forward([extent[0] + (i % (n + 1)) * w, extent[3] - Math.floor(i / (n + 1)) * w]),
  );
  return g.elevations.map((_, i) => {
    const a = i + Math.floor(i / n),
      b = a + n + 1;
    return [nodes[a], nodes[b], nodes[b + 1], nodes[a + 1], nodes[a]];
  });
}
export function depthLayer(
  s: Scenario,
  polygons: number[][][],
  depths?: number[],
  selected?: number,
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const sites = new Set(s.interventions.flatMap((it) => patchCells(s, it.cell, it.radius)));
  return {
    type: 'FeatureCollection',
    features: polygons.map((ring, i) => ({
      type: 'Feature',
      properties: {
        cell: i,
        depth: depths?.[i] ?? 0,
        site: sites.has(i),
        selected: selected === i,
      },
      geometry: { type: 'Polygon', coordinates: [ring] },
    })),
  };
}
