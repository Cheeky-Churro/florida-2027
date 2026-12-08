import { useState } from 'react';
import { TRIP, type Day, type Leg, type ProgramItem } from '../data/itinerary';
import { fmtDateLong, fmtDuration, fmtKm } from '../lib/format';
import { geocode } from '../lib/geocode';
import { googleMapsDirUrl, googleMapsPlaceUrl } from '../lib/nav';
import { hasCoords, legPoints, legUsesReplacedHotel, resolvePlace, type ResolvedPlace } from '../lib/resolve';
import type { RouteState } from '../lib/routing';
import type { HotelOverride, UserState } from '../lib/storage';
import { departurePlan, floridaToItaly, parseHHMM, periodOf } from '../lib/time';
import { KIND_LABEL } from './MapView';

type SetState = (fn: (s: UserState) => UserState) => void;

interface Props {
  day: Day;
  state: UserState;
  setState: SetState;
  legStates: Record<string, RouteState>;
  visitNo: Record<string, number>;
  onFocusPlace: (id: string) => void;
  onFocusLeg: (id: string) => void;
  onRetryRouting: () => void;
}

const PERIOD_LABEL = { mattina: 'Mattina', pomeriggio: 'Pomeriggio', sera: 'Sera' } as const;

/** Il 27 la tratta di ritorno si sposta nella fascia dell'orario di partenza calcolato. */
function programFor(day: Day, departure: string | null): Day['program'] {
  if (day.id !== 'd27' || !departure) return day.program;
  const all = [...day.program.mattina, ...day.program.pomeriggio, ...day.program.sera];
  const drive = all.find((i) => i.type === 'drive')!;
  const rest = all.filter((i) => i !== drive);
  const p = periodOf(parseHHMM(departure)!);
  const out: Day['program'] = { mattina: [], pomeriggio: [], sera: [] };
  out[p].push({ ...drive, time: departure });
  // Le attività dopo la guida seguono: nella stessa fascia o in quella successiva.
  const after = p === 'mattina' ? 'pomeriggio' : 'sera';
  out[after].push(...rest);
  return out;
}

export default function DayView(props: Props) {
  const { day, state, setState } = props;
  const plan = departurePlan(state.flightTime, TRIP.returnMarginHours, TRIP.returnDriveHours, TRIP.exampleFlightTime);
  const program = programFor(day, day.id === 'd27' ? plan.departure : null);
  const kmInitial = day.legs.reduce((s, l) => s + l.km, 0);
  const routed = day.legs.map((l) => props.legStates[l.id]);
  const allRouted = routed.length > 0 && routed.every((r) => r?.status === 'ok');
  const kmRouted = allRouted ? routed.reduce((s, r) => s + (r.status === 'ok' ? r.route.km : 0), 0) : null;

  return (
    <article className="day" aria-labelledby={`title-${day.id}`}>
      <header className="day-head">
        <p className="day-date">{fmtDateLong(day.date)}</p>
        <h2 id={`title-${day.id}`}>{day.title}</h2>
        <p className="day-summary">{day.summary}</p>
        <div className="day-stats">
          {day.legs.length ? (
            <>
              <span className="stat">
                <b data-testid="day-km">{fmtKm(kmInitial)}</b> in auto · stima iniziale
              </span>
              {kmRouted !== null && (
                <span className="stat stat-routed">
                  <b>{fmtKm(kmRouted)}</b> calcolati dal routing
                </span>
              )}
              <span className="stat">{day.legs.length === 1 ? '1 tratta' : `${day.legs.length} tratte`}</span>
            </>
          ) : (
            <span className="stat">Nessun percorso in auto</span>
          )}
        </div>
        <p className="tz-note">
          Orari in {day.timezone === 'italia' ? TRIP.italyTzLabel : TRIP.floridaTzLabel}.{' '}
          {day.timezone === 'florida' && <>Gli orari con l’etichetta <span className="chip-proposed">proposto</span> sono indicativi e flessibili.</>}
        </p>
      </header>

      {day.id === 'd27' && <FlightCard state={state} setState={setState} />}
      {day.id === 'd28' && <MilanCard state={state} setState={setState} />}

      {(['mattina', 'pomeriggio', 'sera'] as const).map((p) =>
        program[p].length ? (
          <section key={p} className="period" aria-label={PERIOD_LABEL[p]}>
            <h3 className={`period-title period-${p}`}>{PERIOD_LABEL[p]}</h3>
            <ol className="items">
              {program[p].map((item, i) => (
                <li key={i}>
                  <Item item={item} {...props} departure={day.id === 'd27' ? plan : null} />
                </li>
              ))}
            </ol>
          </section>
        ) : null,
      )}

      <section className="period" aria-label="Pernottamento">
        <h3 className="period-title period-notte">Pernottamento</h3>
        {day.hotelId ? (
          <HotelCard hotelId={day.hotelId} state={state} setState={setState} onFocusPlace={props.onFocusPlace} legs={day.legs} />
        ) : (
          <div className="card muted-card">{day.overnightNote}</div>
        )}
      </section>

      {day.tips?.length ? (
        <section className="period" aria-label="Consigli">
          <h3 className="period-title">Consigli</h3>
          <ul className="tips">
            {day.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="period" aria-label="Note">
        <h3 className="period-title">Note</h3>
        <label className="sr-only" htmlFor={`notes-${day.id}`}>
          Note del giorno
        </label>
        <textarea
          id={`notes-${day.id}`}
          className="notes"
          rows={4}
          placeholder="Appunti, prenotazioni, idee… (salvati su questo dispositivo)"
          value={state.notes[day.id] ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            setState((s) => ({ ...s, notes: { ...s.notes, [day.id]: v } }));
          }}
        />
      </section>
    </article>
  );
}

function TimeTag({ time, recommended }: { time?: string; recommended?: boolean }) {
  if (!time) return null;
  return (
    <span className="time">
      {time}
      {/^\d/.test(time) && <span className={recommended ? 'chip-recommended' : 'chip-proposed'}>{recommended ? 'consigliato' : 'proposto'}</span>}
    </span>
  );
}

function Item(props: Props & { item: ProgramItem; departure: ReturnType<typeof departurePlan> | null }) {
  const { item, day, state, setState } = props;
  if (item.type === 'drive') {
    const leg = day.legs.find((l) => l.id === item.legId)!;
    return (
      <LegCard
        leg={leg}
        time={item.time}
        recommended={Boolean(props.departure)}
        departure={props.departure}
        state={state}
        routeState={props.legStates[leg.id]}
        onFocusPlace={props.onFocusPlace}
        onFocusLeg={props.onFocusLeg}
        onRetry={props.onRetryRouting}
      />
    );
  }
  if (item.type === 'walk') {
    return (
      <div className="card walk-card">
        <div className="card-kind">
          <span aria-hidden="true">🚶</span> A piedi <TimeTag time={item.time} />
        </div>
        <div className="card-title">{item.title}</div>
        {item.distance && <div className="walk-dist">{item.distance}</div>}
        {item.text && <p>{item.text}</p>}
      </div>
    );
  }
  if (item.type === 'info') {
    return (
      <div className="card info-card">
        <div className="card-kind">
          <TimeTag time={item.time} />
        </div>
        <div className="card-title">{item.title}</div>
        {item.text && <p>{item.text}</p>}
      </div>
    );
  }
  const p = resolvePlace(item.placeId, state);
  const key = `${day.id}:${p.id}`;
  const done = Boolean(state.done[key]);
  const n = props.visitNo[p.id];
  return (
    <div className={`card place-card ${done ? 'is-done' : ''}`} data-places={p.id}>
      <div className="card-kind">
        <span className={`mk mk-inline mk-${p.kind}`} aria-hidden="true">
          {n ?? markerSymbol(p.kind)}
        </span>
        {KIND_LABEL[p.kind]} <TimeTag time={item.time} />
      </div>
      <div className="place-head">
        <button type="button" className="card-title linklike" onClick={() => props.onFocusPlace(p.id)}>
          {p.name}
        </button>
        {p.kind === 'visit' && (
          <label className="check">
            <input
              type="checkbox"
              aria-label={`Visita completata: ${p.name}`}
              checked={done}
              onChange={(e) => {
                const v = e.target.checked;
                setState((s) => ({ ...s, done: { ...s.done, [key]: v } }));
              }}
            />
            <span>{done ? 'Fatto' : 'Da fare'}</span>
          </label>
        )}
      </div>
      {item.text && <p className="item-text">{item.text}</p>}
      <PlaceDetails p={p} onFocusPlace={props.onFocusPlace} />
    </div>
  );
}

export function markerSymbol(kind: string) {
  return { airport: '✈', rental: 'A', hotel: 'H', parking: 'P', visit: '•', waypoint: '›' }[kind] ?? '•';
}

function PlaceDetails({ p, onFocusPlace }: { p: ResolvedPlace; onFocusPlace: (id: string) => void }) {
  return (
    <>
      {p.description && <p>{p.description}</p>}
      <dl className="facts">
        {p.suggestedTime && (
          <>
            <dt>Tempo suggerito</dt>
            <dd>{p.suggestedTime}</dd>
          </>
        )}
        <dt>Indirizzo</dt>
        <dd>{p.address}</dd>
        {p.access && (
          <>
            <dt>Accesso</dt>
            <dd>{p.access}</dd>
          </>
        )}
      </dl>
      {p.unverified?.length ? (
        <div className="verify">
          <b>Da verificare:</b>
          <ul>
            {p.unverified.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="actions">
        {hasCoords(p) && (
          <button type="button" className="btn btn-ghost" onClick={() => onFocusPlace(p.id)}>
            📍 Sulla mappa
          </button>
        )}
        <a className="btn btn-ghost" href={googleMapsPlaceUrl(p)} target="_blank" rel="noopener">
          Apri in Google Maps
        </a>
        {p.links?.map((l) => (
          <a key={l.url} className="btn btn-ghost" href={l.url} target="_blank" rel="noopener">
            {l.label} ↗
          </a>
        ))}
      </div>
    </>
  );
}

function LegCard(props: {
  leg: Leg;
  time?: string;
  recommended: boolean;
  departure: ReturnType<typeof departurePlan> | null;
  state: UserState;
  routeState?: RouteState;
  onFocusPlace: (id: string) => void;
  onFocusLeg: (id: string) => void;
  onRetry: () => void;
}) {
  const { leg, state, routeState: rs } = props;
  const pts = legPoints(leg, state);
  const from = pts[0];
  const to = pts[pts.length - 1];
  const via = pts.slice(1, -1);
  const replaced = legUsesReplacedHotel(leg, state);
  const url = googleMapsDirUrl(from, to, via);

  return (
    <div className="card drive-card" data-places={pts.map((p) => p.id).join(' ')} data-leg={leg.id}>
      <div className="card-kind">
        <span aria-hidden="true">🚗</span> Tratta in auto <TimeTag time={props.time} recommended={props.recommended} />
        {props.departure && (
          <span className="dep-note">
            {props.departure.isExample ? 'esempio con volo alle 20:00' : `volo alle ${props.departure.flight}`}
          </span>
        )}
      </div>
      <div className="route-line">
        <button type="button" className="stop" onClick={() => props.onFocusPlace(from.id)}>
          {from.name}
        </button>
        {via.map((v) => (
          <span key={v.id} className="via">
            <span aria-hidden="true">→</span>{' '}
            <button type="button" className="stop stop-via" onClick={() => props.onFocusPlace(v.id)}>
              via {v.name}
            </button>
          </span>
        ))}
        <span aria-hidden="true">→</span>
        <button type="button" className="stop" onClick={() => props.onFocusPlace(to.id)}>
          {to.name}
        </button>
      </div>
      <div className="km-row">
        <span className={`km-initial ${replaced ? 'is-stale' : ''}`}>
          <b>{fmtKm(leg.km)}</b> stima iniziale
        </span>
        {rs?.status === 'ok' && (
          <span className="km-routed" data-testid="km-routed">
            <b>{fmtKm(rs.route.km, 1)}</b> · {fmtDuration(rs.route.minutes)} senza soste · calcolato dal routing (OSRM)
          </span>
        )}
        {rs?.status === 'loading' && <span className="km-pending">Calcolo del percorso…</span>}
      </div>
      {leg.note && <p className="item-text">{leg.note}</p>}
      {replaced && rs?.status !== 'ok' && (
        <p className="warn" role="status">
          Hotel sostituito: la stima di {fmtKm(leg.km)} si riferiva all’hotel originale e va aggiornata.
        </p>
      )}
      {replaced && rs?.status === 'ok' && <p className="ok-note">Hotel sostituito: km e percorso ricalcolati.</p>}
      {rs?.status === 'error' && (
        <p className="warn" role="status">
          Percorso stradale non disponibile ({rs.message}). Sulla mappa restano solo le tappe; la navigazione funziona.{' '}
          <button type="button" className="linklike" onClick={props.onRetry}>
            Riprova
          </button>
        </p>
      )}
      {rs?.status === 'no-coords' && (
        <p className="warn" role="status">
          Coordinate mancanti per {rs.missing.join(', ')}: impossibile calcolare il percorso. La navigazione usa l’indirizzo.
        </p>
      )}
      <div className="actions">
        <a className="btn btn-nav" href={url} target="_blank" rel="noopener" data-testid={`nav-${leg.id}`}>
          Naviga con Google Maps
        </a>
        {rs?.status === 'ok' && (
          <button type="button" className="btn btn-ghost" onClick={() => props.onFocusLeg(leg.id)}>
            Percorso sulla mappa
          </button>
        )}
      </div>
    </div>
  );
}

function HotelCard(props: { hotelId: string; state: UserState; setState: SetState; onFocusPlace: (id: string) => void; legs: Leg[] }) {
  const { hotelId, state, setState } = props;
  const h = resolvePlace(hotelId, state);
  const [editing, setEditing] = useState(false);
  const booked = h.booking === 'prenotato';

  const setBooking = (b: 'da-prenotare' | 'prenotato') =>
    setState((s) =>
      s.hotels[hotelId]
        ? { ...s, hotels: { ...s.hotels, [hotelId]: { ...s.hotels[hotelId], booking: b } } }
        : { ...s, bookings: { ...s.bookings, [hotelId]: b } },
    );

  return (
    <div className="card hotel-card" data-places={h.id}>
      <div className="card-kind">
        <span className="mk mk-inline mk-hotel" aria-hidden="true">
          H
        </span>
        Hotel {h.overridden && <span className="chip-custom">sostituito da voi</span>}
      </div>
      <div className="place-head">
        <button type="button" className="card-title linklike" onClick={() => props.onFocusPlace(h.id)}>
          {h.name}
        </button>
        <span className={`badge ${booked ? 'badge-ok' : 'badge-todo'}`}>{booked ? 'Prenotato' : 'Da prenotare'}</span>
      </div>
      {editing ? (
        <HotelForm
          hotelId={hotelId}
          current={h}
          onCancel={() => setEditing(false)}
          onSave={(o) => {
            setState((s) => ({ ...s, hotels: { ...s.hotels, [hotelId]: o } }));
            setEditing(false);
          }}
        />
      ) : (
        <>
          <PlaceDetails p={h} onFocusPlace={props.onFocusPlace} />
          <div className="actions">
            <button type="button" className="btn btn-ghost" onClick={() => setBooking(booked ? 'da-prenotare' : 'prenotato')}>
              {booked ? 'Segna «Da prenotare»' : 'Segna «Prenotato»'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>
              Sostituisci hotel
            </button>
            {h.overridden && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  setState((s) => {
                    const hotels = { ...s.hotels };
                    delete hotels[hotelId];
                    return { ...s, hotels };
                  })
                }
              >
                Ripristina hotel proposto
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function HotelForm(props: {
  hotelId: string;
  current: ResolvedPlace;
  onCancel: () => void;
  onSave: (o: HotelOverride) => void;
}) {
  const c = props.current;
  const [name, setName] = useState(c.overridden ? c.name : '');
  const [address, setAddress] = useState(c.overridden ? c.address : '');
  const [url, setUrl] = useState(c.overridden ? c.links?.[0]?.url ?? '' : '');
  const [coords, setCoords] = useState(c.overridden && hasCoords(c) ? `${c.lat}, ${c.lng}` : '');
  const [booking, setBooking] = useState<HotelOverride['booking']>(c.booking ?? 'da-prenotare');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !address.trim()) {
      setMsg('Inserite almeno nome e indirizzo.');
      return;
    }
    let lat: number | undefined;
    let lng: number | undefined;
    const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(coords);
    if (coords.trim() && !m) {
      setMsg('Coordinate non valide: usate il formato «25.44, -80.47» oppure lasciate vuoto.');
      return;
    }
    if (m) {
      lat = Number(m[1]);
      lng = Number(m[2]);
    } else {
      setBusy(true);
      setMsg('Cerco le coordinate dell’indirizzo…');
      const g = await geocode(address);
      setBusy(false);
      if (g) {
        lat = g.lat;
        lng = g.lng;
      }
    }
    props.onSave({ name: name.trim(), address: address.trim(), url: url.trim() || undefined, lat, lng, booking });
  }

  return (
    <form className="hotel-form" onSubmit={submit}>
      <p className="item-text">
        Il nuovo hotel sostituisce «{c.name}» in tutte le giornate e nei collegamenti di navigazione delle tratte collegate.
      </p>
      <label>
        Nome hotel
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="es. Days Inn Florida City" required />
      </label>
      <label>
        Indirizzo completo
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="via, città, FL, CAP" required />
      </label>
      <label>
        Link (facoltativo)
        <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </label>
      <label>
        Coordinate (facoltative)
        <input value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="lat, lng — vuoto = ricerca automatica" />
      </label>
      <label>
        Stato
        <select value={booking} onChange={(e) => setBooking(e.target.value as HotelOverride['booking'])}>
          <option value="da-prenotare">Da prenotare</option>
          <option value="prenotato">Prenotato</option>
        </select>
      </label>
      {msg && <p className="item-text" role="status">{msg}</p>}
      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvataggio…' : 'Salva hotel'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={props.onCancel}>
          Annulla
        </button>
      </div>
    </form>
  );
}

function FlightCard({ state, setState }: { state: UserState; setState: SetState }) {
  const plan = departurePlan(state.flightTime, TRIP.returnMarginHours, TRIP.returnDriveHours, TRIP.exampleFlightTime);
  const it = floridaToItaly(plan.flight);
  return (
    <section className="card flight-card" aria-label="Volo di ritorno">
      <div className="card-kind">
        <span aria-hidden="true">✈</span> Volo di ritorno · Miami → Milano
      </div>
      <label className="flight-input">
        Orario di decollo da MIA (ora locale Florida)
        <input
          type="time"
          value={state.flightTime}
          data-testid="flight-time"
          onChange={(e) => {
            const v = e.target.value;
            setState((s) => ({ ...s, flightTime: v }));
          }}
        />
      </label>
      {state.flightTime && (
        <button type="button" className="linklike" onClick={() => setState((s) => ({ ...s, flightTime: '' }))}>
          Cancella orario
        </button>
      )}
      <div className="departure" data-testid="departure">
        <span className="departure-label">Partenza consigliata da Big Pine Key</span>
        <span className="departure-time">{plan.departure}</span>
        <span className="departure-sub">
          {plan.isExample
            ? 'Esempio: con volo alle 20:00 partite entro le 12:00. Inserite l’orario reale per aggiornare.'
            : `Decollo ${plan.flight} − 8 ore di margine.`}
        </span>
      </div>
      {plan.previousDay && (
        <p className="warn" role="alert">
          Con questo orario la partenza cadrebbe il giorno prima (26 febbraio): rivedete il programma di Key West.
        </p>
      )}
      <ul className="tips">
        <li>
          Margine di pianificazione: {TRIP.returnMarginHours} ore prima del decollo. Comprende circa {TRIP.returnDriveHours} ore di guida
          senza soste (210 km), soste, rifornimento, riconsegna dell’auto, MIA Mover e controlli in aeroporto.
        </li>
        <li>
          Senza soste arrivereste al Rental Car Center verso le {plan.arrivalNoStops}.
        </li>
        {it && (
          <li>
            Decollo {plan.flight} in Florida = {it.time} {it.nextDay ? 'di domenica 28' : 'di sabato 27'} in Italia.
          </li>
        )}
      </ul>
    </section>
  );
}

function MilanCard({ state, setState }: { state: UserState; setState: SetState }) {
  return (
    <section className="card flight-card" aria-label="Arrivo a Milano">
      <div className="card-kind">
        <span aria-hidden="true">✈</span> Arrivo a Milano
      </div>
      <label className="flight-input">
        Orario di arrivo a Milano ({TRIP.italyTzLabel})
        <input
          type="time"
          value={state.milanArrival}
          onChange={(e) => {
            const v = e.target.value;
            setState((s) => ({ ...s, milanArrival: v }));
          }}
        />
      </label>
      <p className="item-text">
        {state.milanArrival
          ? `Arrivo previsto domenica 28 febbraio alle ${state.milanArrival}, ora italiana.`
          : 'Orario da inserire secondo il vostro volo.'}
      </p>
    </section>
  );
}
