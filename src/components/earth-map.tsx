'use client';
import { useRef, useEffect } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapType } from 'maplibre-gl';
import { gridBounds } from '@/lib/geo/grid';
export default function EarthMap({
  center,
  side,
  onSelect,
  onError,
  cells,
}: {
  cells?: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  center: [number, number];
  side: number;
  onSelect: (c: [number, number]) => void;
  onError: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    map = useRef<MapType | null>(null),
    select = useRef(onSelect),
    error = useRef(onError);
  useEffect(() => {
    select.current = onSelect;
    error.current = onError;
  }, [onSelect, onError]);
  useEffect(() => {
    if (!host.current) return;
    let m: MapType;
    try {
      maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
      m = new maplibregl.Map({
        container: host.current,
        style: 'https://tiles.openfreemap.org/styles/dark',
        center: [-95.4187924, 30.0795707],
        zoom: 13,
        pitch: 35,
        maxPitch: 60,
        attributionControl: { compact: true },
      });
    } catch {
      error.current(
        'The interactive map needs WebGL. Coordinates and elevation retrieval below remain available.',
      );
      return;
    }
    map.current = m;
    const resize = new ResizeObserver(() => m.resize());
    resize.observe(host.current);
    m.once('load', () => {
      if (!m.getSource('openmaptiles')) return;
      m.addLayer({
        id: 'basin-buildings',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 14,
        filter: ['has', 'render_height'],
        paint: {
          'fill-extrusion-height': ['to-number', ['get', 'render_height'], 0],
          'fill-extrusion-color': '#7d9ea4',
          'fill-extrusion-opacity': 0.66,
        },
      });
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');
    m.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    m.on('idle', () => {
      const count = m
        .queryRenderedFeatures()
        .filter((f) => f.source !== 'selection' && f.source !== 'model-cells').length;
      if (host.current) host.current.dataset.mapFeatures = String(count);
      if (count > 0) error.current('');
    });
    m.on('click', (e) => select.current([e.lngLat.lng, e.lngLat.lat]));
    m.on('error', () =>
      error.current(
        'Some map tiles could not load. You can still select a location by search or coordinates.',
      ),
    );
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    let polygon: number[][];
    try {
      polygon = gridBounds(...center, side).polygon;
    } catch {
      return;
    }
    const draw = () => {
      const data: GeoJSON.Feature<GeoJSON.Polygon> = {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [polygon],
        },
      };
      const source = m.getSource('selection') as maplibregl.GeoJSONSource | undefined;
      if (source) source.setData(data);
      else {
        m.addSource('selection', { type: 'geojson', data });
        m.addLayer({
          id: 'selection-fill',
          type: 'fill',
          source: 'selection',
          paint: { 'fill-color': '#a6f2d4', 'fill-opacity': 0.16 },
        });
        m.addLayer({
          id: 'selection-line',
          type: 'line',
          source: 'selection',
          paint: { 'line-color': '#bafbe0', 'line-width': 2 },
        });
      }
      const bounds = new maplibregl.LngLatBounds();
      polygon.forEach((p) => bounds.extend([p[0], p[1]]));
      m.fitBounds(bounds, {
        padding: 55,
        pitch: 35,
        maxZoom: 18,
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550,
      });
    };
    if (m.isStyleLoaded()) draw();
    else m.once('load', draw);
    return () => {
      m.off('load', draw);
    };
  }, [center, side]);
  useEffect(() => {
    const m = map.current;
    if (!m || !cells) return;
    function draw() {
      if (!m || !cells) return;
      const src = m.getSource('model-cells') as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData(cells);
        return;
      }
      m.addSource('model-cells', { type: 'geojson', data: cells });
      m.addLayer({
        id: 'model-depth',
        type: 'fill',
        source: 'model-cells',
        paint: {
          'fill-color': [
            'interpolate',
            ['linear'],
            ['get', 'depth'],
            0,
            '#b8f8f2',
            0.05,
            '#219ec2',
            0.25,
            '#103279',
          ],
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['get', 'depth'],
            0,
            0,
            0.002,
            0.45,
            0.25,
            0.84,
          ],
        },
      });
      m.addLayer({
        id: 'model-footprints',
        type: 'line',
        source: 'model-cells',
        paint: {
          'line-color': ['case', ['get', 'selected'], '#fff7b9', '#f8b96a'],
          'line-width': ['case', ['get', 'selected'], 3, ['get', 'site'], 1.5, 0],
        },
      });
    }
    if (m.getSource('selection') || m.isStyleLoaded()) draw();
    else m.once('load', draw);
    return () => {
      m.off('load', draw);
    };
  }, [cells]);
  return (
    <div
      ref={host}
      className="earth-map"
      aria-label={
        cells
          ? 'Context map. Select a model cell.'
          : 'Map. Click to center the selected elevation region.'
      }
      role="region"
    />
  );
}
