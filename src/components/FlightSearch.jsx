import { useEffect, useRef, useState } from 'react'
import './FlightSearch.css'

const API = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')
const time = value => value ? new Date(value).toLocaleString() : 'Unavailable'

export default function FlightSearch() {
  const [input, setInput] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [searchDate, setSearchDate] = useState(date)
  const [query, setQuery] = useState('')
  const [flight, setFlight] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const request = useRef(0)

  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    const id = ++request.current
    const timeout = setTimeout(() => controller.abort(), 15000)
    setBusy(true)
    setError('')
    fetch(`${API}/api/flights?flight=${encodeURIComponent(query)}&date=${searchDate}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Flight lookup failed')
        return data
      })
      .then(data => { if (id === request.current) setFlight(data) })
      .catch(err => {
        if (id === request.current) setError(err.name === 'AbortError' ? 'Request timed out. Try again.' : 'Unable to load flight: ' + err.message)
      })
      .finally(() => { clearTimeout(timeout); if (id === request.current) setBusy(false) })
    return () => { ++request.current; clearTimeout(timeout); controller.abort() }
  }, [query, searchDate, refresh])

  useEffect(() => {
    if (!query) return
    const timer = setInterval(() => {
      if (!document.hidden) setRefresh(n => n + 1)
    }, 60000)
    return () => clearInterval(timer)
  }, [query])

  function search(event) {
    event.preventDefault()
    const normalized = input.replace(/\s/g, '').toUpperCase()
    if (!/^(?=[A-Z0-9]{2,3}\d{1,4}$)(?=.*[A-Z])[A-Z0-9]{2,3}\d{1,4}$/.test(normalized)) {
      setError('Enter a flight number such as AA100, AC123 or UAL100.')
      return
    }
    if (normalized !== query || date !== searchDate) setFlight(null)
    setSearchDate(date)
    setQuery(normalized)
    setRefresh(n => n + 1)
  }

  return <section className="flight-search controls" aria-labelledby="flight-title">
    <h2 id="flight-title">Track a flight</h2>
    <p>Search by airline and flight number. Refreshes every minute while this page is open.</p>
    <form onSubmit={search} className="flight-form">
      <label htmlFor="flight-number">Flight number</label>
      <input id="flight-number" value={input} onChange={e => setInput(e.target.value)} placeholder="AA100" maxLength={16} required />
      <label htmlFor="flight-date">Departure date (UTC)</label>
      <input id="flight-date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
      <button disabled={busy}>{busy ? 'Searching…' : 'Search flight'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Updating flight information…</p>}
    {flight && <article aria-label="Flight result">
      <h3>{flight.identifier}</h3>
      <p>Departure date: {flight.date} (UTC)</p>
      {(flight.matches > 1 || flight.moreAvailable) && <p>Showing the earliest departure in the returned results. Other flights may share this number and date.</p>}
      {flight.provider === 'mock' ? <p className="flight-demo">Demo mode — no live flight data is connected. Times and airports are unavailable.</p> : <p>Status: {flight.status || 'Unknown'}</p>}
      {error && <p>Previously retrieved information is shown below.</p>}
      <dl className="flight-fields">
        <div><dt>Origin</dt><dd>{flight.airports?.origin || 'Unavailable'}</dd></div>
        <div><dt>Destination</dt><dd>{flight.airports?.destination || 'Unavailable'}</dd></div>
        <div><dt>Scheduled departure</dt><dd>{time(flight.scheduled?.departure)}</dd></div>
        <div><dt>Estimated departure</dt><dd>{time(flight.estimated?.departure)}</dd></div>
        <div><dt>Scheduled arrival</dt><dd>{time(flight.scheduled?.arrival)}</dd></div>
        <div><dt>Estimated arrival</dt><dd>{time(flight.estimated?.arrival)}</dd></div>
        <div><dt>Departure gate</dt><dd>{flight.gate?.departure || 'Unavailable'}</dd></div>
        <div><dt>Arrival gate</dt><dd>{flight.gate?.arrival || 'Unavailable'}</dd></div>
      </dl>
      <small>Retrieved: {time(flight.updatedAt)} · Times shown in your device timezone.</small>
    </article>}
  </section>
}
