import { lazy, Suspense, useEffect, useState } from 'react'
import { TravelProvider, useTravel } from './data/TravelContext'
import { getLiveData } from './data/live-api'
import FlightSearch from './components/FlightSearch'
import Trips from './components/Trips'
import Icon from './components/Icon'
import Modal from './components/Modal'
import './App.css'
const AircraftMap = lazy(() => import('./components/AircraftMap'))
const HistoricalData = lazy(() => import('./components/HistoricalData'))

const NAV = [
  ['overview', 'home', 'Overview', 'Travel dashboard'], ['flights', 'plane', 'Flight status', 'Current updates'],
  ['map', 'map', 'Aircraft map', 'Observed positions'], ['trips', 'bag', 'My trips', 'Saved itineraries'],
  ['history', 'chart', 'Historical insights', 'Past performance']
]
function currentPage() { const value = window.location.hash.replace('#', ''); return NAV.some(n => n[0] === value) ? value : 'overview' }

function RouteIllustration() {
  return <div className="route-illustration" aria-hidden="true"><svg viewBox="0 0 380 160"><defs><pattern id="route-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#ffffff" opacity=".14" /></pattern></defs><rect width="380" height="160" fill="url(#route-grid)" /><path d="M28 128Q110 9 205 78T350 28 M28 128Q150 150 205 78" stroke="#79c3ff" strokeWidth="1.3" fill="none" strokeDasharray="5 6" /><circle cx="28" cy="128" r="5" fill="#98d5ff" /><circle cx="205" cy="78" r="5" fill="#fff" /><circle cx="350" cy="28" r="5" fill="#98d5ff" /><g fill="#d4e9ff" fontSize="13" fontFamily="inherit"><text x="17" y="111">LAX</text><text x="190" y="106">JFK</text><text x="317" y="54">YYZ</text></g></svg><span className="illustration-plane"><Icon name="plane" size={34} /></span><small>Route illustration · not a live track</small></div>
}

function Workspace() {
  const [page, setPage] = useState(currentPage)
  const [config, setConfig] = useState(null)
  const [serviceError, setServiceError] = useState(false)
  const [help, setHelp] = useState(false)
  const [preset, setPreset] = useState(null)
  const { saved, notice, setNotice, storageError } = useTravel()
  useEffect(() => { const fn = () => { setPage(currentPage()); window.scrollTo({ top: 0 }) }; window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn) }, [])
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => { controller.abort(); setServiceError(true) }, 10000)
    getLiveData('/api/config', controller.signal).then(setConfig).catch(() => { if (!controller.signal.aborted) setServiceError(true) }).finally(() => clearTimeout(timeout))
    return () => { controller.abort(); clearTimeout(timeout) }
  }, [])
  function navigate(target, values) {
    if (values) setPreset({ ...values, id: Date.now() })
    window.location.hash = target
    setPage(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const selected = NAV.find(n => n[0] === page) || NAV[0]
  const today = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#overview" aria-label="FlightIQ home"><span className="brand-symbol"><Icon name="plane" size={23} /></span><span>Flight<span className="brand-iq">IQ</span><small>North America</small></span></a><div className="sidebar-label">YOUR TRAVEL WORKSPACE</div><nav className="side-nav" aria-label="Main navigation">{NAV.map(([id, icon, label, en]) => <a key={id} href={`#${id}`} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined}><Icon name={icon} /><span>{label}<small>{en}</small></span>{id === 'trips' && saved.length > 0 && <b>{saved.length}</b>}</a>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><Icon name="globe" size={24} /><strong>Know your next move.</strong><p>Flight updates and airspace insights.<br />Travel with a little more clarity.</p><button onClick={() => navigate('map')}>Explore the airspace<Icon name="arrow" size={15} /></button></div><button className="sidebar-help" onClick={() => setHelp(true)}><Icon name="help" size={18} />Data sources & help</button><span className="sidebar-version">FLIGHTIQ · PERSONAL EDITION</span></div>
    </aside>
    <div className="workspace"><header className="topbar"><div className="breadcrumb">Workspace<Icon name="chevron" size={13} /><strong>{selected[2]}</strong></div><div className="topbar-right"><span className="header-date">{today} <small>Local date</small></span><button className="service-button" aria-label="Data service status" onClick={() => setHelp(true)}><i className={serviceError ? 'offline-dot' : config?.configured ? 'online-dot' : 'pending-dot'} />{serviceError ? 'Unavailable' : config?.configured ? 'Configured' : config ? 'Setup needed' : 'Checking'}</button><a className="avatar" href="#trips" aria-label="My saved trips"><Icon name="bag" size={18} /></a></div></header>
      <main id="main-content" className="workspace-main">
        {page === 'overview' ? <><section className="welcome-banner"><div><span className="eyebrow">TRAVEL WITH CLARITY</span><h1>Your next journey, simplified.</h1><p>Check flights. Follow updates. Keep your plans together.<br className="mobile-break" />Your North American travel workspace.</p><span className="banner-label"><i />Current flight status & observed aircraft positions</span></div><RouteIllustration /></section><div className="home-grid"><div className="home-main"><FlightSearch config={config} preset={preset} onNavigate={navigate} compact /><section className="quick-section"><div className="section-heading"><h2>Travel tools</h2><span className="muted">Everything for your next trip</span></div><div className="quick-tools">{[['map', 'map', 'Aircraft map', 'Explore aircraft observed over North America.', 'blue'], ['flights', 'pin', 'Airport activity', 'Find current departures and arrivals by airport.', 'teal'], ['history', 'chart', 'Route reliability', 'See long-term trends in historical on-time performance.', 'amber']].map(([id, icon, title, desc, tone]) => <button key={title} onClick={() => navigate(id, id === 'flights' ? { mode: 'airport' } : undefined)}><span className={`tool-icon tool-${tone}`}><Icon name={icon} size={23} /></span><h3>{title}</h3><p>{desc}</p><span className="tool-link">{id === 'history' ? 'View insights' : 'Explore'}<Icon name="arrow" size={16} /></span></button>)}</div></section></div>
          <aside className="home-aside"><section className="trip-preview"><div className="section-heading"><h2>My trips</h2><a href="#trips" aria-label="View all trips"><Icon name="arrow" size={18} /></a></div>{saved.length ? <><span className="trip-count">{saved.length}<small>saved trips</small></span>{saved.slice(-2).reverse().map(s => <a className="mini-trip" href="#trips" key={s.key}><span><strong>{s.flight.airports?.origin}</strong><Icon name="plane" size={16} /><strong>{s.flight.airports?.destination}</strong></span><small>{s.flight.identifier} · {s.flight.date}</small></a>)}</> : <div className="trip-preview-empty"><span><Icon name="bag" size={28} /></span><h3>Make room for your next trip</h3><p>Save a flight after searching.<br />Keep times and gates in one place.</p></div>}<button className="secondary-button" onClick={() => navigate('trips')}><Icon name="plus" size={17} />Manage trips</button><small className="local-caption"><Icon name="shield" size={13} />Saved in this browser only</small></section><section className="data-explainer"><span className="eyebrow">DATA THAT MAKES SENSE</span><h3>Current and historical. Clearly separated.</h3><p><i className="online-dot" />Flight status: current API results</p><p><i className="map-dot" />Aircraft map: OpenSky snapshots</p><p><i className="archive-dot" />Historical insights: annual BTS data</p><button className="text-button" onClick={() => setHelp(true)}>How the data updates<Icon name="arrow" size={15} /></button></section></aside></div></> : <><div className="page-heading"><div><span className="eyebrow">{selected[3].toUpperCase()}</span><h1>{selected[2]}</h1><p>{({ flights: 'The flight information you need, from search to departure.', map: 'Explore observed aircraft across North America. Select one for details.', trips: 'Every journey deserves a little planning.', history: 'Explore past performance, separate from current flight status.' })[page]}</p></div>{page === 'flights' && <span className="outline-tag"><Icon name="clock" size={15} />Updates on request</span>}</div><Suspense fallback={<div className="search-loading" role="status"><span className="spinner" />Loading this page…</div>}>{page === 'flights' && <FlightSearch config={config} preset={preset} onNavigate={navigate} />}{page === 'map' && <AircraftMap />}{page === 'trips' && <Trips onNavigate={navigate} />}{page === 'history' && <HistoricalData />}</Suspense></>}
        {storageError && page !== 'trips' && <p role="alert" className="warning-message">Browser storage is unavailable. New trips may not be retained after closing this page.</p>}
        <footer className="site-footer"><span>FlightIQ <small>A little more clarity for every journey.</small></span><button onClick={() => setHelp(true)}>Data sources & usage<Icon name="info" size={14} /></button></footer>
      </main>
    </div>
    {notice && <div className="toast" role="status"><Icon name="check" size={19} /><span>{notice}</span><button aria-label="Dismiss notification" onClick={() => setNotice('')}><Icon name="close" size={16} /></button></div>}
    {help && <Modal title="Data sources & updates" onClose={() => setHelp(false)}><div className="help-content"><section><h3><Icon name="plane" />Flight status · current lookups</h3><p>Aviationstack supplies available flight status, times and gates. Results are not a continuous live feed and may be delayed. Repeated searches may use a cache lasting about 10 minutes. Results show their retrieval time and cache status.</p><p>The free integration does not include complete historical or future schedules. Airport searches show only the first returned page, not a complete airport board.</p></section><section><h3><Icon name="map" />Aircraft map · position snapshots</h3><p>OpenSky supplies observed aircraft positions. Load or refresh to retrieve a snapshot, cached for about 2 minutes. Callsigns are not verified ticket flight numbers. Destinations and reasons for delays are not inferred.</p></section><section><h3><Icon name="chart" />Historical insights · annual samples</h3><p>The original BTS dataset covers 2024 and provides historical on-time rates and composite scores. Current flight APIs do not replace those historical statistics. The sample year appears only in historical insights.</p></section><section><h3><Icon name="bag" />My trips · browser-local storage</h3><p>Save flight results or record a trip manually. Accounts, automatic import, cloud sync, ticketing and check-in are not available. A manual entry is not a ticket or boarding pass.</p></section><p className="data-caption">Use this information as a travel reference and follow official airline and airport notices. Free APIs have usage limits. The request budget is per server instance, not an account-wide billing cap.</p><div className="source-links"><a href="https://aviationstack.com/" target="_blank" rel="noreferrer">Aviationstack ↗</a><a href="https://opensky-network.org/" target="_blank" rel="noreferrer">OpenSky Network ↗</a><a href="https://www.transtats.bts.gov/" target="_blank" rel="noreferrer">U.S. BTS ↗</a></div></div></Modal>}
  </div>
}
export default function App() { return <TravelProvider><Workspace /></TravelProvider> }
