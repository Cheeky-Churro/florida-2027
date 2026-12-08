import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PlaceKind } from '../data/itinerary';
import type { ResolvedPlace } from '../lib/resolve';
import { hasCoords } from '../lib/resolve';
import { PLANE_SVG } from './Icons';

export interface MapMarker {
  place: ResolvedPlace;
  label: string;
}

export interface MapRoute {
  legId: string;
  coords: [number, number][];
}

export type MapFocus = { type: 'place'; id: string; n: number } | { type: 'leg'; id: string; n: number } | null;

interface Props {
  markers: MapMarker[];
  routes: MapRoute[];
  /** Chiave della vista: quando cambia, la mappa si adatta a tutti i marker. */
  viewKey: string;
  focus: MapFocus;
  onOpenCard: (placeId: string) => void;
  legBounds: Record<string, [number, number][]>;
}

export const KIND_LABEL: Record<PlaceKind, string> = {
  airport: 'Aeroporto',
  rental: 'Noleggio auto',
  hotel: 'Hotel',
  parking: 'Parcheggio / destinazione auto',
  visit: 'Visita',
  waypoint: 'Passaggio sul percorso',
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function icon(kind: PlaceKind, label: string) {
  return L.divIcon({
    className: '',
    html: `<div class="mk mk-${kind}" aria-hidden="true">${kind === 'airport' ? PLANE_SVG : esc(label)}</div>`,
    iconSize: kind === 'waypoint' ? [18, 18] : [32, 32],
    iconAnchor: kind === 'waypoint' ? [9, 9] : [16, 16],
    popupAnchor: [0, -14],
  });
}

export default function MapView({ markers, routes, viewKey, focus, onOpenCard, legBounds }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const byId = useRef<Record<string, L.Marker>>({});
  const openCard = useRef(onOpenCard);
  openCard.current = onOpenCard;
  const [tilesDown, setTilesDown] = useState(false);
  const lastView = useRef('');

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView([26.5, -81], 6);
    let loaded = 0;
    let failed = 0;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · percorsi <a href="https://project-osrm.org/" target="_blank" rel="noopener">OSRM</a>',
    })
      .on('tileload', () => {
        loaded++;
        setTilesDown(false);
      })
      .on('tileerror', () => {
        failed++;
        if (failed >= 4 && loaded === 0) setTilesDown(true);
      })
      .addTo(m);
    routeLayer.current = L.layerGroup().addTo(m);
    markerLayer.current = L.layerGroup().addTo(m);
    m.on('popupopen', (e) => {
      const btn = e.popup.getElement()?.querySelector<HTMLButtonElement>('button[data-open-card]');
      if (btn) btn.onclick = () => openCard.current(btn.dataset.openCard!);
    });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  // Marker e percorsi
  useEffect(() => {
    const m = map.current;
    if (!m || !markerLayer.current || !routeLayer.current) return;
    markerLayer.current.clearLayers();
    routeLayer.current.clearLayers();
    byId.current = {};
    for (const r of routes) {
      L.polyline(r.coords, { color: '#ffffff', weight: 8, opacity: 0.95 }).addTo(routeLayer.current);
      L.polyline(r.coords, { color: '#13233a', weight: 4, opacity: 1 }).addTo(routeLayer.current);
    }
    const pts: L.LatLngExpression[] = [];
    for (const { place: p, label } of markers) {
      if (!hasCoords(p)) continue;
      const mk = L.marker([p.lat, p.lng], { icon: icon(p.kind, label), title: p.name, riseOnHover: true });
      mk.bindPopup(
        `<div class="pop"><div class="pop-kind">${esc(KIND_LABEL[p.kind])}</div><strong>${esc(p.name)}</strong><div class="pop-addr">${esc(
          p.address,
        )}</div><button type="button" data-open-card="${esc(p.id)}">Apri scheda</button></div>`,
        { autoPanPaddingTopLeft: L.point(56, 16), autoPanPaddingBottomRight: L.point(16, 16) },
      );
      mk.addTo(markerLayer.current);
      byId.current[p.id] = mk;
      pts.push([p.lat, p.lng]);
    }
    if (lastView.current !== viewKey && pts.length) {
      lastView.current = viewKey;
      m.fitBounds(L.latLngBounds(pts), { padding: [28, 28], maxZoom: 13 });
    }
  }, [markers, routes, viewKey]);

  // Centra su una tappa o una tratta selezionata nell'elenco
  useEffect(() => {
    const m = map.current;
    if (!m || !focus) return;
    if (focus.type === 'place') {
      const mk = byId.current[focus.id];
      if (!mk) return;
      m.setView(mk.getLatLng(), Math.max(m.getZoom(), 14), { animate: true });
      mk.openPopup();
    } else {
      const b = legBounds[focus.id];
      if (b?.length) m.fitBounds(L.latLngBounds(b), { padding: [28, 28] });
    }
  }, [focus, legBounds]);

  return (
    <div className="map-wrap">
      <div ref={el} className="map" role="region" aria-label="Mappa interattiva" data-testid="map" />
      {tilesDown && (
        <div className="map-banner" role="status">
          Mappa di base non disponibile in questo momento. Tappe e pulsanti di navigazione restano utilizzabili.
        </div>
      )}
    </div>
  );
}
