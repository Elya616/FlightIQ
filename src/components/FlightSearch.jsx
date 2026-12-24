import { useEffect, useRef, useState } from 'react'
import { flightTime, getLiveData } from '../data/live-api'
import './FlightSearch.css'

export default function FlightSearch() {
  const [input, setInput] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [config, setConfig] = useState(null)
  const [configError, setConfigError] = useState('')
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    getLiveData('/api/config', controller.signal).then(setConfig).catch(err => {
      if (!controller.signal.aborted) setConfigError(err.message)
    })
    return () => { controller.abort(); active.current?.abort(); active.current = null }
  }, [])

  async function search(event) {
    event.preventDefault()
    const identifier = input.replace(/\s/g, '').toUpperCase()
    if (!/^(?=.*[A-Z])(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}$/.test(identifier)) {
      setError('Enter a flight number such as AA100, AC123 or UAL100.')
      return
    }
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const timeout = setTimeout(() => controller.abort(), 20000)
    setBusy(true)
    setError('')
    setResult(null)
    setSelected(0)
    try {
      const query = new URLSearchParams({ flight: identifier })
      if (config?.historicalSearch) query.set('date', date)
      const data = await getLiveData(`/api/flights?${query}`, controller.signal)
      if (controller.signal.aborted) return
      if (!Array.isArray(data.flights)) throw new Error('The flight service returned an invalid flight list.')
      setResult(data)
    } catch (err) {
      if (active.current === controller) setError(controller.signal.aborted ? 'The request timed out. Please try again.' : err.message)
    } finally {
      clearTimeout(timeout)
      if (active.current === controller) setBusy(false)
    }
  }

  const flight = result?.flights[selected]
  const format = (value, side) => flightTime(value, flight?.timezones?.[side])
  return <section className="flight-search controls" aria-labelledby="flight-title">
    <div className="live-heading"><div><p className="live-eyebrow">FLIGHT STATUS</p><h2 id="flight-title">Find your flight</h2></div><span className="live-badge">Manual refresh · Free plan</span></div>
    <p>Look up currently available flights by number. Search again to refresh; repeated requests may use a cached result to save free credits.</p>
    {!config?.historicalSearch && <p className="live-note">Current flight data only. Historical and future date searches are not included in the free integration.</p>}
    {config && !config.configured && <p className="flight-demo" role="status">Flight status is not connected yet. An Aviationstack API key must be configured before current flights can be retrieved.</p>}
    {config?.provider === 'mock' && <p className="flight-demo">Demo mode is enabled. Search results contain no live flight information.</p>}
    {configError && <p role="alert">{configError}</p>}
    <form onSubmit={search} className="flight-form">
      <label className="live-input-group" htmlFor="flight-number"><span>Flight number</span><input id="flight-number" value={input} onChange={e => setInput(e.target.value)} placeholder="AA100, AC123, UAL100" maxLength={16} required autoComplete="off" /></label>
      {config?.historicalSearch && <label className="live-input-group" htmlFor="flight-date"><span>Departure date (UTC)</span><input id="flight-date" type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>}
      <button disabled={busy}>{busy ? 'Searching…' : 'Search flight'}</button>
    </form>
    {error && <p className="live-error" role="alert">{error}</p>}
    {busy && <p role="status">Retrieving flight information…</p>}
    {result && !result.flights.length && <p role="status">No current flights found.</p>}
    {result?.flights.length > 1 && <label className="live-input-group flight-picker" htmlFor="flight-instance"><span>{result.flights.length} matches — choose a flight</span><select id="flight-instance" value={selected} onChange={e => setSelected(Number(e.target.value))}>
      {result.flights.map((f, i) => <option key={i} value={i}>{f.date || 'Date unavailable'} · {f.airports?.origin || '?'} → {f.airports?.destination || '?'} · {f.scheduled?.departure || 'Time unavailable'}</option>)}
    </select></label>}
    {result?.moreAvailable && <p className="live-note">The provider has more results. Only the first page is retrieved to conserve requests.</p>}
    {flight && <article className="flight-result" aria-label="Flight result">
      <div className="live-heading"><div><h3>{flight.identifier}</h3><p>{flight.airline || 'Airline unavailable'} · {flight.date || 'Date unavailable'}</p></div><span className="live-badge">{result.provider === 'mock' ? 'Demo' : (flight.status || 'Unknown')}</span></div>
      <p className="flight-route">{flight.airports?.origin || '—'} <span aria-label="to">→</span> {flight.airports?.destination || '—'}</p>
      {flight.codeshare && <p>Codeshare operated as: {flight.codeshare}</p>}
      <dl className="flight-fields">
        <div><dt>Scheduled departure</dt><dd>{format(flight.scheduled?.departure, 'departure')}</dd></div>
        <div><dt>Estimated departure</dt><dd>{format(flight.estimated?.departure, 'departure')}</dd></div>
        <div><dt>Actual departure</dt><dd>{format(flight.actual?.departure, 'departure')}</dd></div>
        <div><dt>Scheduled arrival</dt><dd>{format(flight.scheduled?.arrival, 'arrival')}</dd></div>
        <div><dt>Estimated arrival</dt><dd>{format(flight.estimated?.arrival, 'arrival')}</dd></div>
        <div><dt>Actual arrival</dt><dd>{format(flight.actual?.arrival, 'arrival')}</dd></div>
        <div><dt>Departure terminal / gate</dt><dd>{flight.terminal?.departure || '—'} / {flight.gate?.departure || '—'}</dd></div>
        <div><dt>Arrival terminal / gate</dt><dd>{flight.terminal?.arrival || '—'} / {flight.gate?.arrival || '—'}</dd></div>
        <div><dt>Baggage carousel</dt><dd>{flight.baggage || 'Unavailable'}</dd></div>
        <div><dt>Departure / arrival delay</dt><dd>{flight.delayMinutes?.departure ?? '—'} / {flight.delayMinutes?.arrival ?? '—'} min</dd></div>
      </dl>
      <small>Source: {result.provider} · Retrieved {new Date(result.updatedAt).toLocaleString()} (device time) · {result.cached ? 'Cached result' : 'New lookup'}. Airport times show their respective timezones.</small>
    </article>}
    <p className="live-source">Status data: <a href="https://aviationstack.com/" target="_blank" rel="noreferrer">Aviationstack</a>. Free access is for non-commercial use. Flight coverage and fields can be incomplete.</p>
  </section>
}
