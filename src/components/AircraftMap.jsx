import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getLiveData } from '../data/live-api'
import './FlightSearch.css'
import './AircraftMap.css'

const REGIONS = [
  { id: 'northeast', label: 'Northeast US & Eastern Canada', bounds: [[36, -85], [49, -65]] },
  { id: 'west', label: 'US & Canada West Coast', bounds: [[30, -130], [55, -110]] },
  { id: 'central', label: 'Central US & Canada', bounds: [[25, -110], [55, -85]] },
  { id: 'north_america', label: 'North America', bounds: [[15, -170], [75, -50]] }
]
const formatNumber = (value, factor, unit) => Number.isFinite(value) ? `${Math.round(value * factor).toLocaleString()} ${unit}` : 'Unavailable'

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
      const marker = L.circleMarker([a.latitude, a.longitude], {
        radius: selected?.icao24 === a.icao24 ? 7 : 4,
        color: selected?.icao24 === a.icao24 ? '#fbbf24' : '#0891b2', weight: 1,
        fillColor: selected?.icao24 === a.icao24 ? '#fbbf24' : '#22d3ee', fillOpacity: .9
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
      if (active.current === controller) setError(controller.signal.aborted ? 'The position request timed out. Try again later.' : err.message)
    } finally {
      clearTimeout(timeout)
      if (active.current === controller) setBusy(false)
    }
  }

  const stale = snapshot && clock - Date.parse(snapshot.sourceTime) > 180000
  return <section className="controls aircraft-section" aria-labelledby="aircraft-title">
    <div className="live-heading"><div><p className="live-eyebrow">NORTH AMERICAN AIRSPACE</p><h2 id="aircraft-title">Aircraft map</h2></div><span className="live-badge">OpenSky · Manual refresh</span></div>
    <p>Explore observed airborne aircraft. Choose a region, then load positions. Panning and zooming do not request additional flight data.</p>
    <div className="flight-form map-controls">
      <label className="live-input-group" htmlFor="map-region"><span>Coverage region</span><select id="map-region" value={region} onChange={e => changeRegion(e.target.value)}>{REGIONS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
      <button type="button" disabled={busy} onClick={load}>{busy ? 'Loading…' : snapshot ? 'Refresh positions' : 'Load aircraft'}</button>
      <label className="live-input-group" htmlFor="callsign-filter"><span>Filter callsign or transponder (no API request)</span><input id="callsign-filter" placeholder="AAL, ACA, a1b2c3…" value={filter} onChange={e => { setFilter(e.target.value); setSelected(null) }} /></label>
    </div>
    {error && <p className="live-error" role="alert">{error}{snapshot ? ' Previously retrieved positions remain visible.' : ''}</p>}
    {busy && <p role="status">Retrieving OpenSky positions…</p>}
    {tileError && <p className="live-note" role="status">Some map tiles could not load. Aircraft coordinates remain available in the selector below.</p>}
    {snapshot ? <p className="map-summary" role="status">{aircraft.length.toLocaleString()} visible / {snapshot.aircraft.length.toLocaleString()} observed · Source snapshot: {new Date(snapshot.sourceTime).toLocaleString()} · {snapshot.cached ? 'Cached, up to 2 minutes' : 'New request'}{stale ? ' · OLD SNAPSHOT — refresh before relying on these positions' : ''}</p>
      : <p className="live-note">No aircraft data loaded yet. The map does not generate demo aircraft.</p>}
    <div className="aircraft-map" ref={element} role="region" aria-label="Interactive aircraft position map" />
    {snapshot && !aircraft.length && <p role="status">No airborne aircraft with recent positions were returned for this view. Coverage is not complete.</p>}
    {aircraft.length > 0 && <label className="live-input-group aircraft-picker" htmlFor="aircraft-picker"><span>Select an aircraft (also available by clicking a map dot)</span><select id="aircraft-picker" value={selected?.icao24 || ''} onChange={e => {
      const a = aircraft.find(item => item.icao24 === e.target.value)
      setSelected(a || null)
      if (a) map.current?.panTo([a.latitude, a.longitude])
    }}><option value="">Choose an aircraft</option>{aircraft.map(a => <option key={a.icao24} value={a.icao24}>{a.callsign || 'No callsign'} · {a.icao24}</option>)}</select></label>}
    {selected && <article className="aircraft-details" aria-label="Selected aircraft">
      <h3>{selected.callsign || 'No callsign'} <small> · {selected.icao24}</small></h3>
      <dl className="flight-fields">
        <div><dt>Position</dt><dd>{selected.latitude.toFixed(3)}, {selected.longitude.toFixed(3)}</dd></div>
        <div><dt>Barometric altitude</dt><dd>{formatNumber(selected.altitudeMeters, 3.28084, 'ft')}</dd></div>
        <div><dt>Ground speed</dt><dd>{formatNumber(selected.speedMetersPerSecond, 1.94384, 'knots')}</dd></div>
        <div><dt>Heading</dt><dd>{formatNumber(selected.heading, 1, '°')}</dd></div>
        <div><dt>Registration country</dt><dd>{selected.registrationCountry || 'Unavailable'}</dd></div>
        <div><dt>Position reported</dt><dd>{new Date(selected.positionTime).toLocaleString()}</dd></div>
      </dl>
      <p className="live-note">Callsigns are transponder observations, not confirmed ticket flight numbers. This map does not infer destinations, cancellations or delays.</p>
    </article>}
    <p className="live-source">Aircraft data: <a href="https://opensky-network.org/" target="_blank" rel="noreferrer">The OpenSky Network</a> · <a href="https://doi.org/10.1109/IPSN.2014.6846745" target="_blank" rel="noreferrer">OpenSky research citation</a>. Coverage depends on receivers. Free personal/non-profit use is subject to OpenSky terms. Recent positions only; no flight tracks are reconstructed.</p>
  </section>
}
