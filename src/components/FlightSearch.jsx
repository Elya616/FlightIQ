import { useEffect, useRef, useState } from 'react'
import { getLiveData } from '../data/live-api'
import { AIRPORTS, friendlyError, queryLabel } from '../data/travel'
import { useTravel } from '../data/TravelContext'
import FlightCard from './FlightCard'
import Icon from './Icon'

export default function FlightSearch({ config, preset, onNavigate, compact = false }) {
  const { lastSearch, setLastSearch, recent, remember } = useTravel()
  const [mode, setMode] = useState(lastSearch?.mode || 'flight')
  const [input, setInput] = useState(lastSearch?.query?.flight || '')
  const [origin, setOrigin] = useState(lastSearch?.query?.origin || '')
  const [destination, setDestination] = useState(lastSearch?.query?.destination || '')
  const [airport, setAirport] = useState('')
  const [direction, setDirection] = useState('departure')
  const [result, setResult] = useState(lastSearch?.result || null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(1)
  const active = useRef(null)
  useEffect(() => () => { active.current?.abort(); active.current = null }, [])
  useEffect(() => {
    if (!preset) return
    setMode(preset.mode || 'flight')
    if (preset.flight) setInput(preset.flight)
    if (preset.airport) setAirport(preset.airport)
    if (preset.origin) setOrigin(preset.origin)
    if (preset.destination) setDestination(preset.destination)
  }, [preset])

  async function perform(query, queryMode = mode) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const timer = setTimeout(() => controller.abort(), 20000)
    setBusy(true); setError(''); setResult(null); setStatus('all'); setDateFilter(''); setPage(1)
    remember(query, queryLabel(query))
    try {
      const data = await getLiveData(`/api/flights?${new URLSearchParams(query)}`, controller.signal)
      if (controller.signal.aborted) return
      if (!Array.isArray(data.flights)) throw new Error('Invalid response')
      setResult(data)
      setLastSearch({ query, mode: queryMode, result: data })
    } catch (err) {
      if (active.current === controller) setError(controller.signal.aborted ? 'The search timed out. Please try again later.' : friendlyError(err))
    } finally { clearTimeout(timer); if (active.current === controller) setBusy(false) }
  }
  function search(event) {
    event.preventDefault()
    let query
    if (mode === 'flight') {
      const flight = input.replace(/\s/g, '').toUpperCase()
      if (!/^(?=.*[A-Z])(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}$/.test(flight)) { setError('Enter a valid flight number, such as AA100, AC123 or UAL100.'); return }
      query = { flight }
    } else if (mode === 'route') {
      if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) { setError('Enter a three-letter airport code, such as JFK, LAX or YYZ.'); return }
      if (origin === destination) { setError('Departure and arrival airports must be different.'); return }
      query = { origin, destination }
    } else {
      if (!/^[A-Z]{3}$/.test(airport)) { setError('Enter a three-letter airport code, such as JFK or YYZ.'); return }
      query = { [direction === 'departure' ? 'origin' : 'destination']: airport }
    }
    perform(query)
  }
  const dates = [...new Set((result?.flights || []).map(f => f.date).filter(Boolean))].sort()
  const dated = (result?.flights || []).filter(f => !dateFilter || f.date === dateFilter)
  const counts = { all: dated.length, active: dated.filter(f => f.status === 'active').length,
    landed: dated.filter(f => f.status === 'landed').length,
    abnormal: dated.filter(f => ['cancelled', 'diverted', 'incident'].includes(f.status) || f.delayMinutes?.departure > 0).length }
  const flights = dated.filter(f => status === 'all' || (status === 'abnormal' ? ['cancelled', 'diverted', 'incident'].includes(f.status) || f.delayMinutes?.departure > 0 : f.status === status))
  const pages = Math.max(1, Math.ceil(flights.length / 6))
  return <div className="flight-search-workspace">
    <section className={`search-panel ${compact ? 'search-panel-home' : ''}`} aria-labelledby="search-title">
      <div className="section-heading"><h2 id="search-title">{compact ? 'Find your flight. Travel prepared.' : 'Find a flight'}</h2><span className="source-tag"><i />Aviationstack current data</span></div>
      <div className="search-tabs" role="group" aria-label="Search method">{[['flight', 'plane', 'Flight no.'], ['route', 'swap', 'Route'], ['airport', 'pin', 'Airport']].map(([id, icon, label]) => <button type="button" key={id} aria-pressed={mode === id} className={mode === id ? 'active' : ''} onClick={() => { setMode(id); setError('') }}><Icon name={icon} size={18} />{label}</button>)}</div>
      <form onSubmit={search} className={`search-form search-form-${mode}`}>
        {mode === 'flight' && <label className="field flight-number-field"><span>Flight number</span><div className="input-icon"><Icon name="plane" /><input aria-label="Flight number" placeholder="For example, AA100 / AC123" value={input} onChange={e => setInput(e.target.value.toUpperCase())} maxLength={12} autoComplete="off" required /></div></label>}
        {mode === 'route' && <><label className="field"><span>Departure airport</span><input aria-label="Departure airport code" list="airport-codes" value={origin} onChange={e => setOrigin(e.target.value.toUpperCase())} placeholder="JFK · New York" maxLength={3} required /></label><button type="button" className="swap-button" aria-label="Swap departure and arrival airports" onClick={() => { setOrigin(destination); setDestination(origin) }}><Icon name="swap" /></button><label className="field"><span>Arrival airport</span><input aria-label="Arrival airport code" list="airport-codes" value={destination} onChange={e => setDestination(e.target.value.toUpperCase())} placeholder="YYZ · Toronto" maxLength={3} required /></label></>}
        {mode === 'airport' && <><label className="field"><span>Airport</span><input aria-label="Airport code" list="airport-codes" placeholder="For example, JFK / YYZ" value={airport} onChange={e => setAirport(e.target.value.toUpperCase())} maxLength={3} required /></label><label className="field"><span>Flight direction</span><select aria-label="Flight direction" value={direction} onChange={e => setDirection(e.target.value)}><option value="departure">Departures</option><option value="arrival">Arrivals</option></select></label></>}
        <div className="search-period"><Icon name="clock" /><span>Current flights<small>No past / future schedules</small></span></div><button className="primary-button search-submit" disabled={busy}><Icon name="search" />{busy ? 'Searching…' : 'Search flights'}</button>
      </form>
      <datalist id="airport-codes">{AIRPORTS.map(([code, name]) => <option value={code} key={code}>{name}</option>)}</datalist>
      <div className="search-bottom"><span><Icon name="info" size={15} />Search to update. Recent results may be cached. Follow official airline notices.</span>{config?.configured && <span className="configured-label"><Icon name="check" size={14} />Data service configured</span>}</div>
      {config && !config.configured && <p className="warning-message" role="status">Flight data is not configured yet. The map and browser-local trips are still available.</p>}
      {error && <p className="error-message" role="alert"><Icon name="info" />{error}</p>}
    </section>
    {!result && !busy && recent.length > 0 && <div className="recent-row"><span><Icon name="clock" size={15} />Recent searches</span>{recent.map(r => <button key={JSON.stringify(r.query)} onClick={() => { const nextMode = r.query.flight ? 'flight' : r.query.origin && r.query.destination ? 'route' : 'airport'; setMode(nextMode); setInput(r.query.flight || ''); setOrigin(r.query.origin || ''); setDestination(r.query.destination || ''); setAirport(r.query.origin || r.query.destination || ''); setDirection(r.query.origin ? 'departure' : 'arrival'); perform(r.query, nextMode) }}>{queryLabel(r.query)}<Icon name="arrow" size={13} /></button>)}</div>}
    {busy && <div className="search-loading" role="status"><span className="spinner" /><strong>Retrieving flight status</strong><p>Contacting the data provider…</p></div>}
    {result && <section className="results-section" aria-label="Search results"><div className="section-heading"><div><h2>Flight results <span className="count-badge">{result.flights.length}</span></h2><p className="muted">{result.provider} · Retrieved {new Date(result.updatedAt).toLocaleString('en-US')} · {result.cached ? 'Cached data, not a continuous feed' : 'Retrieved for this search'}</p></div><span className="outline-tag">Airport local time</span></div>
      {dates.length > 1 && <label className="returned-date-filter"><span>Flight date</span><select aria-label="Result flight date" value={dateFilter} onChange={e => { setDateFilter(e.target.value); setPage(1) }}><option value="">All returned dates</option>{dates.map(d => <option key={d} value={d}>{d}</option>)}</select><small>Filters returned records only; no extra request</small></label>}
      <div className="result-filters">{[['all', 'All'], ['active', 'In flight'], ['landed', 'Arrived'], ['abnormal', 'Delays / disruptions']].map(([id, label]) => <button key={id} className={status === id ? 'active' : ''} onClick={() => { setStatus(id); setPage(1) }}>{label}<span>{counts[id]}</span></button>)}</div>
      {result.moreAvailable && <p className="warning-message">Only the first page from the provider is shown. It may not include all flights. Search by flight number to narrow the results.</p>}
      <div className="flight-results">{flights.slice((page - 1) * 6, page * 6).map((f, i) => <FlightCard key={`${f.identifier}-${f.date}-${i}`} flight={f} meta={result} onNavigate={onNavigate} />)}</div>
      {!flights.length && <div className="empty-state"><Icon name="search" size={32} /><h3>No flights in this category</h3><p>Try switching to All.</p></div>}
      {pages > 1 && <div className="pagination"><button disabled={page <= 1} onClick={() => setPage(n => n - 1)}>Previous</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(n => n + 1)}>Next</button></div>}
    </section>}
  </div>
}
