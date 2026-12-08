import { useState } from 'react';
import { TRIP, days } from '../data/itinerary';
import { fmtKm } from '../lib/format';
import { resolvePlace } from '../lib/resolve';
import { DEFAULT_ROUTING_BASE, routingBase, type RouteState } from '../lib/routing';
import { ROUTING_BASE_KEY, type UserState } from '../lib/storage';

interface Props {
  state: UserState;
  legStates: Record<string, RouteState>;
  onOpenDay: (id: string) => void;
  onRetryRouting: () => void;
  onClearRoutes: () => void;
  onResetAll: () => void;
}

export default function Summary({ state, legStates, onOpenDay, onRetryRouting, onClearRoutes, onResetAll }: Props) {
  const total = days.reduce((s, d) => s + d.legs.reduce((a, l) => a + l.km, 0), 0);
  const allLegs = days.flatMap((d) => d.legs);
  const okLegs = allLegs.filter((l) => legStates[l.id]?.status === 'ok');
  const routedTotal = okLegs.reduce((s, l) => {
    const r = legStates[l.id];
    return s + (r?.status === 'ok' ? r.route.km : 0);
  }, 0);
  const [base, setBase] = useState(routingBase());

  return (
    <div className="summary">
      <section className="card">
        <h2>Chilometri giorno per giorno</h2>
        <p className="item-text">Stime iniziali indicative su strada. Le colonne «routing» sono calcolate dal servizio OSRM quando disponibile.</p>
        <div className="table-wrap">
          <table className="km-table">
            <thead>
              <tr>
                <th scope="col">Giorno</th>
                <th scope="col">Tratte (stima iniziale)</th>
                <th scope="col" className="num">Totale</th>
                <th scope="col" className="num">Routing</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const km = d.legs.reduce((s, l) => s + l.km, 0);
                const rs = d.legs.map((l) => legStates[l.id]);
                const routed = rs.length && rs.every((r) => r?.status === 'ok')
                  ? rs.reduce((s, r) => s + (r?.status === 'ok' ? r.route.km : 0), 0)
                  : null;
                return (
                  <tr key={d.id}>
                    <th scope="row">
                      <button type="button" className="linklike" onClick={() => onOpenDay(d.id)}>
                        {d.short}
                      </button>
                    </th>
                    <td>{d.legs.length ? d.legs.map((l) => `${l.km}`).join(' + ') + ' km' : '—'}</td>
                    <td className="num">{d.legs.length ? fmtKm(km) : '—'}</td>
                    <td className="num">{routed !== null ? fmtKm(routed) : d.legs.length ? 'n.d.' : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Totale</th>
                <td>circa {fmtKm(TRIP.approxTotalKm)}</td>
                <td className="num" data-testid="total-km">
                  {fmtKm(total)}
                </td>
                <td className="num">
                  {okLegs.length === allLegs.length ? fmtKm(routedTotal) : `${okLegs.length}/${allLegs.length} tratte`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Hotel</h2>
        <p className="item-text">Opzioni economiche con parcheggio gratuito da verificare in prenotazione. Si sostituiscono dalla scheda del giorno.</p>
        <ul className="hotel-list">
          {days
            .filter((d) => d.hotelId)
            .map((d) => {
              const h = resolvePlace(d.hotelId!, state);
              return (
                <li key={d.id}>
                  <button type="button" className="linklike" onClick={() => onOpenDay(d.id)}>
                    Notte {d.short}
                  </button>
                  <span>{h.name.replace(/\//g, '/\u200b')}</span>
                  <span className={`badge ${h.booking === 'prenotato' ? 'badge-ok' : 'badge-todo'}`}>
                    {h.booking === 'prenotato' ? 'Prenotato' : 'Da prenotare'}
                  </span>
                </li>
              );
            })}
        </ul>
      </section>

      <section className="card">
        <h2>Routing e dati</h2>
        <p className="item-text">
          I percorsi stradali sono calcolati da un servizio gratuito (OSRM su dati OpenStreetMap) e salvati sul dispositivo. Se il servizio
          non risponde, l’itinerario e i pulsanti di navigazione restano disponibili.
        </p>
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={onRetryRouting}>
            Riprova routing
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClearRoutes}>
            Ricalcola tutti i percorsi
          </button>
        </div>
        <details>
          <summary>Servizio di routing (avanzato)</summary>
          <label className="flight-input">
            Indirizzo del server OSRM
            <input value={base} onChange={(e) => setBase(e.target.value)} />
          </label>
          <div className="actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                if (base.trim() && base.trim() !== DEFAULT_ROUTING_BASE) localStorage.setItem(ROUTING_BASE_KEY, base.trim());
                else localStorage.removeItem(ROUTING_BASE_KEY);
                onClearRoutes();
              }}
            >
              Usa questo server
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                localStorage.removeItem(ROUTING_BASE_KEY);
                setBase(DEFAULT_ROUTING_BASE);
                onClearRoutes();
              }}
            >
              Server predefinito
            </button>
          </div>
        </details>
        <div className="actions">
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (confirm('Cancellare note, spunte, hotel sostituiti e orari salvati su questo dispositivo?')) onResetAll();
            }}
          >
            Cancella tutte le modifiche
          </button>
        </div>
      </section>
    </div>
  );
}
