import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getLiveData } from '../data/live-api'
import { friendlyError } from '../data/travel'
import Icon from './Icon'
import './AircraftMap.css'

const REGIONS = [
  { id: 'northeast', label: 'Northeast U.S. & Eastern Canada', bounds: [[36, -85], [49, -65]] },
  { id: 'west', label: 'U.S. & Canada West Coast', bounds: [[30, -130], [55, -110]] },
  { id: 'central', label: 'Central U.S. & Canada', bounds: [[25, -110], [55, -85]] },
  { id: 'north_america', label: 'North America', bounds: [[15, -170], [75, -50]] }
]
const formatNumber = (value, factor, unit) => Number.isFinite(value) ? `${Math.round(value * factor).toLocaleString('en-US')} ${unit}` : 'Unavailable'

export default function AircraftMap() {
  const [region, setRegion] = useState('northeast')
  const [snapshot, setSnapshot] = useState(null)
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [clock, setClock] = useState(Date.now())
  const element = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)
  const active = useRef(null)
  const currentRegion = REGIONS.find(r => r.id === region)
  const aircraft = useMemo(() => (snapshot?.aircraft || []).filter(a => (a.callsign || a.icao24).toUpperCase().includes(filter.trim().toUpperCase())), [snapshot, filter])

  useEffect(() => {
    const instance = L.map(element.current, { preferCanvas: true, scrollWheelZoom: false, minZoom: 2, maxZoom: 12 })
    instance.fitBounds(REGIONS[0].bounds)
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', noWrap: true
    }).addTo(instance)
    tiles.on('tileerror', () => setTileError(true))
    const markers = L.layerGroup().addTo(instance)
    map.current = instance
    layer.current = markers
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(element.current)
    // This timer only updates the stale-data label; it never requests aircraft data.
    const timer = setInterval(() => setClock(Date.now()), 30000)
    return () => {
      active.current?.abort()
      active.current = null
      observer.disconnect()
      clearInterval(timer)
      instance.remove()
      map.current = null
      layer.current = null
    }
  }, [])

  useEffect(() => { map.current?.fitBounds(currentRegion.bounds) }, [region])

  useEffect(() => {
    if (!layer.current) return
    layer.current.clearLayers()
    for (const a of aircraft) {
      const marker = L.marker([a.latitude, a.longitude], {
        keyboard: false,
        icon: L.divIcon({ className: `aircraft-symbol ${selected?.icao24 === a.icao24 ? 'selected' : ''}`, iconSize: [23, 23], iconAnchor: [11.5, 11.5],
          html: `<svg viewBox="0 0 24 24" style="transform:rotate(${Number.isFinite(a.heading) ? a.heading : 0}deg)" aria-hidden="true"><path d="m12 2-3 7-6 3v2l7-2v6l-2 2v1l4-1 4 1v-1l-2-2v-6l7 2v-2l-6-3Z"/></svg>` })
      })
      const label = document.createElement('span')
      label.textContent = a.callsign || a.icao24
      marker.bindTooltip(label)
      marker.on('click', () => setSelected(a))
      marker.addTo(layer.current)
    }
  }, [aircraft, selected])

  function changeRegion(value) {
    active.current?.abort()
    active.current = null
    setBusy(false)
    setRegion(value)
    setSnapshot(null)
    setSelected(null)
    setError('')
    setFilter('')
  }

  async function load() {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const timeout = setTimeout(() => controller.abort(), 25000)
    setBusy(true)
    setError('')
    try {
      const data = await getLiveData(`/api/aircraft?region=${region}`, controller.signal)
      if (controller.signal.aborted) return
      if (!Array.isArray(data.aircraft)) throw new Error('The position service returned an invalid aircraft list.')
      setSnapshot(data)
      setSelected(null)
      setClock(Date.now())
    } catch (err) {
      if (active.current === controller) setError(controller.signal.aborted ? 'The position request timed out. Please try again later.' : friendlyError(err))
    } finally {
      clearTimeout(timeout)
      if (active.current === controller) setBusy(false)
    }
  }

  const stale = snapshot && clock - Date.parse(snapshot.sourceTime) > 180000
  return <section className="aircraft-section" aria-labelledby="aircraft-title">
    <div className="section-heading"><h2 id="aircraft-title">North American airspace</h2><span className="source-tag"><i />OpenSky observed positions</span></div>
    <p className="muted">Choose a region and load aircraft positions. Panning and filtering do not request additional flight data.</p>
    <div className="flight-form map-controls">
      <label className="field" htmlFor="map-region"><span>Coverage region</span><select id="map-region" value={region} onChange={e => changeRegion(e.target.value)}>{REGIONS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
      <label className="field" htmlFor="callsign-filter"><span>Filter callsign / aircraft ID</span><input id="callsign-filter" placeholder="For example, AAL / ACA" value={filter} onChange={e => { setFilter(e.target.value); setSelected(null) }} /></label>
      <button className="primary-button" type="button" disabled={busy} onClick={load}><Icon name="refresh" size={17} />{busy ? 'Loading…' : snapshot ? 'Refresh positions' : 'Load aircraft'}</button>
    </div>
    {error && <p className="error-message" role="alert">{error}{snapshot ? '  Previously retrieved positions remain visible.' : ''}</p>}
    {busy && <p className="muted" role="status">Retrieving OpenSky positions…</p>}
    {tileError && <p className="warning-message" role="status">Some map tiles could not load. Aircraft coordinates remain available in the selector below.</p>}
    {snapshot ? <div className="map-summary" role="status"><span><i className="online-dot" /><strong>{aircraft.length.toLocaleString('en-US')}</strong> matching / {snapshot.aircraft.length.toLocaleString('en-US')} observed</span><span>Observed {new Date(snapshot.sourceTime).toLocaleString('en-US')} · {snapshot.cached ? 'Cached snapshot (about 2 minutes)' : 'New lookup'}{stale ? ' · Old snapshot — refresh for newer positions' : ''}</span></div>
      : <div className="map-summary"><span><Icon name="info" size={15} />Select Load aircraft to retrieve observed positions</span><span>Updates on request · no simulated aircraft</span></div>}
    <div className="aircraft-map" ref={element} role="region" aria-label="Interactive aircraft position map" />
    {snapshot && !aircraft.length && <p className="muted" role="status">No airborne aircraft with recent positions match this view. Receiver coverage is incomplete.</p>}
    {aircraft.length > 0 && <label className="field aircraft-picker" htmlFor="aircraft-picker"><span>Select an aircraft, or click its icon on the map</span><select id="aircraft-picker" value={selected?.icao24 || ''} onChange={e => {
      const a = aircraft.find(item => item.icao24 === e.target.value)
      setSelected(a || null)
      if (a) map.current?.panTo([a.latitude, a.longitude])
    }}><option value="">Choose an aircraft</option>{aircraft.map(a => <option key={a.icao24} value={a.icao24}>{a.callsign || 'No callsign'} · {a.icao24}</option>)}</select></label>}
    {selected && <article className="aircraft-details" aria-label="Aircraft details">
      <h3><Icon name="plane" />{selected.callsign || 'No callsign'} <small> · {selected.icao24}</small></h3>
      <dl className="detail-grid">
        <div><dt>Coordinates</dt><dd>{selected.latitude.toFixed(3)}, {selected.longitude.toFixed(3)}</dd></div>
        <div><dt>Barometric altitude</dt><dd>{formatNumber(selected.altitudeMeters, 3.28084, 'ft')}</dd></div>
        <div><dt>Ground speed</dt><dd>{formatNumber(selected.speedMetersPerSecond, 1.94384, 'knots')}</dd></div>
        <div><dt>Heading</dt><dd>{formatNumber(selected.heading, 1, '°')}</dd></div>
        <div><dt>Registration country</dt><dd>{selected.registrationCountry || 'Unavailable'}</dd></div>
        <div><dt>Position reported</dt><dd>{new Date(selected.positionTime).toLocaleString('en-US')}</dd></div>
      </dl>
      <p className="data-caption">Callsigns are transponder observations, not confirmed ticket flight numbers. This map does not infer destinations, delays or cancellations.</p>
    </article>}
    <p className="data-caption map-attribution">Aircraft data: <a href="https://opensky-network.org/" target="_blank" rel="noreferrer">The OpenSky Network</a> · <a href="https://doi.org/10.1109/IPSN.2014.6846745" target="_blank" rel="noreferrer">Research citation</a>. Free personal / non-profit use is subject to source terms. Recent position snapshots only; missing tracks are not reconstructed.</p>
  </section>
}
