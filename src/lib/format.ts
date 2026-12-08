/** Numero all'italiana con separatore delle migliaia anche a 4 cifre (1.445). */
export function fmtNum(n: number, digits = 0): string {
  const [int, dec] = Math.abs(n).toFixed(digits).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '−' : ''}${grouped}${dec ? ',' + dec : ''}`;
}

export const fmtKm = (km: number, digits = 0) => `${fmtNum(km, digits)} km`;

export function fmtDuration(minutes: number): string {
  const m = Math.round(minutes / 5) * 5;
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function fmtDateLong(iso: string): string {
  const [y, mo, d] = iso.split('-').map(Number);
  const s = new Date(Date.UTC(y, mo - 1, d, 12)).toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
