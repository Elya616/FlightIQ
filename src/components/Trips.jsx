import { useEffect, useRef, useState } from 'react'
import { useTravel } from '../data/TravelContext'
import { AIRPORTS, friendlyError } from '../data/travel'
import { getLiveData } from '../data/live-api'
import FlightCard from './FlightCard'
import Modal from './Modal'
import Icon from './Icon'

export default function Trips({ onNavigate }) {
  const { saved, save, update, storageError } = useTravel()
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ identifier: '', date: new Date().toLocaleDateString('en-CA'), origin: '', destination: '' })
  const active = useRef(null)
  useEffect(() => () => { active.current?.abort(); active.current = null }, [])
  function add(event) {
    event.preventDefault()
    if (!/^(?=.*[A-Z])(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}$/.test(form.identifier)) { setError('Enter a valid flight number.'); return }
    if (!/^[A-Z]{3}$/.test(form.origin) || !/^[A-Z]{3}$/.test(form.destination) || form.origin === form.destination) { setError('Enter different three-letter departure and arrival airport codes.'); return }
    save({ identifier: form.identifier, date: form.date, airports: { origin: form.origin, destination: form.destination }, manual: true, scheduled: { departure: null, arrival: null } }, { provider: 'manual', updatedAt: new Date().toISOString() })
    setAdding(false); setError('')
  }
  async function refresh(entry) {
    if (busy) return
    const controller = new AbortController()
    active.current = controller
    const timer = setTimeout(() => controller.abort(), 20000)
    setBusy(entry.key); setError('')
    try {
      const data = await getLiveData(`/api/flights?flight=${encodeURIComponent(entry.flight.identifier)}`, controller.signal)
      if (controller.signal.aborted) return
      const match = data.flights.find(f => f.date === entry.flight.date && f.airports?.origin === entry.flight.airports?.origin && f.airports?.destination === entry.flight.airports?.destination)
      if (!match) { setError(`${entry.flight.identifier}: No current flight matches the saved date and route. Your original trip has been kept. Past or future flights may be outside free data coverage.`); return }
      update(entry.key, match, data)
    } catch (err) { if (active.current === controller) setError(controller.signal.aborted ? 'The update timed out. Please try again later.' : friendlyError(err)) }
    finally { clearTimeout(timer); if (active.current === controller) setBusy(null) }
  }
  const entries = [...saved].filter(x => filter === 'all' || (filter === 'manual' ? x.flight.manual : !x.flight.manual)).sort((a, b) => (b.flight.date || '').localeCompare(a.flight.date || ''))
  return <section><div className="section-heading"><div><h2>All your journeys, together <span className="count-badge">{saved.length}</span></h2><p className="muted">Save a flight result or manually record a future trip.</p></div><button className="primary-button" onClick={() => { setAdding(true); setError('') }}><Icon name="plus" />Add a trip</button></div>
    <div className="privacy-note"><Icon name="shield" /><span><strong>Saved in this browser only</strong> · No account or cloud sync. Clearing browser data removes these records.</span></div>
    {storageError && <p role="alert" className="error-message">Browser storage is unavailable. New records may not be retained after this page closes.</p>}
    {error && !adding && <p role="alert" className="error-message">{error}</p>}
    <div className="result-filters">{[['all', 'All trips'], ['live', 'Looked-up flights'], ['manual', 'Manual entry']].map(([id, label]) => <button className={filter === id ? 'active' : ''} key={id} onClick={() => setFilter(id)}>{label}</button>)}</div>
    <div className="flight-results">{entries.map(entry => <FlightCard key={entry.key} flight={entry.flight} meta={entry.meta} onNavigate={onNavigate} trip refreshing={busy === entry.key} onRefresh={() => refresh(entry)} />)}</div>
    {!entries.length && <div className="empty-state trips-empty"><span className="empty-icon"><Icon name="bag" size={36} /></span><h3>{saved.length ? 'No trips in this category' : 'Your next journey starts here'}</h3><p>Search for a flight and select Save to trips to keep it here.<br />You can also record travel plans manually.</p><button className="primary-button" onClick={() => onNavigate('flights')}><Icon name="search" />Find a flight</button></div>}
    {adding && <Modal title="Add a manual trip" onClose={() => setAdding(false)}><p className="muted">This is a personal travel record. It does not verify a flight or create a boarding pass.</p><form onSubmit={add} className="manual-trip-form">{[['identifier', 'Flight number', 'AA100'], ['origin', 'Departure airport code', 'JFK'], ['destination', 'Arrival airport code', 'YYZ']].map(([key, label, placeholder]) => <label className="field" key={key}><span>{label}</span><input aria-label={label} list={key === 'identifier' ? undefined : 'manual-airports'} value={form[key]} placeholder={placeholder} required maxLength={key === 'identifier' ? 10 : 3} onChange={e => setForm(old => ({ ...old, [key]: e.target.value.toUpperCase() }))} /></label>)}<label className="field"><span>Departure date (local to the departure airport)</span><input aria-label="Departure date" type="date" required value={form.date} onChange={e => setForm(old => ({ ...old, date: e.target.value }))} /></label><datalist id="manual-airports">{AIRPORTS.map(a => <option key={a[0]} value={a[0]}>{a[1]}</option>)}</datalist>{error && <p className="error-message" role="alert">{error}</p>}<button className="primary-button" type="submit">Save trip<Icon name="arrow" /></button></form></Modal>}
  </section>
}
