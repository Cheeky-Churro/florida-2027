import { days, type Day, type ProgramItem } from '../data/itinerary';
import { departurePlan, parseHHMM, periodOf } from './time';
import { TRIP } from '../data/itinerary';

export type Period = 'mattina' | 'pomeriggio' | 'sera';
export const PERIODS: Period[] = ['mattina', 'pomeriggio', 'sera'];

/** Chiave della spunta: visite `giorno:luogo`, tratte `giorno:leg:tratta`. */
export function doneKey(dayId: string, item: ProgramItem): string | null {
  if (item.type === 'visit') return `${dayId}:${item.placeId}`;
  if (item.type === 'drive') return `${dayId}:leg:${item.legId}`;
  return null;
}

/** Id stabile di una voce del programma (per aprirla da mappa o link). */
export function itemId(item: ProgramItem, index: number): string {
  if (item.type === 'visit') return `place:${item.placeId}`;
  if (item.type === 'drive') return `leg:${item.legId}`;
  return `${item.type}:${index}`;
}

/** Il 27 la tratta di ritorno si sposta nella fascia dell'orario di partenza calcolato. */
export function programFor(day: Day, flightTime: string): Day['program'] {
  if (day.id !== 'd27') return day.program;
  const plan = departurePlan(flightTime, TRIP.returnMarginHours, TRIP.returnDriveHours, TRIP.exampleFlightTime);
  const all = PERIODS.flatMap((p) => day.program[p]);
  const drive = all.find((i) => i.type === 'drive')!;
  const rest = all.filter((i) => i !== drive);
  const p = periodOf(parseHHMM(plan.departure)!);
  const out: Day['program'] = { mattina: [], pomeriggio: [], sera: [] };
  out[p].push({ ...drive, time: plan.departure });
  out[p === 'mattina' ? 'pomeriggio' : 'sera'].push(...rest);
  return out;
}

export interface FlowEntry {
  item: ProgramItem;
  period: Period;
  index: number;
  key: string;
}

/** Tratte e visite di una giornata, nell'ordine del programma. */
export function flow(day: Day, flightTime: string): FlowEntry[] {
  const program = programFor(day, flightTime);
  const out: FlowEntry[] = [];
  let index = 0;
  for (const period of PERIODS) {
    for (const item of program[period]) {
      const key = doneKey(day.id, item);
      if (key) out.push({ item, period, index, key });
      index++;
    }
  }
  return out;
}

export function nextEntry(day: Day, flightTime: string, done: Record<string, boolean>): FlowEntry | null {
  return flow(day, flightTime).find((e) => !done[e.key]) ?? null;
}

export function progressOf(day: Day, flightTime: string, done: Record<string, boolean>) {
  const f = flow(day, flightTime);
  return { done: f.filter((e) => done[e.key]).length, total: f.length };
}

/** Giorno del viaggio corrispondente alla data di oggi in Florida, se il viaggio è in corso. */
export function todayDayId(now = new Date()): string | null {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return days.find((d) => d.date === iso)?.id ?? null;
}
