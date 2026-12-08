import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TRIP, days, places } from './data/itinerary';
import DayView, { markerSymbol } from './components/DayView';
import MapView, { type MapFocus, type MapMarker, type MapRoute } from './components/MapView';
import Summary from './components/Summary';
import { allPlaceIds, dayPlaceIds, firstDayWithPlace, visitNumbers } from './lib/dayPlaces';
import { hasCoords, legPoints, resolvePlace } from './lib/resolve';
import { fetchRoute, legSignature, loadRouteCache, saveRouteCache, type RouteResult, type RouteState } from './lib/routing';
import { STORAGE_KEY, UI_KEY, emptyState, usePersistentState } from './lib/storage';

interface UiState {
  dayId: string;
  tab: 'giorno' | 'riepilogo';
  mapMode: 'giorno' | 'viaggio';
  mapSize: 'normale' | 'piccola' | 'grande';
}

const allLegs = days.flatMap((d) => d.legs);

/** Calcola le geometrie stradali una tratta alla volta, con cache sul dispositivo. */
function useRoutes(state: ReturnType<typeof emptyState>) {
  const [cache, setCache] = useState<Record<string, RouteResult>>(loadRouteCache);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serviceDown, setServiceDown] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const busy = useRef(false);

  const sigs = useMemo(
    () => Object.fromEntries(allLegs.map((l) => [l.id, legSignature(legPoints(l, state))])),
    [state.hotels], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => saveRouteCache(cache), [cache]);

  useEffect(() => {
    if (busy.current || serviceDown) return;
    const next = allLegs.find((l) => sigs[l.id] && cache[l.id]?.sig !== sigs[l.id] && !errors[`${l.id}|${sigs[l.id]}`]);
    if (!next) return;
    busy.current = true;
    const key = `${next.id}|${sigs[next.id]}`;
    setLoadingKey(key);
    fetchRoute(legPoints(next, state))
      .then((r) => setCache((c) => ({ ...c, [next.id]: r })))
      .catch((e: Error) => {
        setErrors((er) => ({ ...er, [key]: e.message }));
        // Servizio irraggiungibile: inutile insistere con le altre tratte.
        if (/raggiungibile|errore 5|errore 429/.test(e.message)) setServiceDown(e.message);
      })
      .finally(() => {
        busy.current = false;
        setLoadingKey(null);
      });
  }, [sigs, cache, errors, serviceDown, state]);

  const legStates = useMemo(() => {
    const out: Record<string, RouteState> = {};
    for (const l of allLegs) {
      const sig = sigs[l.id];
      const key = `${l.id}|${sig}`;
      if (!sig) {
        out[l.id] = {
          status: 'no-coords',
          missing: legPoints(l, state)
            .filter((p) => !hasCoords(p))
            .map((p) => p.name),
        };
      } else if (cache[l.id]?.sig === sig) out[l.id] = { status: 'ok', route: cache[l.id] };
      else if (errors[key]) out[l.id] = { status: 'error', message: errors[key] };
      else if (serviceDown) out[l.id] = { status: 'error', message: serviceDown };
      else out[l.id] = { status: 'loading' };
    }
    return out;
  }, [sigs, cache, errors, serviceDown, loadingKey, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = useCallback(() => {
    setErrors({});
    setServiceDown(null);
  }, []);
  const clear = useCallback(() => {
    setCache({});
    setErrors({});
    setServiceDown(null);
  }, []);

  return { legStates, retry, clear, serviceDown };
}

export default function App() {
  const [state, setState] = usePersistentState(STORAGE_KEY, emptyState);
  const [ui, setUi] = usePersistentState<UiState>(UI_KEY, () => ({
    dayId: 'd20',
    tab: 'giorno',
    mapMode: 'giorno',
    mapSize: 'normale',
  }));
  const { legStates, retry, clear, serviceDown } = useRoutes(state);
  const [focus, setFocus] = useState<MapFocus>(null);
  const [scrollTo, setScrollTo] = useState<{ id: string; n: number } | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const dayStripRef = useRef<HTMLDivElement>(null);

  const dayIndex = Math.max(0, days.findIndex((d) => d.id === ui.dayId));
  const day = days[dayIndex];
  const visitNo = useMemo(() => visitNumbers(day), [day]);

  const markers: MapMarker[] = useMemo(() => {
    if (ui.mapMode === 'giorno') {
      return dayPlaceIds(day).map((id) => ({
        place: resolvePlace(id, state),
        label: visitNo[id] ? String(visitNo[id]) : markerSymbol(places[id].kind),
      }));
    }
    return allPlaceIds().map((id) => ({
      place: resolvePlace(id, state),
      label: places[id].kind === 'visit' ? String(Number(firstDayWithPlace(id)!.date.slice(-2))) : markerSymbol(places[id].kind),
    }));
  }, [ui.mapMode, day, state, visitNo]);

  const routes: MapRoute[] = useMemo(() => {
    const legs = ui.mapMode === 'giorno' ? day.legs : allLegs;
    return legs.flatMap((l) => {
      const s = legStates[l.id];
      return s?.status === 'ok' ? [{ legId: l.id, coords: s.route.coords }] : [];
    });
  }, [ui.mapMode, day, legStates]);

  const legBounds = useMemo(() => {
    const out: Record<string, [number, number][]> = {};
    for (const l of allLegs) {
      const s = legStates[l.id];
      if (s?.status === 'ok') out[l.id] = s.route.coords;
    }
    return out;
  }, [legStates]);

  const dayLegsMissing = (ui.mapMode === 'giorno' ? day.legs : allLegs).filter((l) => legStates[l.id]?.status !== 'ok');
  const dayLegsLoading = dayLegsMissing.filter((l) => legStates[l.id]?.status === 'loading');

  const selectDay = (id: string) => setUi((u) => ({ ...u, dayId: id, tab: 'giorno' }));

  useEffect(() => {
    dayStripRef.current?.querySelector('[aria-current="date"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [ui.dayId]);

  const showMap = () => {
    const r = mapRef.current?.getBoundingClientRect();
    if (r && (r.top < 0 || r.bottom > window.innerHeight)) mapRef.current!.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const focusPlace = (id: string) => {
    if (ui.mapMode === 'giorno' && !dayPlaceIds(day).includes(id)) setUi((u) => ({ ...u, mapMode: 'viaggio' }));
    if (ui.mapSize === 'piccola') setUi((u) => ({ ...u, mapSize: 'normale' }));
    setFocus({ type: 'place', id, n: Date.now() });
    showMap();
  };
  const focusLeg = (id: string) => {
    setFocus({ type: 'leg', id, n: Date.now() });
    showMap();
  };

  /** «Apri scheda» dal popup della mappa. */
  const openCard = (placeId: string) => {
    let target = day;
    if (!dayPlaceIds(day).includes(placeId)) target = firstDayWithPlace(placeId) ?? day;
    setUi((u) => ({ ...u, dayId: target.id, tab: 'giorno' }));
    setScrollTo({ id: placeId, n: Date.now() });
  };

  useEffect(() => {
    if (!scrollTo) return;
    const el = document.querySelector<HTMLElement>(`[data-places~="${scrollTo.id}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }, [scrollTo, ui.dayId]);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <h1>{TRIP.title}</h1>
          <p>{TRIP.subtitle}</p>
        </div>
        <nav className="tabs" aria-label="Sezioni">
          <button type="button" aria-pressed={ui.tab === 'giorno'} onClick={() => setUi((u) => ({ ...u, tab: 'giorno' }))}>
            Giorno per giorno
          </button>
          <button type="button" aria-pressed={ui.tab === 'riepilogo'} onClick={() => setUi((u) => ({ ...u, tab: 'riepilogo' }))}>
            Riepilogo
          </button>
        </nav>
        {ui.tab === 'giorno' && (
          <div className="day-picker">
            <button
              type="button"
              className="arrow"
              aria-label="Giorno precedente"
              disabled={dayIndex === 0}
              onClick={() => selectDay(days[dayIndex - 1].id)}
            >
              ‹
            </button>
            <div className="day-strip" ref={dayStripRef} role="tablist" aria-label="Seleziona la data">
              {days.map((d) => {
                const visits = Object.keys(visitNumbers(d));
                const done = visits.filter((id) => state.done[`${d.id}:${id}`]).length;
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="tab"
                    aria-selected={d.id === day.id}
                    aria-current={d.id === day.id ? 'date' : undefined}
                    onClick={() => selectDay(d.id)}
                    className="day-chip"
                  >
                    <span>{d.short}</span>
                    {visits.length > 0 && (
                      <small className={done === visits.length ? 'all-done' : ''}>
                        {done}/{visits.length}
                      </small>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="arrow"
              aria-label="Giorno successivo"
              disabled={dayIndex === days.length - 1}
              onClick={() => selectDay(days[dayIndex + 1].id)}
            >
              ›
            </button>
          </div>
        )}
      </header>

      {ui.tab === 'riepilogo' ? (
        <main className="content">
          <Summary
            state={state}
            legStates={legStates}
            onOpenDay={selectDay}
            onRetryRouting={retry}
            onClearRoutes={clear}
            onResetAll={() => {
              setState(emptyState());
              clear();
            }}
          />
        </main>
      ) : (
        <main className={`content layout map-${ui.mapSize}`}>
          <section className="map-panel" ref={mapRef} aria-label="Mappa">
            <div className="map-toolbar">
              <div className="seg" role="group" aria-label="Vista mappa">
                <button type="button" aria-pressed={ui.mapMode === 'giorno'} onClick={() => setUi((u) => ({ ...u, mapMode: 'giorno' }))}>
                  Giorno selezionato
                </button>
                <button type="button" aria-pressed={ui.mapMode === 'viaggio'} onClick={() => setUi((u) => ({ ...u, mapMode: 'viaggio' }))}>
                  Viaggio completo
                </button>
              </div>
              <button
                type="button"
                className="btn-size"
                aria-label={ui.mapSize === 'piccola' ? 'Ingrandisci mappa' : 'Riduci mappa'}
                onClick={() =>
                  setUi((u) => ({ ...u, mapSize: u.mapSize === 'piccola' ? 'normale' : u.mapSize === 'normale' ? 'grande' : 'piccola' }))
                }
              >
                {ui.mapSize === 'piccola' ? 'Mostra mappa' : ui.mapSize === 'normale' ? 'Ingrandisci' : 'Riduci'}
              </button>
            </div>
            <div className="map-box" hidden={ui.mapSize === 'piccola'}>
              <MapView
                markers={markers}
                routes={routes}
                viewKey={`${ui.mapMode}-${ui.mapMode === 'giorno' ? day.id : 'all'}`}
                focus={focus}
                onOpenCard={openCard}
                legBounds={legBounds}
              />
            </div>
            {dayLegsMissing.length > 0 && dayLegsLoading.length === 0 && (
              <p className="route-status warn" role="status" data-testid="routing-banner">
                {serviceDown ? 'Routing non disponibile' : 'Alcuni percorsi non sono disponibili'}: sulla mappa sono mostrate solo le tappe, senza
                linee. I pulsanti «Naviga con Google Maps» funzionano comunque.{' '}
                <button type="button" className="linklike" onClick={retry}>
                  Riprova
                </button>
              </p>
            )}
            {dayLegsLoading.length > 0 && <p className="route-status">Calcolo dei percorsi stradali…</p>}
            <div className="legend" aria-label="Legenda">
              <span><i className="mk mk-inline mk-visit">1</i> Visita</span>
              <span><i className="mk mk-inline mk-hotel">H</i> Hotel</span>
              <span><i className="mk mk-inline mk-parking">P</i> Parcheggio</span>
              <span><i className="mk mk-inline mk-airport">✈</i> Aeroporto</span>
              <span><i className="mk mk-inline mk-rental">A</i> Noleggio auto</span>
              <span><i className="mk mk-inline mk-waypoint">›</i> Passaggio</span>
            </div>
            {ui.mapMode === 'giorno' && (
              <ol className="stop-list" aria-label="Tappe del giorno">
                {dayPlaceIds(day).map((id) => {
                  const p = resolvePlace(id, state);
                  return (
                    <li key={id}>
                      <button type="button" onClick={() => focusPlace(id)} disabled={!hasCoords(p)}>
                        <i className={`mk mk-inline mk-${p.kind}`}>{visitNo[id] ?? markerSymbol(p.kind)}</i>
                        {p.name}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          <section className="program" aria-label="Programma del giorno">
            <DayView
              day={day}
              state={state}
              setState={setState}
              legStates={legStates}
              visitNo={visitNo}
              onFocusPlace={focusPlace}
              onFocusLeg={focusLeg}
              onRetryRouting={retry}
            />
            <nav className="day-nav" aria-label="Altri giorni">
              {dayIndex > 0 && (
                <button type="button" className="btn btn-ghost" onClick={() => { selectDay(days[dayIndex - 1].id); window.scrollTo({ top: 0 }); }}>
                  ‹ {days[dayIndex - 1].short}
                </button>
              )}
              {dayIndex < days.length - 1 && (
                <button type="button" className="btn btn-ghost" onClick={() => { selectDay(days[dayIndex + 1].id); window.scrollTo({ top: 0 }); }}>
                  {days[dayIndex + 1].short} ›
                </button>
              )}
            </nav>
          </section>
        </main>
      )}
      <footer className="foot">
        Modifiche salvate solo su questo dispositivo. Mappa © OpenStreetMap contributors, percorsi OSRM. Tariffe e orari: verificare sempre sui siti ufficiali.
      </footer>
    </div>
  );
}
