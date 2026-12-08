import type { Place } from '../data/itinerary';
import { hasCoords } from './resolve';
import { ROUTES_KEY, ROUTING_BASE_KEY, loadJSON, saveJSON } from './storage';

/** Servizio di routing stradale gratuito e senza chiave (OSRM, dati OpenStreetMap). */
export const DEFAULT_ROUTING_BASE = 'https://router.project-osrm.org';

export interface RouteResult {
  sig: string;
  coords: [number, number][];
  km: number;
  minutes: number;
  at: string;
}

export type RouteState =
  | { status: 'loading' }
  | { status: 'ok'; route: RouteResult }
  | { status: 'error'; message: string }
  | { status: 'no-coords'; missing: string[] };

export function routingBase(): string {
  try {
    return localStorage.getItem(ROUTING_BASE_KEY) || DEFAULT_ROUTING_BASE;
  } catch {
    return DEFAULT_ROUTING_BASE;
  }
}

/** Firma della tratta: cambia se cambiano le coordinate (es. hotel sostituito). */
export function legSignature(points: Place[]): string | null {
  if (!points.every(hasCoords)) return null;
  return points.map((p) => `${p.lat!.toFixed(5)},${p.lng!.toFixed(5)}`).join(';');
}

export function loadRouteCache(): Record<string, RouteResult> {
  return loadJSON<Record<string, RouteResult>>(ROUTES_KEY, {});
}

export function saveRouteCache(cache: Record<string, RouteResult>): void {
  saveJSON(ROUTES_KEY, cache);
}

export async function fetchRoute(points: Place[], base = routingBase(), timeoutMs = 15000): Promise<RouteResult> {
  const sig = legSignature(points);
  if (!sig) throw new Error('Coordinate mancanti');
  const coordStr = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `${base.replace(/\/$/, '')}/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Servizio di routing: errore ${res.status}`);
    const data = await res.json();
    const r = data?.routes?.[0];
    if (data?.code !== 'Ok' || !r?.geometry?.coordinates?.length) throw new Error('Nessun percorso trovato');
    return {
      sig,
      coords: (r.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]),
      km: r.distance / 1000,
      minutes: r.duration / 60,
      at: new Date().toISOString(),
    };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('Servizio di routing non raggiungibile (timeout)');
    if (e instanceof TypeError) throw new Error('Servizio di routing non raggiungibile');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
