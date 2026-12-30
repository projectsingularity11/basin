'use client';
import { ResearchScene } from '@/components/research-scene';
import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, ArrowRight, ArrowUpRight, LocateFixed, LoaderCircle, X } from 'lucide-react';
import { useBasin } from '@/components/provider';
import { selectGeoJson } from '@/lib/geo/selection';
import { pilotTerrain, widths } from '@/lib/geo/pilot';
import { DEFAULT } from '@/engine/model';
import type { Place, GeographicTerrain } from '@/lib/geo/contracts';
const Map = dynamic(() => import('@/components/earth-map'), {
  ssr: false,
  loading: () => <div className="map-loading">Loading map…</div>,
});
export default function Earth() {
  const router = useRouter(),
    { setScenario, setRun } = useBasin(),
    [center, setCenter] = useState<[number, number]>([-95.4187924, 30.0795707]),
    [name, setName] = useState('Spring, Texas'),
    [query, setQuery] = useState(''),
    [places, setPlaces] = useState<Place[]>([]),
    [side, setSide] = useState(480),
    [source, setSource] = useState('auto'),
    [size, setSize] = useState(24),
    [searching, setSearching] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [searchError, setSearchError] = useState(''),
    [mapError, setMapError] = useState('');
  const request = useRef<AbortController | null>(null),
    searchRequest = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      searchRequest.current?.abort();
    },
    [],
  );
  function choose(c: [number, number], label?: string) {
    request.current?.abort();
    setLoading(false);
    setCenter(c);
    if ((c[0] < -125 || c[0] > -66 || c[1] < 24 || c[1] > 50) && side / size < 30) setSide(1920);
    setName(label || `${c[1].toFixed(4)}, ${c[0].toFixed(4)}`);
    setError('');
    setSearchError('');
    setPlaces([]);
  }
  async function search(e: React.FormEvent) {
    e.preventDefault();
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setSearching(true);
    setPlaces([]);
    setSearchError('');
    try {
      const res = await fetch('/api/places?q=' + encodeURIComponent(query), {
        signal: controller.signal,
      });
      const body = await res.json();
      if (!res.ok) throw Error(body.error.message);
      setPlaces(body.data);
      if (!body.data.length)
        setSearchError('No places found. Try another name or enter coordinates.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setSearchError((e as Error).message);
    } finally {
      if (searchRequest.current === controller) setSearching(false);
    }
  }
  const library =
    source === 'auto' &&
    size === 32 &&
    widths.includes(side) &&
    center[0] === -95.5096256 &&
    center[1] === 30.0123615;
  async function load() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      if (library) {
        const geographic = pilotTerrain(side);
        setScenario({
          ...DEFAULT,
          name: geographic.name,
          geographic,
          size: 32,
          cellSize: geographic.cellSize,
        });
        setRun(null);
        router.push('/lab');
        return;
      }
      const res = await fetch(
        '/api/elevation?' +
          new URLSearchParams({
            lon: String(center[0]),
            lat: String(center[1]),
            side: String(side),
            size: String(size),
            name: name.slice(0, 100),
            source,
          }),
        { signal: controller.signal },
      );
      const body = await res.json();
      if (!res.ok) throw Error(body.error.message);
      const g = body.data as GeographicTerrain;
      setScenario({
        ...DEFAULT,
        name: g.name,
        size: g.size,
        cellSize: g.cellSize,
        geographic: g,
        interventions: [],
        edits: [],
      });
      setRun(null);
      router.push('/lab');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }
  return (
    <main id="main" className="earth-page">
      <ResearchScene
        species="manta"
        title={['Choose', 'terrain']}
        image="/research/elevation.webp"
        caption="USGS 3DEP elevation · Spring, Texas"
        description="Find a place to simulate rain on real terrain."
        action="Open the terrain map"
      />
      <div className="earth-heading">
        <div>
          <h2>Study area</h2>
          <p>Search for a place or position the region directly on the map.</p>
        </div>
        <div className="earth-search-tools">
          <button
            className="earth-case text-button"
            onClick={() => {
              choose([-95.5096256, 30.0123615], 'Barbara Bush Branch Library');
              setSide(480);
              setSize(32);
              setSource('auto');
            }}
          >
            Select the Barbara Bush Branch Library <ArrowUpRight size={13} />
          </button>
          <form onSubmit={search} className="place-search">
            <Search size={18} />
            <input
              aria-label="Search for a place"
              placeholder="City, address, or landmark"
              minLength={3}
              maxLength={120}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              required
            />
            <button aria-label="Search" disabled={searching}>
              {searching ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}
            </button>
          </form>
          {searchError && (
            <p className="geo-error" role="alert">
              {searchError}
            </p>
          )}
          {places.length > 0 && (
            <div className="place-results">
              {places.map((p, i) => (
                <button key={i} onClick={() => choose([p.longitude, p.latitude], p.name)}>
                  <LocateFixed size={14} />
                  {p.name}
                  <ArrowUpRight size={13} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="earth-workspace">
        <div className="earth-map-panel">
          <Map center={center} side={side} onSelect={choose} onError={setMapError} />
          <small className="context-note">Mapped buildings are visual context only.</small>
          {mapError && <p className="map-caption">{mapError}</p>}
        </div>
        <section className="region-card">
          <div className="region-card-title">
            <LocateFixed size={17} />
            <h2>{name}</h2>
          </div>
          <div className="coordinate-fields">
            <label>
              Latitude
              <input
                aria-label="Latitude"
                type="number"
                step=".0001"
                value={center[1]}
                onChange={(e) => choose([center[0], +e.target.value])}
              />
            </label>
            <label>
              Longitude
              <input
                aria-label="Longitude"
                type="number"
                step=".0001"
                value={center[0]}
                onChange={(e) => choose([+e.target.value, center[1]])}
              />
            </label>
          </div>
          <div className="region-options">
            <label>
              Region width
              <select
                aria-label="Region width"
                value={side}
                onChange={(e) => {
                  request.current?.abort();
                  setLoading(false);
                  setSide(+e.target.value);
                }}
              >
                <option value={160}>160 m</option>
                <option value={240}>240 m</option>
                <option value={480}>480 m</option>
                <option value={960}>960 m</option>
                <option value={1920}>1.92 km</option>
                <option value={3220}>3.22 km · ~1 mi to edge</option>
                <option value={3840}>3.84 km</option>
              </select>
            </label>
            <label>
              Model grid
              <select
                aria-label="Elevation grid"
                value={size}
                onChange={(e) => {
                  request.current?.abort();
                  setLoading(false);
                  setSize(+e.target.value);
                }}
              >
                <option value={24}>24 × 24</option>
                <option value={32}>32 × 32</option>
              </select>
            </label>
          </div>
          <label className="field">
            Elevation source
            <select
              value={source}
              onChange={(event) => {
                request.current?.abort();
                setLoading(false);
                setSource(event.target.value);
                if (event.target.value === 'copernicus' && side / size < 30) setSide(1920);
              }}
            >
              <option value="auto">Automatic</option>
              <option value="copernicus">Copernicus GLO-30</option>
            </select>
          </label>
          <details className="region-upload">
            <summary>Fit region to a GeoJSON polygon</summary>
            <label className="field">
              Upload WGS84 GeoJSON
              <input
                type="file"
                accept=".geojson,.json,application/geo+json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    if (file.size > 500000)
                      throw Error('Choose a GeoJSON file smaller than 500 KB.');
                    const selection = selectGeoJson(JSON.parse(await file.text()));
                    choose(selection.center, 'Imported polygon bounds');
                    setSide(selection.side);
                    setSize(24);
                  } catch (error) {
                    setError((error as Error).message);
                  }
                }}
              />
            </label>
            <p>The model uses the enclosing square.</p>
          </details>
          <p className="region-detail">
            {library && (
              <>
                Library pilot · Local copy of USGS 1 m DEM
                <br />
              </>
            )}
            {Number((side / size).toFixed(3))} m output cells
            <br />
            USGS in the contiguous U.S. where available. Copernicus elsewhere, with cells of at
            least 30 m.
          </p>
          {error && (
            <div role="alert" className="geo-error">
              {error}
            </div>
          )}
          {loading ? (
            <div className="elevation-loading">
              <LoaderCircle size={16} className="spin" />
              Retrieving elevation…
              <button
                aria-label="Cancel elevation request"
                onClick={() => {
                  request.current?.abort();
                  setLoading(false);
                }}
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button className="button primary full" onClick={load}>
              Load terrain <ArrowRight size={17} />
            </button>
          )}
          <Link
            className="synthetic-link"
            href="/lab"
            onClick={() => {
              setScenario(structuredClone(DEFAULT));
              setRun(null);
            }}
          >
            Use synthetic demo instead
          </Link>
        </section>
      </div>
    </main>
  );
}
