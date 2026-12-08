/** Utilità per orari "HH:MM" espressi in minuti dalla mezzanotte. */

export function parseHHMM(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function formatHHMM(totalMin: number): string {
  const m = ((totalMin % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export interface DeparturePlan {
  flight: string;
  departure: string;
  /** La partenza cadrebbe il giorno prima (26 febbraio). */
  previousDay: boolean;
  /** Arrivo al Rental Car Center senza soste. */
  arrivalNoStops: string;
  /** Il volo indicato è l'esempio, non l'orario reale. */
  isExample: boolean;
}

/**
 * Ora consigliata per partire da Big Pine Key il 27: decollo − margine (default 8 h).
 * Senza orario del volo usa l'esempio (20:00 → 12:00).
 */
export function departurePlan(
  flightTime: string | null | undefined,
  marginHours: number,
  driveHours: number,
  exampleFlight: string,
): DeparturePlan {
  const real = parseHHMM(flightTime);
  const flightMin = real ?? (parseHHMM(exampleFlight) as number);
  const dep = flightMin - marginHours * 60;
  return {
    flight: formatHHMM(flightMin),
    departure: formatHHMM(dep),
    previousDay: dep < 0,
    arrivalNoStops: formatHHMM(dep + driveHours * 60),
    isExample: real === null,
  };
}

/** Florida (EST, UTC−5) → Italia (CET, UTC+1): +6 ore a febbraio. */
export function floridaToItaly(hhmm: string): { time: string; nextDay: boolean } | null {
  const m = parseHHMM(hhmm);
  if (m === null) return null;
  const it = m + 6 * 60;
  return { time: formatHHMM(it), nextDay: it >= 1440 };
}

export function periodOf(min: number): 'mattina' | 'pomeriggio' | 'sera' {
  if (min < 12 * 60) return 'mattina';
  if (min < 18 * 60) return 'pomeriggio';
  return 'sera';
}
