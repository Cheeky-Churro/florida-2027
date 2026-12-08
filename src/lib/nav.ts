import type { Place } from '../data/itinerary';

/** Testo da passare a Google Maps per un luogo. */
export function navText(p: Place): string {
  return p.navQuery ?? `${p.name}, ${p.address}`;
}

/** Link «Naviga con Google Maps» (Maps URLs ufficiali, nessuna chiave richiesta). */
export function googleMapsDirUrl(origin: Place, destination: Place, via: Place[] = []): string {
  const params = new URLSearchParams({
    api: '1',
    origin: navText(origin),
    destination: navText(destination),
    travelmode: 'driving',
  });
  if (via.length) params.set('waypoints', via.map(navText).join('|'));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function googleMapsPlaceUrl(p: Place): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: navText(p) }).toString()}`;
}
