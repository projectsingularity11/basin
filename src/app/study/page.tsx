'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import Terrain from '@/components/terrain-view';
import { ResearchScene } from '@/components/research-scene';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useBasin, download } from '@/components/provider';
import { parseRainCsv, type RainSeries } from '@/engine/rainfall';
import { validateScenario, type Scenario } from '@/engine/model';
import type { Investigation, StudyOptions } from '@/engine/watershed';
import proj4 from 'proj4';
import { gridBounds } from '@/lib/geo/grid';

const STORAGE = 'basin-investigation-v1';
export default function Study() {
  return (
    <Suspense fallback={<main id="main">Loading study…</main>}>
      <StudyWorkspace />
    </Suspense>
  );
}
function StudyWorkspace() {
  const params = useSearchParams();
  const { scenario, setScenario, setRun } = useBasin();
  const [target, setTarget] = useState(params.get('target') ?? '');
  const [result, setResult] = useState<Investigation | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [footprint, setFootprint] = useState(Math.ceil(25 * scenario.cellSize ** 2)),
    [capacity, setCapacity] = useState(600);
  const [multiplier, setMultiplier] = useState(1.25),
    [cost, setCost] = useState(''),
    [budget, setBudget] = useState('');
  const [includePermeable, setIncludePermeable] = useState(true);
  const [patchInfiltration, setPatchInfiltration] = useState(40);
  const [rain, setRain] = useState<RainSeries | null>(null),
    [rainSource, setRainSource] = useState(''),
    [notice, setNotice] = useState('');
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
  const worker = useRef<Worker | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function run(input: Scenario, options: StudyOptions) {
    worker.current?.terminate();
    setProgress(null);
    setBusy(true);
    setError('');
    setResult(null);
    setNotice('');
    const task = new Worker(new URL('../../workers/investigation.ts', import.meta.url));
    worker.current = task;
    task.onmessage = (
      e: MessageEvent<{
        result?: Investigation;
        error?: string;
        progress?: { completed: number; total: number };
      }>,
    ) => {
      if (task !== worker.current) return;
      if (e.data.progress) {
        setProgress(e.data.progress);
        return;
      }
      setBusy(false);
      setResult(e.data.result ?? null);
      setError(e.data.error ?? '');
      task.terminate();
    };
    task.onerror = () => {
      if (task !== worker.current) return;
      setBusy(false);
      setError('The analysis worker stopped unexpectedly.');
      task.terminate();
    };
    task.postMessage({ scenario: input, options });
  }
  function restore(serialized: string) {
    try {
      const saved: Investigation = JSON.parse(serialized);
      if (!saved.options) throw Error('Invalid investigation file.');
      run(validateScenario(saved.scenario), saved.options);
    } catch {
      setError('The saved investigation could not be opened.');
    }
  }
  function siteLocation(value: Investigation, cell: number) {
    const g = value.scenario.geographic;
    if (!g) return null;
    const { projection } = gridBounds(...g.center, g.cellSize * g.size);
    const [lon, lat] = proj4(projection, 'EPSG:4326', [
      g.projectedBounds[0] + ((cell % g.size) + 0.5) * g.cellSize,
      g.projectedBounds[3] - (Math.floor(cell / g.size) + 0.5) * g.cellSize,
    ]);
    return { lon: lon.toFixed(6), lat: lat.toFixed(6) };
  }
  const recommendedLocation = result?.recommended
    ? siteLocation(result, result.recommended.cell)
    : null;
  function geojson(value: Investigation) {
    const g = value.scenario.geographic;
    if (!g) return;
    const crs = gridBounds(...g.center, g.cellSize * g.size).projection;
    const coordinate = (index: number, dx: number, dy: number) =>
      proj4(crs, 'EPSG:4326', [
        g.projectedBounds[0] + ((index % g.size) + dx) * g.cellSize,
        g.projectedBounds[3] - (Math.floor(index / g.size) + dy) * g.cellSize,
      ]);
    const features = Array.from(
      new Set([
        ...value.grid.catchment,
        ...value.candidates.flatMap((c) => c.footprint),
        ...(value.options.targetCell === undefined ? [] : [value.options.targetCell]),
      ]),
    ).map((index) => ({
      type: 'Feature',
      properties: {
        index,
        catchment: value.grid.catchment.includes(index),
        target: index === value.options.targetCell,
        recommended_footprint: value.recommended?.footprint.includes(index) ?? false,
        tested_center: value.candidates.some((c) => c.cell === index),
        area_m2: value.grid.accumulation[index],
        outlet: index === value.grid.outlet,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [0, 1],
            [1, 1],
            [1, 0],
            [0, 0],
          ].map(([x, y]) => coordinate(index, x, y)),
        ],
      },
    }));
    download('basin-catchment.geojson', {
      type: 'FeatureCollection',
      features,
      model: value.model,
      source: g.provenance,
    });
  }
  return (
    <main id="main">
      <ResearchScene
        species="whale"
        title={['Find', 'sites']}
        image="/research/siting.webp"
        caption="BASIN screening example · Spring, Texas"
        description="Test where storing water or helping it soak into the ground could reduce flooding."
        action="Set study limits"
        back="/journeys"
      />
      <div className="content-width study-layout">
        <form
          className="optimization-controls study-controls"
          onChange={() => {
            if (result) setResult(null);
          }}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              rain
                ? {
                    ...scenario,
                    rainSeries: rain,
                    duration: rain.stepMinutes * rain.rates.length * 60,
                  }
                : scenario,
              {
                targetCell: target === '' ? undefined : Number(target),
                includePermeable,
                patchInfiltration,
                maxFootprint: footprint,
                maxCapacity: capacity,
                stormMultiplier: multiplier,
                unitCost: cost === '' ? undefined : Number(cost),
                budget: cost === '' || budget === '' ? undefined : Number(budget),
              },
            );
          }}
        >
          <fieldset disabled={busy}>
            <h2>{scenario.name}</h2>
            <p>
              {scenario.geographic?.provenance.dataset ?? 'Synthetic demonstration'} ·{' '}
              {scenario.cellSize} m cells
            </p>
            <Link className="text-link" href="/earth">
              Change study area ↗
            </Link>
            <label className="field">
              What should we reduce?
              <select
                value={target === '' ? 'boundary' : 'local'}
                onChange={(e) =>
                  setTarget(
                    e.target.value === 'local'
                      ? String(Math.floor(scenario.size / 2) * (scenario.size + 1))
                      : '',
                  )
                }
              >
                <option value="boundary">Peak flow leaving the area</option>
                <option value="local">Greatest water depth at a spot</option>
              </select>
            </label>
            {target !== '' && (
              <label className="field">
                Protected cell
                <input
                  type="number"
                  min={0}
                  max={scenario.size ** 2 - 1}
                  required
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </label>
            )}
            <label className="field">
              Space available (m²)
              <input
                type="number"
                min={1}
                required
                value={footprint}
                onChange={(e) => setFootprint(+e.target.value)}
              />
            </label>
            <label className="field">
              Maximum tested storage (m³)
              <input
                type="number"
                min={1}
                max={5000}
                required
                value={capacity}
                onChange={(e) => setCapacity(+e.target.value)}
              />
            </label>
            <label className="field">
              Second storm intensity (times the first)
              <input
                type="number"
                min={1}
                max={2}
                step=".05"
                required
                value={multiplier}
                onChange={(e) => setMultiplier(+e.target.value)}
              />
            </label>
            <label className="field">
              Assumed unit cost per m³ (optional)
              <input type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} />
            </label>
            <label className="field">
              Budget in the same currency (optional)
              <input
                type="number"
                min={0}
                value={budget}
                disabled={cost === ''}
                onChange={(e) => setBudget(e.target.value)}
              />
            </label>
            <label className="study-check">
              <input
                type="checkbox"
                checked={includePermeable}
                disabled={cost !== '' && budget !== ''}
                onChange={(e) => setIncludePermeable(e.target.checked)}
              />
              Test permeable surfaces too
            </label>
            {cost !== '' && budget !== '' ? (
              <p>The budget applies to basins. Clear it to compare unpriced permeable surfaces.</p>
            ) : (
              includePermeable && (
                <label className="field">
                  New surface infiltration (mm/h)
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={patchInfiltration}
                    onChange={(e) => setPatchInfiltration(+e.target.value)}
                    required
                  />
                </label>
              )
            )}
            <details>
              <summary>Use a rainfall CSV</summary>
              <p>
                Use minute,rate_mm_h with equal intervals beginning at minute 0. Limit each event to
                120 minutes.
              </p>
              <label className="field">
                Rainfall source or citation
                <input
                  value={rainSource}
                  onChange={(e) => {
                    setRainSource(e.target.value);
                    setRain(null);
                  }}
                  maxLength={450}
                />
              </label>
              <label className="field">
                Rainfall CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={!rainSource.trim()}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      if (f.size > 32000) throw Error('Rainfall CSV exceeds 32 KB.');
                      setRain(parseRainCsv(await f.text(), rainSource));
                      setError('');
                    } catch (err) {
                      setRain(null);
                      setError((err as Error).message);
                    }
                  }}
                />
              </label>
              {rain && (
                <button type="button" className="text-button" onClick={() => setRain(null)}>
                  Remove loaded rainfall
                </button>
              )}
            </details>
          </fieldset>
          <button className="button primary" disabled={busy}>
            {busy ? 'Running storm analysis…' : 'Run watershed study'}
          </button>
          {busy && (
            <button
              type="button"
              className="button"
              onClick={() => {
                worker.current?.terminate();
                worker.current = null;
                setBusy(false);
              }}
            >
              Cancel
            </button>
          )}
          <div className="button-row">
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => restore(localStorage.getItem(STORAGE) ?? '')}
            >
              Reopen saved study
            </button>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => file.current?.click()}
            >
              Import study
            </button>
          </div>
          <input
            ref={file}
            type="file"
            hidden
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f && f.size < 10000000) restore(await f.text());
              else if (f) setError('Study files must be smaller than 10 MB.');
              e.target.value = '';
            }}
          />
        </form>
        <section aria-label="Study results">
          {notice && <p role="status">{notice}</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {!result && (
            <>
              <h2>
                {busy
                  ? progress
                    ? `${progress.completed} of ${progress.total} designs tested`
                    : 'Running both storms without changes…'
                  : 'Where should water levels fall?'}
              </h2>
              <p>
                {target === ''
                  ? 'Select a spot on the terrain to protect it. Leave it blank to reduce the peak flow leaving the area.'
                  : 'Cell ' +
                    target +
                    ' is your target. We’ll test designs that leave this spot clear.'}
              </p>
              <div className="analysis-surface">
                <Terrain
                  scenario={{ ...scenario, interventions: [] }}
                  selected={target === '' ? undefined : +target}
                  onSelect={(i) => {
                    if (!busy) setTarget(String(i));
                  }}
                />
              </div>
              <p>
                Exaggerated relief · {scenario.cellSize} m cells · {scenario.duration / 60} min ·{' '}
                {scenario.rainSeries?.source ??
                  (scenario.profile === 'custom'
                    ? 'Custom rainfall'
                    : scenario.rain + ' mm/h ' + scenario.profile)}{' '}
                · {scenario.boundary} edges
              </p>
              <p>
                Screen up to 12 locations. Each detention footprint intercepts surface water until
                storage fills. Permeable areas increase local infiltration. Both assume ideal access
                to water within the footprint.
              </p>
              <Link className="text-link" href="/lab">
                Edit storm and terrain ↗
              </Link>
            </>
          )}
          {result && (
            <>
              <h2>{result.scenario.name}</h2>
              <p>
                {result.model} · {result.scenario.rainSeries?.source ?? 'User-configured rainfall'}{' '}
                · {result.baselineInputs[0].duration / 60} minutes
              </p>
              <p>
                {result.grid.catchment.length} cells drain to boundary cell {result.grid.outlet}.{' '}
                {result.evaluatedRuns} simulations evaluated.
              </p>
              <div className="study-evidence">
                <svg
                  className="study-grid"
                  viewBox={`0 0 ${result.scenario.size} ${result.scenario.size}`}
                  role="img"
                  aria-label="Drainage screening grid with the largest catchment and candidate sites highlighted"
                >
                  {result.grid.receiver.map((_, i) => (
                    <rect
                      key={i}
                      x={i % result.scenario.size}
                      y={Math.floor(i / result.scenario.size)}
                      width=".94"
                      height=".94"
                      fill={
                        i === result.recommended?.cell
                          ? '#ffffff'
                          : i === result.options.targetCell
                            ? '#fe7bae'
                            : i === result.grid.outlet
                              ? '#fff5a5'
                              : result.candidates.some((c) => c.cell === i)
                                ? '#f3bd8f'
                                : result.grid.outlets[i] === result.grid.outlet
                                  ? '#67cdd9'
                                  : '#203f51'
                      }
                    />
                  ))}
                </svg>
                <div className="study-evidence-notes">
                  <p>
                    Blue shows the largest catchment, orange shows tested sites, yellow marks its
                    outlet, pink marks a protected cell, and white marks the highest ranked design
                    that passed the checks.
                  </p>
                  <h3>Detention tradeoffs</h3>
                  <p className="comparison-status">
                    {result.recommended
                      ? result.options.targetCell !== undefined &&
                        result.recommended.worstBenefit < 0.001
                        ? 'The leading design reduced peak depth by less than 1 mm in at least one storm. This difference is too small to support a site decision.'
                        : `Best tested option · ${result.recommended.intervention.kind === 'detention' ? 'Detention basin' : 'Permeable surface'} at cell ${result.recommended.cell}. Minimum modeled reduction across the two storms was ${result.options.targetCell === undefined ? result.recommended.worstBenefit.toPrecision(3) + ' m³/s at the boundary' : (1000 * result.recommended.worstBenefit).toPrecision(3) + ' mm at cell ' + result.options.targetCell}.`
                      : 'No tested option improved both storms and passed the risk transfer check.'}
                  </p>
                  <p>
                    {result.candidates.filter((c) => c.riskTransfer).length} designs raised a cell
                    peak or total peak outflow beyond numerical tolerances. Check local drainage and
                    land access before site decisions.
                  </p>
                  {result.options.targetCell !== undefined && (
                    <p>
                      Cell {result.options.targetCell} baseline peaks ·{' '}
                      {result.baseline.map((r) => (r.targetDepth! * 1000).toFixed(1)).join(' / ')}{' '}
                      mm.
                    </p>
                  )}
                  <p>
                    Conceptual screening only. Values in millimeters describe model output. Field
                    accuracy is unknown.
                  </p>
                  {recommendedLocation && (
                    <p>
                      <a
                        className="text-link"
                        href={`https://www.openstreetmap.org/?mlat=${recommendedLocation.lat}&mlon=${recommendedLocation.lon}#map=17/${recommendedLocation.lat}/${recommendedLocation.lon}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View the modeled location ↗
                      </a>
                    </p>
                  )}
                  <p>
                    Baseline peak discharge:{' '}
                    {result.baseline.map((r) => r.peakDischarge.toFixed(3)).join(' / ')} m³/s. The
                    table shows alternatives that trade storage against the weaker benefit across
                    both storms.
                  </p>
                  {result.recommended && (
                    <p>
                      About {(result.recommended.contributingArea / 10000).toFixed(2)} hectares of
                      this grid drain toward the treatment footprint. BASIN counts each contributing
                      cell once and checks both storms for increases elsewhere.
                    </p>
                  )}
                </div>
              </div>
              {result.pareto.length === 0 ? (
                <p>
                  No sites passed the selected constraints. Check the treatment area and budget.
                </p>
              ) : (
                <div className="table-wrap" tabIndex={0}>
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Site and treatment</th>
                        <th>Storage (m³)</th>
                        <th>Footprint (m²)</th>
                        <th>Peak reduction (m³/s)</th>
                        {result.options.targetCell !== undefined && <th>Target reduction (mm)</th>}
                        <th>Largest cell peak rise (mm)</th>
                        <th>Assumed cost</th>
                        <th>Inspect</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.pareto.map((c) => (
                        <tr key={c.cell + ':' + c.intervention.kind + ':' + c.capacity}>
                          <td>
                            {c.cell} ·{' '}
                            {c.intervention.kind === 'detention' ? 'Basin' : 'Permeable surface'}
                          </td>
                          <td>{c.intervention.kind === 'detention' ? c.capacity : '—'}</td>
                          <td>{Number(c.footprintArea.toFixed(1))}</td>
                          <td>{c.peakReduction.map((v) => v.toFixed(3)).join(' / ')}</td>
                          {result.options.targetCell !== undefined && (
                            <td>
                              {c.runs
                                .map((r, i) =>
                                  (
                                    (result.baseline[i].targetDepth! - r.targetDepth!) *
                                    1000
                                  ).toPrecision(3),
                                )
                                .join(' / ')}
                            </td>
                          )}
                          <td>
                            {(
                              Math.max(...c.runs.map((r) => r.maxDepthIncrease)) * 1000
                            ).toPrecision(2)}
                            {c.riskTransfer ? ' · Review' : ''}
                          </td>
                          <td>{c.cost?.toFixed(0) ?? 'Unpriced'}</td>
                          <td>
                            <Link
                              href="/lab"
                              onClick={() => {
                                setScenario({
                                  ...result.baselineInputs[0],
                                  interventions: [c.intervention],
                                });
                                setRun(null);
                              }}
                            >
                              In lab ↗
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <details className="study-limits">
                <summary>What to check before using these results</summary>
                <ul>
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </details>
              <div className="button-row">
                <button
                  className="button"
                  onClick={() => {
                    try {
                      localStorage.setItem(STORAGE, JSON.stringify(result));
                      setError('');
                      setNotice('Study saved on this device.');
                    } catch {
                      setError('Browser storage is full. Export this study instead.');
                    }
                  }}
                >
                  Save on this device
                </button>
                <button
                  className="button"
                  onClick={() => download('basin-investigation.json', result)}
                >
                  Export investigation
                </button>
                <button
                  className="button"
                  onClick={() => {
                    const rows = ['scenario,storm,seconds,boundary_discharge_m3_s'];
                    const append = (label: string, runs: typeof result.baseline) =>
                      runs.forEach((r, i) =>
                        r.hydrograph.forEach((h) =>
                          rows.push([label, i + 1, h.seconds, h.discharge].join(',')),
                        ),
                      );
                    append('baseline', result.baseline);
                    result.candidates.forEach((c) =>
                      append('cell-' + c.cell + '-storage-' + c.capacity, c.runs),
                    );
                    const url = URL.createObjectURL(
                      new Blob([rows.join('\n')], { type: 'text/csv' }),
                    );
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'basin-hydrographs.csv';
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  Export hydrographs CSV
                </button>
                {result.scenario.geographic && (
                  <button className="button" onClick={() => geojson(result)}>
                    Export catchment GeoJSON
                  </button>
                )}
                <Link href="/methodology" className="text-link">
                  Methods ↗
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
