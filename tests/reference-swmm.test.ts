import { expect, it } from 'vitest';
import { DEFAULT, simulate } from '../src/engine/model';
import tests from '../docs/validation/swmm.json';

it.each(tests)('matches SWMM closed-plane hydrology — $label', (fixture) => {
  const result = simulate({
    ...DEFAULT,
    terrain: 'flat',
    boundary: 'closed',
    cellSize: 10,
    size: 24,
    duration: 3600,
    infiltration: fixture.infiltrationMmH,
    rainSeries: {
      source: 'Controlled SWMM replication',
      stepMinutes: 60 / fixture.ratesMmH.length,
      rates: fixture.ratesMmH,
    },
  });
  const end = result.frames.at(-1)!;
  const errors = (['rainfall', 'infiltrated', 'surface', 'outflow'] as const).map((key) => {
    const value = (1000 * end[key]) / 57600;
    const difference = Math.abs(value - fixture.swmmMm[key]);
    // SWMM's text continuity report rounds each basin-equivalent depth to 0.001 mm.
    expect(difference, key).toBeLessThanOrEqual(0.00050001);
    return difference;
  });
  console.log(fixture.label, result.modelVersion, {
    maxDifferenceMm: Math.max(...errors),
    residualM3: end.residual,
  });
});
