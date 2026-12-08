/** Geocodifica di un indirizzo con Nominatim (OpenStreetMap), gratuita e senza chiave. */
export async function geocode(query: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1', countrycodes: 'us', 'accept-language': 'it' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) return null;
    return { lat: Number(data[0].lat), lng: Number(data[0].lon), label: String(data[0].display_name) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
