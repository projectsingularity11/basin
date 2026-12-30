import data from '../../data/library-3dep.json';
import type { GeographicTerrain } from './contracts';
import { gridBounds } from './grid';
import proj4 from 'proj4';

const sourceUrl =
  'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/TX_Houston_B24/TIFF/USGS_1M_15_x25y333_TX_Houston_B24.tif';
export const widths = Object.keys(data.elevations).map(Number);
export function pilotTerrain(side: number): GeographicTerrain {
  const center = data.center as [number, number];
  const { bounds, extent } = gridBounds(...center, side);
  const elevations = data.elevations[String(side) as keyof typeof data.elevations];
  if (!elevations) throw Error('Unknown library extent');
  return {
    center,
    bounds,
    projectedBounds: extent,
    elevations: [...elevations],
    size: 32,
    cellSize: side / 32,
    name: 'Barbara Bush Branch Library',
    crs: 'EPSG:32615',
    provenance: {
      provider: 'USGS',
      dataset: '3DEP · TX Houston B24 · x25y333',
      sourceUrl,
      units: 'm',
      retrievedAt: data.retrievedAt,
      verticalDatum: 'NAVD88, GEOID18 per TX Houston B24 work unit 300804. Verify local control.',
      resolution:
        '1 m bare earth averaged to ' +
        side / 32 +
        ' m model cells. Shading uses finer source relief.',
      processing:
        'NAD83 UTM 15N to WGS84 UTM 15N, area averages, north first. Source SHA-256 ' + data.sha256,
      license: 'USGS public domain',
      limitations:
        'Approximate library center. No pipes, buildings, surveyed thresholds, upstream inflows or creek stage. Modern terrain cannot reconstruct Harvey. Vertical accuracy at the site is unverified.',
    },
  };
}
export function pilotTexture(g?: GeographicTerrain) {
  if (!g || g.provenance.sourceUrl !== sourceUrl || g.size !== 32) return;
  const side = g.size * g.cellSize;
  if (
    widths.includes(side) &&
    g.center.every((v, i) => v === data.center[i]) &&
    g.elevations.every(
      (v, i) => v === data.elevations[String(side) as keyof typeof data.elevations][i],
    )
  )
    return '/pilot/' + side + '.webp';
}
export function cellCenter(g: GeographicTerrain, cell: number) {
  const { projection } = gridBounds(...g.center, g.cellSize * g.size);
  return proj4(projection, 'EPSG:4326', [
    g.projectedBounds[0] + ((cell % g.size) + 0.5) * g.cellSize,
    g.projectedBounds[3] - (Math.floor(cell / g.size) + 0.5) * g.cellSize,
  ]);
}
