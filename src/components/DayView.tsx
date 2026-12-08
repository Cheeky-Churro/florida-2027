import { useState, type CSSProperties, type ReactNode } from 'react';
import { TRIP, places, type Day, type Leg, type ProgramItem } from '../data/itinerary';
import { fmtDateLong, fmtDuration, fmtKm } from '../lib/format';
import { geocode } from '../lib/geocode';
import { googleMapsDirUrl, googleMapsPlaceUrl } from '../lib/nav';
import { PERIODS, doneKey, itemId, nextEntry, programFor, type FlowEntry } from '../lib/progress';
import { hasCoords, legPoints, legUsesReplacedHotel, resolvePlace, shortName, type ResolvedPlace } from '../lib/resolve';
import type { RouteState } from '../lib/routing';
import type { HotelOverride, UserState } from '../lib/storage';
import { departurePlan, floridaToItaly } from '../lib/time';
import {
  IconAlert,
  IconBed,
  IconCar,
  IconCheck,
  IconChevron,
  IconExternal,
  IconInfo,
  IconNavigate,
  IconPin,
  IconPlane,
  IconWalk,
} from './Icons';
import { KIND_LABEL } from './MapView';
import { DAY_COLORS } from './theme';

type SetState = (fn: (s: UserState) => UserState) => void;

export interface DayProps {
  day: Day;
  state: UserState;
  setState: SetState;
  legStates: Record<string, RouteState>;
  visitNo: Record<string, number>;
  onFocusPlace: (id: string) => void;
  onFocusLeg: (id: string) => void;
  onRetryRouting: () => void;
  openId: string | null;
  setOpenId: (id: string | null) => void;
}

const PERIOD_LABEL = { mattina: 'Mattina', pomeriggio: 'Pomeriggio', sera: 'Sera' } as const;

export function dayStyle(dayId: string): CSSProperties {
  return { '--day': DAY_COLORS[dayId] } as CSSProperties;
}

export function markerSymbol(kind: string) {
  return { airport: '', rental: 'A', hotel: 'H', parking: 'P', visit: '', waypoint: '' }[kind] ?? '';
}

function toggleDone(setState: SetState, key: string, value?: boolean) {
  setState((s) => ({ ...s, done: { ...s.done, [key]: value ?? !s.done[key] } }));
}

/* ———————————————————— Testata del giorno + prossimo passo ———————————————————— */

export function DayHeader(props: DayProps) {
  const { day, state, legStates } = props;
  const kmInitial = day.legs.reduce((s, l) => s + l.km, 0);
  const routed = day.legs.map((l) => legStates[l.id]);
  const allRouted = routed.length > 0 && routed.every((r) => r?.status === 'ok');
  const kmRouted = allRouted ? routed.reduce((s, r) => s + (r.status === 'ok' ? r.route.km : 0), 0) : null;
  const hotel = day.hotelId ? resolvePlace(day.hotelId, state) : null;

  return (
    <header className="facade" style={dayStyle(day.id)}>
      <h2 className="facade-title" id={`title-${day.id}`}>
        {day.title}
      </h2>
      <p className="facade-date">{fmtDateLong(day.date)}</p>
      <p className="facade-stats">
        {day.legs.length ? (
          <>
            <span data-testid="day-km">{fmtKm(kmInitial)} stimati</span>
            {kmRouted !== null && <span>{fmtKm(kmRouted)} calcolati</span>}
            <span>{day.legs.length === 1 ? '1 tratta' : `${day.legs.length} tratte`}</span>
          </>
        ) : (
          <span>Nessun percorso in auto</span>
        )}
        {hotel && <span>Notte: {shortName(hotel)}</span>}
      </p>
      <p className="facade-tz">
        {day.timezone === 'italia'
          ? `Orari in ${TRIP.italyTzLabel}.`
          : 'Orari proposti e flessibili, in ora locale della Florida (EST, UTC−5).'}
      </p>
    </header>
  );
}

export function NextCard(props: DayProps) {
  const { day, state, setState } = props;
  if (day.id === 'd28') return <MilanCard state={state} setState={setState} />;
  const next = nextEntry(day, state.flightTime, state.done);
  const flight = day.id === 'd27' ? <FlightCard state={state} setState={setState} /> : null;

  if (!next) {
    const hotel = day.hotelId ? resolvePlace(day.hotelId, state) : null;
    return (
      <>
        <section className="next next-done" aria-label="Giornata completata">
          <div className="next-body">
            <h3 className="next-title">Giornata completata</h3>
            <p className="next-meta">{hotel ? `Buon riposo al ${shortName(hotel)}.` : day.overnightNote}</p>
          </div>
          {hotel && (
            <div className="next-actions">
              <a className="btn btn-primary btn-wide" href={googleMapsPlaceUrl(hotel)} target="_blank" rel="noopener">
                <IconPin /> Indicazioni per l’hotel
              </a>
            </div>
          )}
        </section>
        {flight}
      </>
    );
  }
  return (
    <>
      {flight}
      <NextBody {...props} entry={next} />
    </>
  );
}

function NextBody(props: DayProps & { entry: FlowEntry }) {
  const { day, state, setState, legStates, entry } = props;
  const item = entry.item;
  const recommended = day.id === 'd27' && item.type === 'drive';
  const time = item.time ? <TimeCell time={item.time} recommended={recommended} big /> : null;

  if (item.type === 'drive') {
    const leg = day.legs.find((l) => l.id === item.legId)!;
    const pts = legPoints(leg, state);
    const rs = legStates[leg.id];
    return (
      <section className="next" aria-labelledby="next-title" data-testid="next-card">
        <div className="next-head">
          {time}
          <div className="next-body">
            <h3 className="next-title" id="next-title">
              <span className="sr-only">Prossimo: </span>
              {shortName(pts[0])} <span className="to">→</span> {shortName(pts[pts.length - 1])}
            </h3>
            <p className="next-meta">
              <span>
                {fmtKm(leg.km)}
                {rs?.status === 'ok' && <> · circa {fmtDuration(rs.route.minutes)}</>}
                {pts.length > 2 && <> · via {pts.slice(1, -1).map(shortName).join(', ')}</>}
              </span>
            </p>
          </div>
        </div>
        <div className="next-actions">
          <a className="btn btn-primary btn-wide" href={googleMapsDirUrl(pts[0], pts[pts.length - 1], pts.slice(1, -1))} target="_blank" rel="noopener">
            <IconNavigate /> Naviga con Google Maps
          </a>
          <button type="button" className="btn btn-quiet" onClick={() => toggleDone(setState, entry.key, true)}>
            <IconCheck /> Arrivati
          </button>
        </div>
      </section>
    );
  }

  const p = resolvePlace((item as Extract<ProgramItem, { type: 'visit' }>).placeId, state);
  return (
    <section className="next" aria-labelledby="next-title" data-testid="next-card">
      <div className="next-head">
        {time}
        <div className="next-body">
          <h3 className="next-title" id="next-title">
            <span className="sr-only">Prossimo: </span>
            {shortName(p)}
          </h3>
          <p className="next-meta">{p.suggestedTime ? `Tempo suggerito: ${p.suggestedTime}` : KIND_LABEL[p.kind]}</p>
        </div>
      </div>
      <div className="next-actions">
        <button type="button" className="btn btn-primary btn-wide" onClick={() => toggleDone(setState, entry.key, true)}>
          <IconCheck /> Fatto
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => props.setOpenId(itemId(item, entry.index))}>
          <IconInfo /> Dettagli
        </button>
        {hasCoords(p) && (
          <button type="button" className="btn btn-quiet" onClick={() => props.onFocusPlace(p.id)}>
            <IconPin /> Mappa
          </button>
        )}
      </div>
    </section>
  );
}

function TimeCell({ time, recommended, big }: { time?: string; recommended?: boolean; big?: boolean }) {
  const numeric = time && /^\d/.test(time);
  return (
    <div className={`time-cell ${big ? 'time-big' : ''} ${time && !numeric ? 'time-dur' : ''}`}>
      <span className="time-val">{time ?? ''}</span>
      {numeric && <span className={recommended ? 'time-tag time-rec' : 'time-tag'}>{recommended ? 'consigliato' : 'proposto'}</span>}
    </div>
  );
}

/* ———————————————————— Programma ———————————————————— */

export function DayProgram(props: DayProps) {
  const { day, state, setState } = props;
  const program = programFor(day, state.flightTime);
  const next = nextEntry(day, state.flightTime, state.done);
  let index = 0;

  return (
    <div className="program-body" style={dayStyle(day.id)}>
      {PERIODS.map((p) => {
        const items = program[p].map((item) => ({ item, index: index++ }));
        if (!items.length) return null;
        return (
          <section key={p} className="period" aria-labelledby={`p-${day.id}-${p}`}>
            <h3 className="period-title" id={`p-${day.id}-${p}`}>
              {PERIOD_LABEL[p]}
            </h3>
            <ol className="rows">
              {items.map(({ item, index: i }) => (
                <Row key={i} {...props} item={item} index={i} isNext={next?.index === i} />
              ))}
            </ol>
          </section>
        );
      })}

      <section className="period" aria-labelledby={`p-${day.id}-notte`}>
        <h3 className="period-title" id={`p-${day.id}-notte`}>
          Pernottamento
        </h3>
        {day.hotelId ? (
          <HotelCard hotelId={day.hotelId} state={state} setState={setState} onFocusPlace={props.onFocusPlace} />
        ) : (
          <p className="plain-note">{day.overnightNote}</p>
        )}
      </section>

      {day.tips?.length ? (
        <section className="period" aria-labelledby={`p-${day.id}-tips`}>
          <h3 className="period-title" id={`p-${day.id}-tips`}>
            Consigli
          </h3>
          <ul className="tips">
            {day.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="period" aria-labelledby={`p-${day.id}-notes`}>
        <h3 className="period-title" id={`p-${day.id}-notes`}>
          <label htmlFor={`notes-${day.id}`}>Note</label>
        </h3>
        <textarea
          id={`notes-${day.id}`}
          className="notes"
          rows={3}
          placeholder="Appunti, codici di prenotazione, idee… (salvati su questo telefono)"
          value={state.notes[day.id] ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            setState((s) => ({ ...s, notes: { ...s.notes, [day.id]: v } }));
          }}
        />
      </section>
    </div>
  );
}

function Row(props: DayProps & { item: ProgramItem; index: number; isNext: boolean }) {
  const { item, index, day, state, setState, openId, setOpenId, isNext } = props;
  const id = itemId(item, index);
  const open = openId === id;
  const toggle = () => setOpenId(open ? null : id);
  const key = doneKey(day.id, item);
  const done = key ? Boolean(state.done[key]) : false;
  const recommended = day.id === 'd27' && item.type === 'drive';

  let icon: ReactNode;
  let title: ReactNode;
  let meta: ReactNode = null;
  let trailing: ReactNode = null;
  let detail: ReactNode = null;
  let places = '';
  let kind = item.type as string;

  if (item.type === 'drive') {
    const leg = day.legs.find((l) => l.id === item.legId)!;
    const pts = legPoints(leg, state);
    const rs = props.legStates[leg.id];
    const stale = legUsesReplacedHotel(leg, state) && rs?.status !== 'ok';
    places = pts.map((p) => p.id).join(' ');
    icon = <IconCar />;
    title = (
      <>
        {shortName(pts[0])} <span className="to">→</span> {shortName(pts[pts.length - 1])}
      </>
    );
    meta = (
      <>
        {fmtKm(leg.km)}
        {rs?.status === 'ok' && <> · circa {fmtDuration(rs.route.minutes)}</>}
        {stale && <span className="meta-warn"> · stima da aggiornare</span>}
        {rs?.status === 'error' && <span className="meta-warn"> · percorso non disponibile</span>}
      </>
    );
    trailing = (
      <a
        className="row-act row-nav"
        href={googleMapsDirUrl(pts[0], pts[pts.length - 1], pts.slice(1, -1))}
        target="_blank"
        rel="noopener"
        aria-label={`Naviga con Google Maps: ${shortName(pts[0])} → ${shortName(pts[pts.length - 1])}`}
        data-testid={`nav-${leg.id}`}
      >
        <IconNavigate />
      </a>
    );
    detail = (
      <LegDetail {...props} leg={leg} pts={pts} rs={rs} done={done} doneKey={key!} />
    );
  } else if (item.type === 'visit') {
    const p = resolvePlace(item.placeId, state);
    places = p.id;
    kind = p.kind === 'visit' ? 'visit' : 'place';
    const n = props.visitNo[p.id];
    icon = p.kind === 'visit' ? <span className="num">{n}</span> : p.kind === 'airport' ? <IconPlane /> : <span className="letter">{markerSymbol(p.kind) || <IconPin />}</span>;
    title = shortName(p);
    meta = p.suggestedTime ?? KIND_LABEL[p.kind];
    trailing = (
      <button
        type="button"
        className={`row-act row-check ${done ? 'is-on' : ''}`}
        aria-pressed={done}
        aria-label={`${done ? 'Fatto' : 'Da fare'}: ${p.name}`}
        onClick={() => toggleDone(setState, key!)}
      >
        <IconCheck />
      </button>
    );
    detail = <PlaceDetail p={p} text={item.text} onFocusPlace={props.onFocusPlace} />;
  } else if (item.type === 'walk') {
    icon = <IconWalk />;
    title = item.title;
    meta = item.distance;
    if (item.text) detail = <p className="detail-text">{item.text}</p>;
  } else {
    icon = <IconInfo />;
    title = item.title;
    if (item.text) detail = <p className="detail-text">{item.text}</p>;
  }

  const isDuration = Boolean(item.time && !/^\d/.test(item.time));
  if (isDuration) meta = meta ? `${item.time} · ${meta}` : item.time;
  const expandable = Boolean(detail);
  return (
    <li
      className={`row row-${kind} ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''} ${open ? 'is-open' : ''}`}
      data-places={places || undefined}
      data-item={id}
    >
      <TimeCell time={isDuration ? undefined : item.time} recommended={recommended} />
      <span className="row-icon">{icon}</span>
      {expandable ? (
        <button type="button" className="row-main" aria-expanded={open} onClick={toggle}>
          <span className="row-title">{title}</span>
          {meta && <span className="row-meta">{meta}</span>}
          <IconChevron className="row-chev" size={18} />
        </button>
      ) : (
        <div className="row-main">
          <span className="row-title">{title}</span>
          {meta && <span className="row-meta">{meta}</span>}
        </div>
      )}
      {trailing}
      {open && detail && <div className="row-detail">{detail}</div>}
    </li>
  );
}

function LegDetail(
  props: DayProps & { leg: Leg; pts: ResolvedPlace[]; rs?: RouteState; done: boolean; doneKey: string },
) {
  const { leg, pts, rs, state, setState } = props;
  const replaced = legUsesReplacedHotel(leg, state);
  const from = pts[0];
  const to = pts[pts.length - 1];
  const via = pts.slice(1, -1);
  return (
    <>
      <div className="stops">
        {pts.map((p, i) => (
          <button key={p.id} type="button" className={`stop ${i > 0 && i < pts.length - 1 ? 'stop-via' : ''}`} onClick={() => props.onFocusPlace(p.id)}>
            {i > 0 && i < pts.length - 1 ? `via ${shortName(p)}` : shortName(p)}
          </button>
        ))}
      </div>
      <dl className="facts">
        <dt>Stima iniziale</dt>
        <dd className={replaced && rs?.status !== 'ok' ? 'is-stale' : ''}>{fmtKm(leg.km)}</dd>
        <dt>Calcolato</dt>
        <dd data-testid={rs?.status === 'ok' ? 'km-routed' : undefined}>
          {rs?.status === 'ok'
            ? `${fmtKm(rs.route.km, 1)} · ${fmtDuration(rs.route.minutes)} senza soste (routing OSRM)`
            : rs?.status === 'loading'
              ? 'calcolo in corso…'
              : 'non disponibile'}
        </dd>
        <dt>Da</dt>
        <dd>{from.address}</dd>
        <dt>A</dt>
        <dd>{to.address}</dd>
      </dl>
      {leg.note && <p className="detail-text">{leg.note}</p>}
      {replaced && rs?.status !== 'ok' && (
        <p className="alert" role="status">
          <IconAlert size={18} /> Hotel sostituito: la stima di {fmtKm(leg.km)} si riferiva all’hotel originale e va aggiornata.
        </p>
      )}
      {replaced && rs?.status === 'ok' && <p className="ok-note">Hotel sostituito: km e percorso ricalcolati.</p>}
      {rs?.status === 'error' && (
        <p className="alert" role="status">
          <IconAlert size={18} /> Percorso stradale non disponibile ({rs.message}). La mappa mostra solo le tappe; la navigazione funziona.{' '}
          <button type="button" className="linklike" onClick={props.onRetryRouting}>
            Riprova
          </button>
        </p>
      )}
      {rs?.status === 'no-coords' && (
        <p className="alert" role="status">
          <IconAlert size={18} /> Coordinate mancanti per {rs.missing.join(', ')}: niente percorso sulla mappa. La navigazione usa l’indirizzo.
        </p>
      )}
      <div className="actions">
        <a className="btn btn-primary btn-wide" href={googleMapsDirUrl(from, to, via)} target="_blank" rel="noopener">
          <IconNavigate /> Naviga con Google Maps
        </a>
        {rs?.status === 'ok' && (
          <button type="button" className="btn btn-quiet" onClick={() => props.onFocusLeg(leg.id)}>
            Percorso sulla mappa
          </button>
        )}
        <button type="button" className="btn btn-quiet" aria-pressed={props.done} onClick={() => toggleDone(setState, props.doneKey)}>
          <IconCheck /> {props.done ? 'Fatta' : 'Segna come fatta'}
        </button>
      </div>
    </>
  );
}

function PlaceDetail({ p, text, onFocusPlace }: { p: ResolvedPlace; text?: string; onFocusPlace: (id: string) => void }) {
  return (
    <>
      {text && <p className="detail-text">{text}</p>}
      {p.description && <p className="detail-text">{p.description}</p>}
      <dl className="facts">
        {p.suggestedTime && (
          <>
            <dt>Tempo</dt>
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
          <p className="verify-title">
            <IconAlert size={18} /> Da verificare
          </p>
          <ul>
            {p.unverified.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="actions">
        {hasCoords(p) && (
          <button type="button" className="btn btn-quiet" onClick={() => onFocusPlace(p.id)}>
            <IconPin /> Sulla mappa
          </button>
        )}
        <a className="btn btn-quiet" href={googleMapsPlaceUrl(p)} target="_blank" rel="noopener">
          Apri in Google Maps
        </a>
        {p.links?.map((l) => (
          <a key={l.url} className="btn btn-quiet" href={l.url} target="_blank" rel="noopener">
            {l.label} <IconExternal size={16} />
          </a>
        ))}
      </div>
    </>
  );
}

/* ———————————————————— Hotel ———————————————————— */

function HotelCard(props: { hotelId: string; state: UserState; setState: SetState; onFocusPlace: (id: string) => void }) {
  const { hotelId, state, setState } = props;
  const h = resolvePlace(hotelId, state);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const booked = h.booking === 'prenotato';

  const setBooking = (b: 'da-prenotare' | 'prenotato') =>
    setState((s) =>
      s.hotels[hotelId]
        ? { ...s, hotels: { ...s.hotels, [hotelId]: { ...s.hotels[hotelId], booking: b } } }
        : { ...s, bookings: { ...s.bookings, [hotelId]: b } },
    );

  return (
    <div className="hotel" data-places={h.id}>
      <div className="hotel-head">
        <span className="hotel-icon">
          <IconBed />
        </span>
        <div className="hotel-name">
          <p className="hotel-title">{h.name}</p>
          <p className="row-meta">
            {h.address}
            {h.overridden && ' · sostituito da voi'}
          </p>
        </div>
        <span className={`badge ${booked ? 'badge-ok' : 'badge-todo'}`}>{booked ? 'Prenotato' : 'Da prenotare'}</span>
      </div>
      {editing ? (
        <HotelForm
          current={h}
          onCancel={() => setEditing(false)}
          onSave={(o) => {
            setState((s) => ({ ...s, hotels: { ...s.hotels, [hotelId]: o } }));
            setEditing(false);
          }}
        />
      ) : (
        <>
          <p className="detail-text">{h.description}</p>
          <div className="actions">
            <a className="btn btn-quiet" href={googleMapsPlaceUrl(h)} target="_blank" rel="noopener">
              <IconPin /> Indicazioni
            </a>
            <button type="button" className="btn btn-quiet" onClick={() => setBooking(booked ? 'da-prenotare' : 'prenotato')}>
              <IconCheck /> {booked ? 'Segna «Da prenotare»' : 'Segna «Prenotato»'}
            </button>
            <button type="button" className="btn btn-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
              Altro <IconChevron size={16} className={open ? 'flip' : ''} />
            </button>
          </div>
          {open && (
            <div className="hotel-more">
              <PlaceDetail p={{ ...h, description: undefined }} onFocusPlace={props.onFocusPlace} />
              <div className="actions">
                <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}>
                  Sostituisci hotel
                </button>
                {h.overridden && (
                  <button
                    type="button"
                    className="btn btn-quiet"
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
            </div>
          )}
        </>
      )}
    </div>
  );
}

function HotelForm(props: { current: ResolvedPlace; onCancel: () => void; onSave: (o: HotelOverride) => void }) {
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
      setMsg('Coordinate non valide: usate il formato «25.44, -80.47» oppure lasciate il campo vuoto.');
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
    <form className="form" onSubmit={submit}>
      <p className="detail-text">
        Il nuovo hotel sostituisce «{places[c.id]?.name ?? c.name}» in tutte le giornate e nei collegamenti delle tratte collegate.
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
        <input value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="lat, lng · vuoto = ricerca automatica" />
      </label>
      <label>
        Stato
        <select value={booking} onChange={(e) => setBooking(e.target.value as HotelOverride['booking'])}>
          <option value="da-prenotare">Da prenotare</option>
          <option value="prenotato">Prenotato</option>
        </select>
      </label>
      {msg && (
        <p className="detail-text" role="status">
          {msg}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvataggio…' : 'Salva hotel'}
        </button>
        <button type="button" className="btn btn-quiet" onClick={props.onCancel}>
          Annulla
        </button>
      </div>
    </form>
  );
}

/* ———————————————————— Voli ———————————————————— */

function FlightCard({ state, setState }: { state: UserState; setState: SetState }) {
  const plan = departurePlan(state.flightTime, TRIP.returnMarginHours, TRIP.returnDriveHours, TRIP.exampleFlightTime);
  const it = floridaToItaly(plan.flight);
  return (
    <section className="flight" aria-labelledby="flight-title">
      <h3 className="flight-title" id="flight-title">
        <IconPlane size={20} /> Volo di ritorno Miami → Milano
      </h3>
      <div className="flight-grid">
        <label className="field">
          Decollo da MIA (ora della Florida)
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
        <div className="departure" data-testid="departure">
          <span className="departure-label">Partite da Big Pine Key entro le</span>
          <span className="departure-time">{plan.departure}</span>
        </div>
      </div>
      <p className="detail-text">
        {plan.isExample
          ? 'Esempio con volo alle 20:00. Inserite l’orario reale per aggiornare.'
          : `Decollo ${plan.flight} meno 8 ore di margine.`}{' '}
        Senza soste arrivate al Rental Car Center verso le {plan.arrivalNoStops}
        {it && `; in Italia il decollo è alle ${it.time} ${it.nextDay ? 'di domenica 28' : 'di sabato 27'}`}.
      </p>
      {state.flightTime && (
        <button type="button" className="linklike" onClick={() => setState((s) => ({ ...s, flightTime: '' }))}>
          Cancella orario
        </button>
      )}
      {plan.previousDay && (
        <p className="alert" role="alert">
          <IconAlert size={18} /> Con questo orario la partenza cadrebbe il giorno prima (26 febbraio): rivedete il programma di Key West.
        </p>
      )}
      <p className="fine">
        Il margine di {TRIP.returnMarginHours} ore comprende circa {TRIP.returnDriveHours} ore di guida (210 km), soste, rifornimento, riconsegna
        dell’auto, MIA Mover e controlli in aeroporto.
      </p>
    </section>
  );
}

function MilanCard({ state, setState }: { state: UserState; setState: SetState }) {
  return (
    <section className="flight" aria-labelledby="milan-title">
      <h3 className="flight-title" id="milan-title">
        <IconPlane size={20} /> Arrivo a Milano
      </h3>
      <label className="field">
        Orario di arrivo ({TRIP.italyTzLabel})
        <input
          type="time"
          value={state.milanArrival}
          onChange={(e) => {
            const v = e.target.value;
            setState((s) => ({ ...s, milanArrival: v }));
          }}
        />
      </label>
      <p className="detail-text">
        {state.milanArrival
          ? `Arrivo previsto domenica 28 febbraio alle ${state.milanArrival}, ora italiana.`
          : 'Orario da inserire secondo il vostro volo.'}
      </p>
    </section>
  );
}
