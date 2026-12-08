import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { days, places } from './data/itinerary';
import { DayHeader, DayProgram, NextCard, dayStyle, markerSymbol, type DayProps } from './components/DayView';
import { IconArrowLeft, IconArrowRight, IconList, IconMap } from './components/Icons';
import { progressOf, todayDayId } from './lib/progress';
import MapView, { type MapFocus, type MapMarker, type MapRoute } from './components/MapView';
import Summary from './components/Summary';
import { allPlaceIds, dayPlaceIds, firstDayWithPlace, visitNumbers } from './lib/dayPlaces';
import { hasCoords, legPoints, resolvePlace } from './lib/resolve';
import { fetchRoute, legSignature, loadRouteCache, saveRouteCache, type RouteResult, type RouteState } from './lib/routing';
import { STORAGE_KEY, UI_KEY, emptyState, usePersistentState } from './lib/storage';
import finestrino from './assets/finestrino.png';

interface UiState {
  dayId: string;
  tab: 'giorno' | 'riepilogo';
  mapMode: 'giorno' | 'viaggio';
  /** Solo su telefono: programma o mappa. */
  pane: 'programma' | 'mappa';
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
    dayId: todayDayId() ?? 'd20',
    tab: 'giorno',
    mapMode: 'giorno',
    pane: 'programma',
  }));
  const { legStates, retry, clear, serviceDown } = useRoutes(state);
  const [focus, setFocus] = useState<MapFocus>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<{ id: string; n: number } | null>(null);
  const mapRef = useRef<HTMLElement>(null);
  const dayStripRef = useRef<HTMLDivElement>(null);

  // Durante il viaggio l'app si apre sul giorno di oggi.
  useEffect(() => {
    const today = todayDayId();
    if (today) setUi((u) => ({ ...u, dayId: today }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  const legsShown = ui.mapMode === 'giorno' ? day.legs : allLegs;
  const legsMissing = legsShown.filter((l) => legStates[l.id]?.status !== 'ok');
  const legsLoading = legsMissing.filter((l) => legStates[l.id]?.status === 'loading');

  const selectDay = (id: string) => {
    setOpenId(null);
    setUi((u) => ({ ...u, dayId: id, tab: 'giorno' }));
  };

  useEffect(() => {
    const strip = dayStripRef.current;
    const chip = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (strip && chip) strip.scrollTo({ left: chip.offsetLeft - strip.clientWidth / 2 + chip.offsetWidth / 2 });
  }, [ui.dayId, ui.tab]);

  const showMap = () => {
    requestAnimationFrame(() => {
      const r = mapRef.current?.getBoundingClientRect();
      if (r && (r.top < 0 || r.top > 220)) mapRef.current!.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const focusPlace = (id: string) => {
    setUi((u) => ({
      ...u,
      pane: 'mappa',
      mapMode: u.mapMode === 'giorno' && !dayPlaceIds(day).includes(id) ? 'viaggio' : u.mapMode,
    }));
    setFocus({ type: 'place', id, n: Date.now() });
    showMap();
  };
  const focusLeg = (id: string) => {
    setUi((u) => ({ ...u, pane: 'mappa' }));
    setFocus({ type: 'leg', id, n: Date.now() });
    showMap();
  };

  /** «Apri scheda» dal popup della mappa: va al giorno, apre la voce e la mostra. */
  const openCard = (placeId: string) => {
    const target = dayPlaceIds(day).includes(placeId) ? day : firstDayWithPlace(placeId) ?? day;
    const all = [...target.program.mattina, ...target.program.pomeriggio, ...target.program.sera];
    const visit = all.find((i) => i.type === 'visit' && i.placeId === placeId);
    const leg = target.legs.find((l) => [l.from, ...(l.via ?? []), l.to].includes(placeId));
    setOpenId(visit ? `place:${placeId}` : leg ? `leg:${leg.id}` : null);
    setUi((u) => ({ ...u, dayId: target.id, tab: 'giorno', pane: 'programma' }));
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

  const dayProps: DayProps = {
    day,
    state,
    setState,
    legStates,
    visitNo,
    onFocusPlace: focusPlace,
    onFocusLeg: focusLeg,
    onRetryRouting: retry,
    openId,
    setOpenId,
  };

  return (
    <div className="app" style={dayStyle(day.id)}>
      <header className="top">
        <div className="top-bar">
          <p className="brand">
            <img className="brand-img" src={finestrino} alt="" width={40} height={40} />
            Florida in auto <span>20–28 feb 2027</span>
          </p>
          <nav className="tabs" aria-label="Sezioni">
            <button type="button" aria-pressed={ui.tab === 'giorno'} onClick={() => setUi((u) => ({ ...u, tab: 'giorno' }))}>
              Giorni
            </button>
            <button type="button" aria-pressed={ui.tab === 'riepilogo'} onClick={() => setUi((u) => ({ ...u, tab: 'riepilogo' }))}>
              Riepilogo
            </button>
          </nav>
        </div>
        {ui.tab === 'giorno' && (
          <div className="day-picker">
            <div className="day-strip" ref={dayStripRef} role="tablist" aria-label="Seleziona la data">
              {days.map((d) => {
                const pr = progressOf(d, state.flightTime, state.done);
                const [wd, n] = d.short.split(' ');
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="tab"
                    aria-selected={d.id === day.id}
                    aria-current={d.id === day.id ? 'date' : undefined}
                    aria-label={`${d.short}, ${d.title}${pr.total ? `, ${pr.done} su ${pr.total} fatti` : ''}`}
                    onClick={() => selectDay(d.id)}
                    className={`day-chip ${pr.total && pr.done === pr.total ? 'all-done' : ''}`}
                    style={dayStyle(d.id)}
                  >
                    <span className="chip-wd">{wd}</span>
                    <span className="chip-n">{n}</span>
                    {pr.total > 0 && (
                      <span className="chip-bar" aria-hidden="true">
                        <i style={{ width: `${(pr.done / pr.total) * 100}%` }} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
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
        <main className={`content layout pane-${ui.pane}`} aria-labelledby={`title-${day.id}`}>
          <div className="lead">
            <DayHeader {...dayProps} />
            <NextCard {...dayProps} />
            <div className="pane-switch" role="tablist" aria-label="Vista">
              <button type="button" role="tab" aria-selected={ui.pane === 'programma'} onClick={() => setUi((u) => ({ ...u, pane: 'programma' }))}>
                <IconList size={20} /> Programma
              </button>
              <button type="button" role="tab" aria-selected={ui.pane === 'mappa'} onClick={() => setUi((u) => ({ ...u, pane: 'mappa' }))}>
                <IconMap size={20} /> Mappa
              </button>
            </div>
          </div>

          <section className="program" aria-label="Programma del giorno">
            <DayProgram {...dayProps} />
            <nav className="day-nav" aria-label="Altri giorni">
              {dayIndex > 0 && (
                <button type="button" className="btn btn-quiet" onClick={() => { selectDay(days[dayIndex - 1].id); window.scrollTo({ top: 0 }); }}>
                  <IconArrowLeft size={18} /> {days[dayIndex - 1].short}
                </button>
              )}
              {dayIndex < days.length - 1 && (
                <button type="button" className="btn btn-quiet next-day" onClick={() => { selectDay(days[dayIndex + 1].id); window.scrollTo({ top: 0 }); }}>
                  {days[dayIndex + 1].short} <IconArrowRight size={18} />
                </button>
              )}
            </nav>
          </section>

          <section className="map-panel" ref={mapRef} aria-label="Mappa">
            <div className="seg" role="group" aria-label="Cosa mostra la mappa">
              <button type="button" aria-pressed={ui.mapMode === 'giorno'} onClick={() => setUi((u) => ({ ...u, mapMode: 'giorno' }))}>
                Giorno selezionato
              </button>
              <button type="button" aria-pressed={ui.mapMode === 'viaggio'} onClick={() => setUi((u) => ({ ...u, mapMode: 'viaggio' }))}>
                Viaggio completo
              </button>
            </div>
            <MapView
              markers={markers}
              routes={routes}
              viewKey={`${ui.mapMode}-${ui.mapMode === 'giorno' ? day.id : 'all'}-${ui.pane}`}
              focus={focus}
              onOpenCard={openCard}
              legBounds={legBounds}
            />
            {legsMissing.length > 0 && legsLoading.length === 0 && (
              <p className="alert route-status" role="status" data-testid="routing-banner">
                {serviceDown ? 'Routing non disponibile' : 'Alcuni percorsi non sono disponibili'}: la mappa mostra solo le tappe, senza linee. «Naviga con
                Google Maps» funziona comunque.{' '}
                <button type="button" className="linklike" onClick={retry}>
                  Riprova
                </button>
              </p>
            )}
            {legsLoading.length > 0 && <p className="route-status">Calcolo dei percorsi stradali…</p>}
            {ui.mapMode === 'giorno' && (
              <ol className="stop-list" aria-label="Tappe del giorno">
                {dayPlaceIds(day).map((id) => {
                  const p = resolvePlace(id, state);
                  return (
                    <li key={id}>
                      <button type="button" onClick={() => focusPlace(id)} disabled={!hasCoords(p)}>
                        <i className={`mk mk-inline mk-${p.kind}`} aria-hidden="true">
                          {visitNo[id] ?? markerSymbol(p.kind)}
                        </i>
                        {p.short ?? p.name}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            <ul className="legend" aria-label="Legenda">
              <li><i className="mk mk-inline mk-visit">1</i> Visita</li>
              <li><i className="mk mk-inline mk-hotel">H</i> Hotel</li>
              <li><i className="mk mk-inline mk-parking">P</i> Parcheggio</li>
              <li><i className="mk mk-inline mk-airport" /> Aeroporto</li>
              <li><i className="mk mk-inline mk-rental">A</i> Noleggio</li>
              <li><i className="mk mk-inline mk-waypoint" /> Passaggio</li>
            </ul>
          </section>
        </main>
      )}
      <footer className="foot">
        Modifiche salvate solo su questo telefono. Mappa © OpenStreetMap contributors, percorsi OSRM. Tariffe e orari: verificate sempre sui siti ufficiali.
      </footer>
    </div>
  );
}
