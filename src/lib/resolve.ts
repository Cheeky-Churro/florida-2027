import { places, type Leg, type Place } from '../data/itinerary';
import type { UserState } from './storage';

export type ResolvedPlace = Place & { overridden?: boolean };

/** Restituisce il luogo applicando le eventuali sostituzioni di hotel salvate sul dispositivo. */
export function resolvePlace(id: string, state: UserState): ResolvedPlace {
  const base = places[id];
  if (!base) throw new Error(`Luogo sconosciuto nell'itinerario: ${id}`);
  if (base.kind !== 'hotel') return base;
  const o = state.hotels[id];
  if (!o) return { ...base, booking: state.bookings[id] ?? base.booking };
  return {
    ...base,
    name: o.name,
    short: o.name,
    address: o.address,
    lat: o.lat,
    lng: o.lng,
    navQuery: undefined,
    booking: o.booking,
    links: o.url ? [{ label: 'Link dell’hotel', url: o.url }] : [],
    unverified: ['Parcheggio gratuito', 'Hotel inserito da voi: dati non verificati dall’app'],
    overridden: true,
  };
}

export function legPoints(leg: Leg, state: UserState): ResolvedPlace[] {
  return [leg.from, ...(leg.via ?? []), leg.to].map((id) => resolvePlace(id, state));
}

/** La tratta tocca un hotel sostituito: la stima iniziale in km non è più affidabile. */
export function legUsesReplacedHotel(leg: Leg, state: UserState): boolean {
  return [leg.from, ...(leg.via ?? []), leg.to].some((id) => Boolean(state.hotels[id]));
}

export function hasCoords(p: Place): p is Place & { lat: number; lng: number } {
  return typeof p.lat === 'number' && typeof p.lng === 'number' && !Number.isNaN(p.lat) && !Number.isNaN(p.lng);
}

export const shortName = (p: Place) => p.short ?? p.name;
