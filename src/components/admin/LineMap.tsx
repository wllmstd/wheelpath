'use client';
/* Admin: marks where a pathway is. Each tap adds a point. */
import maplibregl, { type GeoJSONSource, type Map as MLMap, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import { AREA, FALLBACK_RASTER_STYLE, MAP_STYLE_URL } from '@/lib/config';
import type { LngLat } from '@/lib/engine/types';

const shape = (line: LngLat[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: [
  ...(line.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line } }] : []),
  ...line.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: p } })),
] });

export default function LineMap({ line, onAdd }: { line: LngLat[]; onAdd: (p: LngLat) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const latest = useRef({ line, onAdd }); latest.current = { line, onAdd };

  const draw = () => {
    const m = map.current; if (!m) return;
    const src = m.getSource('pw') as GeoJSONSource | undefined;
    if (src) { src.setData(shape(latest.current.line)); return; }
    m.addSource('pw', { type: 'geojson', data: shape(latest.current.line) });
    m.addLayer({ id: 'pw-line', type: 'line', source: 'pw', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#9444DC', 'line-width': 5 } });
    m.addLayer({ id: 'pw-pts', type: 'circle', source: 'pw', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#9444DC', 'circle-stroke-width': 3 } });
  };

  useEffect(() => {
    if (!el.current) return;
    const first = latest.current.line;
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE_URL, center: first[0] ?? [AREA.lng, AREA.lat], zoom: 17, attributionControl: { compact: true }, cooperativeGestures: true });
    map.current = m;
    let fellBack = false;
    m.on('error', () => { if (!fellBack && !m.isStyleLoaded()) { fellBack = true; m.setStyle(FALLBACK_RASTER_STYLE as StyleSpecification); } });
    m.on('styledata', () => { if (m.isStyleLoaded() && !m.getSource('pw')) draw(); });
    m.on('load', () => {
      draw();
      if (first.length > 1) { const b = new maplibregl.LngLatBounds(first[0], first[0]); first.forEach((p) => b.extend(p)); m.fitBounds(b, { padding: 40, maxZoom: 18, duration: 0 }); }
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.on('click', (e) => latest.current.onAdd([e.lngLat.lng, e.lngLat.lat]));
    m.getCanvas().style.cursor = 'crosshair';
    return () => { m.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (map.current?.getSource('pw')) draw(); }, [line]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="minimap" ref={el} role="application" aria-label="Map for marking the pathway. Tap to add points." />;
}
