import { describe, expect, it } from 'vitest';
import { TRIP, days, places } from '../data/itinerary';
import { googleMapsDirUrl } from './nav';
import { legPoints, legUsesReplacedHotel, resolvePlace } from './resolve';
import { legSignature } from './routing';
import { emptyState } from './storage';
import { departurePlan, floridaToItaly } from './time';

const leg = (id: string) => days.flatMap((d) => d.legs).find((l) => l.id === id)!;
const decode = (url: string) => new URL(url).searchParams;

describe('dati itinerario', () => {
  it('ogni tratta e visita punta a luoghi esistenti con coordinate', () => {
    for (const d of days) {
      for (const l of d.legs) for (const id of [l.from, ...(l.via ?? []), l.to]) expect(places[id], id).toBeDefined();
      for (const p of ['mattina', 'pomeriggio', 'sera'] as const)
        for (const it of d.program[p]) {
          if (it.type === 'drive') expect(d.legs.some((l) => l.id === it.legId), it.legId).toBe(true);
          if (it.type === 'visit') expect(places[it.placeId], it.placeId).toBeDefined();
        }
    }
    for (const p of Object.values(places)) expect(typeof p.lat === 'number' && typeof p.lng === 'number', p.id).toBe(true);
  });
  it('7 notti in Florida e totali km', () => {
    expect(days.filter((d) => d.hotelId).length).toBe(7);
    const perDay = Object.fromEntries(days.map((d) => [d.short, d.legs.reduce((s, l) => s + l.km, 0)]));
    expect(perDay).toMatchObject({ 'Sab 20': 10, 'Dom 21': 145, 'Lun 22': 350, 'Mar 23': 20, 'Mer 24': 410, 'Gio 25': 164, 'Ven 26': 135, 'Sab 27': 210, 'Dom 28': 0 });
    const total = Object.values(perDay).reduce((a, b) => a + b, 0);
    expect(Math.abs(total - TRIP.approxTotalKm)).toBeLessThanOrEqual(5);
  });
});

describe('ora di partenza il 27', () => {
  it('senza orario usa l’esempio 20:00 → 12:00', () => {
    const p = departurePlan('', 8, 3, '20:00');
    expect(p).toMatchObject({ isExample: true, flight: '20:00', departure: '12:00', arrivalNoStops: '15:00', previousDay: false });
  });
  it('calcola decollo − 8 ore', () => {
    expect(departurePlan('21:35', 8, 3, '20:00')).toMatchObject({ isExample: false, departure: '13:35' });
    expect(departurePlan('17:10', 8, 3, '20:00').departure).toBe('09:10');
  });
  it('segnala partenza il giorno prima', () => {
    expect(departurePlan('06:30', 8, 3, '20:00')).toMatchObject({ departure: '22:30', previousDay: true });
  });
  it('converte in ora italiana', () => {
    expect(floridaToItaly('20:00')).toEqual({ time: '02:00', nextDay: true });
  });
});

describe('navigazione Google Maps', () => {
  const s = emptyState();
  it('Royal Palm → Key Largo passa da Florida City', () => {
    const [from, ...rest] = legPoints(leg('l25-2'), s);
    const to = rest.pop()!;
    const q = decode(googleMapsDirUrl(from, to, rest));
    expect(q.get('waypoints')).toBe('Florida City, FL');
    expect(q.get('travelmode')).toBe('driving');
  });
  it('KSC usa il Visitor Complex, Disney il parcheggio, il 27 il Rental Car Center', () => {
    const url = (id: string) => {
      const pts = legPoints(leg(id), s);
      return decode(googleMapsDirUrl(pts[0], pts[pts.length - 1], pts.slice(1, -1)));
    };
    expect(url('l22-1').get('destination')).toContain('Visitor Complex');
    expect(url('l23-1').get('destination')).toContain('Magic Kingdom Parking');
    expect(url('l21-2').get('destination')).toBe('Domino Park, 801 SW 15th Ave, Miami, FL 33135');
    expect(url('l27-1').get('destination')).toContain('Rental Car Center');
    expect(url('l27-1').get('destination')).toContain('3900 NW 25th St');
  });
});

describe('sostituzione hotel', () => {
  it('aggiorna link, firma del percorso e segnala le stime', () => {
    const s = emptyState();
    const before = legSignature(legPoints(leg('l25-1'), s));
    s.hotels['hotel-florida-city'] = { name: 'Hotel Prova', address: '1 Main St, Florida City, FL', lat: 25.45, lng: -80.48, booking: 'prenotato' };
    expect(resolvePlace('hotel-florida-city', s).name).toBe('Hotel Prova');
    const pts = legPoints(leg('l25-1'), s);
    expect(decode(googleMapsDirUrl(pts[0], pts[1])).get('origin')).toBe('Hotel Prova, 1 Main St, Florida City, FL');
    expect(legSignature(pts)).not.toBe(before);
    expect(legUsesReplacedHotel(leg('l24-1'), s)).toBe(true);
    expect(legUsesReplacedHotel(leg('l22-1'), s)).toBe(false);
  });
  it('senza coordinate non si può calcolare il routing', () => {
    const s = emptyState();
    s.hotels['hotel-big-pine'] = { name: 'X', address: 'Y', booking: 'da-prenotare' };
    expect(legSignature(legPoints(leg('l27-1'), s))).toBeNull();
  });
});

import { fmtKm } from './format';
describe('formato numeri', () => {
  it('usa il punto per le migliaia e la virgola per i decimali', () => {
    expect(fmtKm(1444)).toBe('1.444 km');
    expect(fmtKm(415.23, 1)).toBe('415,2 km');
  });
});
