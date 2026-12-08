import { useEffect, useState } from 'react';

export interface HotelOverride {
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  url?: string;
  booking: 'da-prenotare' | 'prenotato';
}

export interface UserState {
  done: Record<string, boolean>;
  notes: Record<string, string>;
  hotels: Record<string, HotelOverride>;
  /** Hotel originali di cui è stato cambiato solo lo stato di prenotazione. */
  bookings: Record<string, 'da-prenotare' | 'prenotato'>;
  flightTime: string;
  milanArrival: string;
}

export const STORAGE_KEY = 'florida2027.user.v1';
export const UI_KEY = 'florida2027.ui.v1';
export const ROUTES_KEY = 'florida2027.routes.v1';
export const ROUTING_BASE_KEY = 'florida2027.routingBase';

export const emptyState = (): UserState => ({
  done: {},
  notes: {},
  hotels: {},
  bookings: {},
  flightTime: '',
  milanArrival: '',
});

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* spazio esaurito o modalità privata: l'app continua senza salvare */
  }
}

/** Stato React salvato automaticamente in localStorage. */
export function usePersistentState<T extends object>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => loadJSON(key, initial()));
  useEffect(() => saveJSON(key, value), [key, value]);
  return [value, setValue] as const;
}
