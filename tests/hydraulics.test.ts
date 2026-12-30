import { describe, expect, it } from 'vitest';
import { DEFAULT, simulate, validateScenario, makeIntervention } from '../src/engine/model';
import { createRouter, faceFlux } from '../src/engine/hydraulics';

describe('local inertia kernel', () => {
  it.each([0.5, 0.1])('preserves the SWASHES lake at rest, level %s m', (level) => {
    const size = 50,
      dx = 25 / size;
    const z = Array.from({ length: size ** 2 }, (_, i) =>
      Math.max(0, 0.2 - 0.05 * (((i % size) + 0.5) * dx - 10) ** 2),
    );
    const v = Float64Array.from(z, (b) => Math.max(0, level - b) * dx ** 2);
    const start = v.slice();
    const router = createRouter(size, dx, z, 0.05, false);
    for (let j = 0; j < 200; j++) expect(router.advance(v, 0.1)).toBe(0);
    expect(Math.max(...v.map((x, i) => Math.abs(x - start[i]) / dx ** 2))).toBeLessThan(1e-12);
  });
  it('retains exact normal flow for a wide uniform channel', () => {
    const h = 0.2,
      slope = 0.001,
      n = 0.04,
      q = (h ** (5 / 3) * Math.sqrt(slope)) / n;
    expect(faceFlux(q, h, slope, n ** 2, 1)).toBeCloseTo(q, 13);
  });
  it('blocks a dry ridge and permits overtopping', () => {
    const size = 12,
      z = Array.from({ length: size ** 2 }, (_, i) => (i % size === 6 ? 0.4 : 0));
    for (const level of [0.2, 0.6]) {
      const v = Float64Array.from(z, (_, i) => (i % size < 6 ? level : 0));
      const router = createRouter(size, 1, z, 0.05, false);
      for (let j = 0; j < 100; j++) router.advance(v, 0.1);
      expect(v.every((x) => x >= 0)).toBe(true);
      expect(v[8] > 0).toBe(level > 0.4);
      expect(v.reduce((a, b) => a + b, 0)).toBeCloseTo(72 * level, 10);
    }
  });
  it('integrates a decaying Horton capacity exactly under sustained excess rain', () => {
    const r = simulate({
      ...DEFAULT,
      terrain: 'flat',
      boundary: 'closed',
      horton: { initial: 30, decay: 2 },
    });
    expect(r.frames.at(-1)!.infiltrated).toBeCloseTo((5 + (25 * (1 - Math.exp(-2))) / 2) * 57.6, 7);
  });
  it('integrates six-bin rainfall across adaptive steps and retains per-cell peaks', () => {
    const r = simulate({
      ...DEFAULT,
      duration: 420,
      profile: 'custom',
      infiltration: 0,
      cellSize: 5,
    });
    const expected = (DEFAULT.customRain.reduce((a, b) => a + b) * 70 * 25 * 576) / 3600000;
    expect(r.frames.at(-1)!.rainfall).toBeCloseTo(expected, 9);
    expect(r.frames.map((f) => f.time)).toEqual([0, 60, 120, 180, 240, 300, 360, 420]);
    expect(Math.max(...r.peakDepths)).toBe(r.maxDepth);
    expect(r.peakDepths.every((d, i) => r.frames.every((f) => f.depths[i] <= d))).toBe(true);
    expect(r.diagnostics.minimumStepSeconds).toBeLessThan(10);
  });
  it('routes spatial rainfall and land-cover inputs, rejects invalid rasters', () => {
    const spatial = {
      source: 'test',
      rainFactor: Array.from({ length: 576 }, (_, i) => (i % 2 ? 0 : 1)),
      impervious: Array(576).fill(1),
      roughness: Array(576).fill(0.04),
    };
    const r = simulate({ ...DEFAULT, spatial, boundary: 'closed' });
    expect(r.frames.at(-1)!.rainfall).toBeCloseTo(1728, 8);
    expect(r.frames.at(-1)!.infiltrated).toBe(0);
    expect(() =>
      validateScenario({ ...DEFAULT, spatial: { ...spatial, rainFactor: [0] } }),
    ).toThrow();
    expect(() => validateScenario({ ...DEFAULT, roughness: 0 })).toThrow();
    expect(() => validateScenario({ ...DEFAULT, horton: { initial: 3, decay: 1 } })).toThrow();
  });
  it('releases storage to the surface after capture', () => {
    const s = { ...DEFAULT, duration: 60 };
    const basin = { ...makeIntervention(s, 420, 'detention'), outlet: 0.01 };
    const r = simulate({ ...s, interventions: [basin] });
    expect(r.frames.at(-1)!.depths[420]).toBeGreaterThan(0);
    expect(Math.abs(r.frames.at(-1)!.residual)).toBeLessThan(1e-7);
  });
});

it('changes the actual capture footprint and rejects fractional radii', () => {
  const base = {
    ...DEFAULT,
    terrain: 'flat' as const,
    infiltration: 0,
    boundary: 'closed' as const,
    duration: 60,
  };
  const tank = makeIntervention(base, 300, 'detention');
  const volume = (radius: number) =>
    simulate({ ...base, interventions: [{ ...tank, radius }] }).frames.at(-1)!.detention;
  expect(volume(2)).toBeGreaterThan(volume(0));
  expect(() => volume(1.5)).toThrow();
});
