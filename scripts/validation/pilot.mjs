// Run with Node from the project root, using the same transformations as Vitest.
import { createServer } from 'vite';
import { writeFile } from 'node:fs/promises';
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { DEFAULT } = await server.ssrLoadModule('/src/engine/model.ts');
  const { investigate } = await server.ssrLoadModule('/src/engine/watershed.ts');
  const { pilotTerrain } = await server.ssrLoadModule('/src/lib/geo/pilot.ts');
  const geographic = pilotTerrain(480);
  const options = {
    maxFootprint: 5625,
    maxCapacity: 600,
    stormMultiplier: 1.25,
    targetCell: 528,
    includePermeable: true,
    patchInfiltration: 40,
  };
  const csv = [
    'manning_n,infiltration_mm_h,center,kind,capacity_m3,flagged,selected,base60_m,base75_m,modified60_m,modified75_m,max_increase60_m,max_increase75_m,edge_benefit60_m3s,edge_benefit75_m3s',
  ];
  for (const [roughness, infiltration] of [
    [0.05, 5],
    [0.03, 5],
    [0.08, 5],
    [0.05, 0],
    [0.05, 15],
  ]) {
    const study = investigate(
      { ...DEFAULT, geographic, size: 32, cellSize: 15, roughness, infiltration },
      options,
    );
    for (const c of study.candidates)
      csv.push(
        [
          roughness,
          infiltration,
          c.cell,
          c.intervention.kind,
          c.capacity,
          c.riskTransfer,
          c === study.recommended,
          ...study.baseline.map((r) => r.targetDepth),
          ...c.runs.map((r) => r.targetDepth),
          ...c.runs.map((r) => r.maxDepthIncrease),
          ...c.peakReduction,
        ].join(','),
      );
    console.log({
      roughness,
      infiltration,
      runs: study.evaluatedRuns,
      flagged: study.candidates.filter((c) => c.riskTransfer).length,
      selected: study.recommended?.cell,
      benefit: study.recommended?.worstBenefit,
    });
  }
  await writeFile('docs/validation/pilot.csv', csv.join('\n') + '\n');
} finally {
  await server.close();
}
