import { useState } from 'react'
import { airportName, flightKey, statusInfo, timeParts } from '../data/travel'
import { useTravel } from '../data/TravelContext'
import Icon from './Icon'

export default function FlightCard({ flight: f, meta = {}, onNavigate, trip = false, onRefresh, refreshing = false }) {
  const [expanded, setExpanded] = useState(false)
  const { saved, save, remove } = useTravel()
  const key = flightKey(f)
  const isSaved = saved.some(s => s.key === key)
  const [status, tone] = statusInfo(f)
  const basis = f.timeBasis || (meta.provider === 'aviationstack' ? 'airport-local' : undefined)
  const dep = timeParts(f.actual?.departure || f.estimated?.departure || f.scheduled?.departure, f.timezones?.departure, basis)
  const arr = timeParts(f.actual?.arrival || f.estimated?.arrival || f.scheduled?.arrival, f.timezones?.arrival, basis)
  const plannedDep = timeParts(f.scheduled?.departure, f.timezones?.departure, basis)
  const plannedArr = timeParts(f.scheduled?.arrival, f.timezones?.arrival, basis)
  const step = f.status === 'landed' ? 3 : f.status === 'active' ? 2 : 0
  return <article className="flight-card" aria-label={`${f.identifier} ${f.airports?.origin || ''} to ${f.airports?.destination || ''}`}>
    <header className="flight-card-header"><div className="flight-identity"><span className="airline-mark">{f.identifier?.replace(/\d/g, '').slice(0, 2)}</span><div><strong>{f.identifier}</strong><span>{f.airline || (f.manual ? 'Manually added trip' : 'Airline unavailable')} · {f.date || 'Date unavailable'}</span></div></div><span className={`status-pill status-${tone}`}><i />{status}</span></header>
    <div className="flight-journey"><div className="flight-end"><span className="airport-city">{airportName(f.airports?.origin, f.airportNames?.origin)}</span><div className="airport-time">{dep.time}</div><strong>{f.airports?.origin || '—'}</strong><span className="airport-zone">{dep.date} · {dep.zone}</span></div>
      <div className="flight-connector"><span>{f.status === 'active' ? 'Flight in progress' : f.status === 'landed' ? 'Journey completed' : 'Departure → arrival'}</span><div className="flight-line"><i /><Icon name="plane" size={23} /><i /></div><small>Times are local to each airport</small></div>
      <div className="flight-end flight-end-arrival"><span className="airport-city">{airportName(f.airports?.destination, f.airportNames?.destination)}</span><div className="airport-time">{arr.time}</div><strong>{f.airports?.destination || '—'}</strong><span className="airport-zone">{arr.date} · {arr.zone}</span></div></div>
    <div className="flight-essentials"><span>Departure terminal <strong>{f.terminal?.departure || '—'}</strong></span><span>Gate <strong>{f.gate?.departure || '—'}</strong></span><span>Arrival terminal <strong>{f.terminal?.arrival || '—'}</strong></span><span>Baggage carousel <strong>{f.baggage || '—'}</strong></span></div>
    {expanded && <div className="flight-expanded">{!f.manual && ['scheduled', 'active', 'landed'].includes(f.status) && <div className="flight-progress" aria-label="Flight progress">{['Scheduled', 'Departed', 'In flight', 'Arrived'].map((s, i) => <span key={s} className={i <= step ? 'complete' : ''}><i />{s}</span>)}</div>}
      <dl className="detail-grid"><div><dt>Scheduled departure</dt><dd>{plannedDep.date} {plannedDep.time} {plannedDep.zone}</dd></div><div><dt>Scheduled arrival</dt><dd>{plannedArr.date} {plannedArr.time} {plannedArr.zone}</dd></div><div><dt>Departure / arrival delay</dt><dd>{f.delayMinutes?.departure ?? '—'} / {f.delayMinutes?.arrival ?? '—'} min</dd></div><div><dt>Aircraft / registration</dt><dd>{f.aircraft?.type || '—'} / {f.aircraft?.registration || '—'}</dd></div></dl>
      {f.codeshare && <p className="muted">Codeshare operated as: {f.codeshare}</p>}
      <p className="data-caption">{meta.provider === 'manual' ? 'Manual entry, not yet verified against flight data.' : `${meta.provider || 'Aviationstack'} · Retrieved ${meta.updatedAt ? new Date(meta.updatedAt).toLocaleString('en-US') : 'Time not recorded'} · ${meta.cached ? 'Cached result' : 'Latest lookup result'}. Unavailable fields are shown as —.`}</p>
    </div>}
    <footer className="flight-card-footer"><button className="text-button" onClick={() => setExpanded(v => !v)} aria-expanded={expanded}>{expanded ? 'Hide details' : 'Flight details'}<Icon name="chevron" size={16} /></button><div className="flight-actions">{trip && <button className="text-button" onClick={onRefresh} disabled={refreshing}><Icon name="refresh" size={16} />{refreshing ? 'Updating…' : 'Refresh status'}</button>}{onNavigate && <button className="text-button" onClick={() => onNavigate('map')}><Icon name="map" size={16} />Airspace map</button>}<button className={isSaved ? 'save-button saved' : 'save-button'} onClick={() => isSaved ? remove(key) : save(f, meta)}><Icon name={isSaved ? 'check' : 'bookmark'} size={16} />{isSaved ? (trip ? 'Remove trip' : 'Saved to trips') : 'Save to trips'}</button></div></footer>
  </article>
}
