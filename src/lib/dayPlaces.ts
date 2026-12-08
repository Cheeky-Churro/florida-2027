import { days, places, type Day, type ProgramItem } from '../data/itinerary';

const PERIODS = ['mattina', 'pomeriggio', 'sera'] as const;

/** Luoghi di una giornata nell'ordine del programma (tappe, tratte, pernottamento). */
export function dayPlaceIds(day: Day): string[] {
  const out: string[] = [];
  const add = (id: string) => {
    if (!out.includes(id)) out.push(id);
  };
  const legById = Object.fromEntries(day.legs.map((l) => [l.id, l]));
  for (const p of PERIODS) {
    for (const item of day.program[p] as ProgramItem[]) {
      if (item.type === 'visit') add(item.placeId);
      if (item.type === 'drive') {
        const leg = legById[item.legId];
        [leg.from, ...(leg.via ?? []), leg.to].forEach(add);
      }
    }
  }
  if (day.hotelId) add(day.hotelId);
  return out;
}

/** Numero progressivo delle visite di una giornata (per i marker e le schede). */
export function visitNumbers(day: Day): Record<string, number> {
  const res: Record<string, number> = {};
  let n = 0;
  for (const id of dayPlaceIds(day)) if (places[id].kind === 'visit') res[id] = ++n;
  return res;
}

export function firstDayWithPlace(id: string): Day | undefined {
  return days.find((d) => dayPlaceIds(d).includes(id));
}

export function allPlaceIds(): string[] {
  const out: string[] = [];
  days.forEach((d) => dayPlaceIds(d).forEach((id) => !out.includes(id) && out.push(id)));
  return out;
}
