import { it, expect } from 'vitest';
import { DEFAULT } from '../src/engine/model';
import { investigate } from '../src/engine/watershed';
const options = { maxFootprint: 2500, maxCapacity: 600, stormMultiplier: 1.25, targetCell: 300 };
it('screens both storms for local peak depth while excluding the protected cell', () => {
  const reports: number[][] = [];
  const result = investigate({ ...DEFAULT, duration: 300 }, options, (done, count) =>
    reports.push([done, count]),
  );
  const n = result.candidates.length;
  expect(reports).toEqual(Array.from({ length: n + 1 }, (_, i) => [i, n]));
  expect(result.candidates.length).toBeGreaterThan(0);
  for (const c of result.candidates) {
    expect(c.footprint).not.toContain(300);
    expect(c.worstBenefit).toBe(
      Math.min(...c.runs.map((r, i) => result.baseline[i].targetDepth! - r.targetDepth!)),
    );
  }
  expect(result.recommended?.worstBenefit ?? 0).toBe(
    Math.max(0, ...result.candidates.filter((c) => !c.riskTransfer).map((c) => c.worstBenefit)),
  );
  expect(() => investigate(DEFAULT, { ...options, targetCell: 9999 })).toThrow();
});
