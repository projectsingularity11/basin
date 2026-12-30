'use client';
import { useState } from 'react';
import type { Run } from '@/engine/model';
import Terrain from './terrain-view';

export function DepthComparison({ a, b }: { a: Run; b: Run }) {
  const [mode, setMode] = useState('Change'),
    [split, setSplit] = useState(50),
    [cell, setCell] = useState<number>();
  const n = a.scenario.size;
  const delta = b.peakDepths.map((v, i) => v - a.peakDepths[i]);
  const extent = Math.max(0.001, ...delta.map(Math.abs));
  const increases = delta.filter((d) => d > 1e-6).length;
  const decreases = delta.filter((d) => d < -1e-6).length;
  const layer = (values: number[], diff = false) =>
    values.map((h, i) => {
      const fraction = Math.min(1, Math.sqrt(Math.abs(h) / (diff ? extent : 0.25)));
      return (
        <rect
          key={i}
          x={i % n}
          y={Math.floor(i / n)}
          width={1}
          height={1}
          fill={diff && h > 0 ? '#ff9669' : diff ? '#65e4e3' : '#59c9ff'}
          fillOpacity={fraction}
          onClick={() => setCell(i)}
        >
          <title>
            Cell {i} · {(h * 1000).toFixed(1)} mm
          </title>
        </rect>
      );
    });
  const shown = mode === 'A · 3D' ? a : b;
  return (
    <section className="depth-review">
      <h2>Peak depth by cell</h2>
      <p>
        Across the event, {decreases} cells had a lower peak and {increases} had a higher peak in B.
        Peaks can occur at different times.
      </p>
      <div className="layer-switch">
        {['Change', 'Swipe', 'A · 3D', 'B · 3D'].map((label) => (
          <button key={label} aria-pressed={mode === label} onClick={() => setMode(label)}>
            {label}
          </button>
        ))}
      </div>
      <div className="analysis-surface">
        {mode.includes('3D') ? (
          <Terrain
            scenario={shown.scenario}
            frame={{ depths: shown.peakDepths }}
            scientific
            selected={cell}
            onSelect={setCell}
          />
        ) : (
          <svg
            role="img"
            aria-label="North-up comparison of modeled peak depths"
            viewBox={`0 0 ${n} ${n}`}
          >
            <defs>
              <clipPath id="before">
                <rect width={(n * split) / 100} height={n} />
              </clipPath>
            </defs>
            <rect width={n} height={n} fill="#163343" />
            {mode === 'Change' ? (
              layer(delta, true)
            ) : (
              <>
                {layer(b.peakDepths)}
                <g clipPath="url(#before)">
                  <rect width={n} height={n} fill="#163343" />
                  {layer(a.peakDepths)}
                </g>
                <line
                  x1={(n * split) / 100}
                  x2={(n * split) / 100}
                  y2={n}
                  stroke="white"
                  strokeWidth=".09"
                />
              </>
            )}
            {cell !== undefined && (
              <rect
                x={cell % n}
                y={Math.floor(cell / n)}
                width="1"
                height="1"
                fill="none"
                stroke="white"
                strokeWidth=".1"
                pointerEvents="none"
              />
            )}
          </svg>
        )}
      </div>
      {mode === 'Swipe' && (
        <label className="swipe">
          A
          <input
            aria-label="Before and after divider"
            type="range"
            value={split}
            onChange={(e) => setSplit(+e.target.value)}
          />
          B
        </label>
      )}
      <p>
        {mode === 'Change' ? (
          <>
            B − A · <span style={{ color: '#65e4e3' }}>cyan is lower</span> ·{' '}
            <span style={{ color: '#ffad86' }}>orange is higher</span> · ±
            {(extent * 1000).toPrecision(3)} mm
          </>
        ) : (
          'Depth scale from 0 to ≥ 250 mm'
        )}{' '}
        · {mode.includes('3D') ? 'Exaggerated relief' : 'Square-root scale'}
      </p>
      <label>
        Inspect cell{' '}
        <input
          type="number"
          min={0}
          max={n * n - 1}
          value={cell ?? ''}
          onChange={(e) =>
            setCell(
              e.target.value === ''
                ? undefined
                : Math.max(0, Math.min(n * n - 1, Math.floor(+e.target.value))),
            )
          }
        />
      </label>
      {cell !== undefined && (
        <p>
          A {(a.peakDepths[cell] * 1000).toFixed(1)} mm · B {(b.peakDepths[cell] * 1000).toFixed(1)}{' '}
          mm · Change {(delta[cell] * 1000).toFixed(1)} mm
        </p>
      )}
    </section>
  );
}
