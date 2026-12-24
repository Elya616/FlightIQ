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
  ['overview', 'home', '出行首页', 'Overview'], ['flights', 'plane', '航班动态', 'Flight status'],
  ['map', 'map', '航班地图', 'Airspace map'], ['trips', 'bag', '我的行程', 'My trips'],
  ['history', 'chart', '历史分析', 'Historical insights']
]
function currentPage() { const value = window.location.hash.replace('#', ''); return NAV.some(n => n[0] === value) ? value : 'overview' }

function RouteIllustration() {
  return <div className="route-illustration" aria-hidden="true"><svg viewBox="0 0 380 160"><defs><pattern id="route-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#ffffff" opacity=".14" /></pattern></defs><rect width="380" height="160" fill="url(#route-grid)" /><path d="M28 128Q110 9 205 78T350 28 M28 128Q150 150 205 78" stroke="#79c3ff" strokeWidth="1.3" fill="none" strokeDasharray="5 6" /><circle cx="28" cy="128" r="5" fill="#98d5ff" /><circle cx="205" cy="78" r="5" fill="#fff" /><circle cx="350" cy="28" r="5" fill="#98d5ff" /><g fill="#d4e9ff" fontSize="13" fontFamily="inherit"><text x="17" y="111">LAX</text><text x="190" y="106">JFK</text><text x="317" y="54">YYZ</text></g></svg><span className="illustration-plane"><Icon name="plane" size={34} /></span><small>北美航线示意 · 非实时轨迹</small></div>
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
  const today = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#overview" aria-label="FlightIQ 出行首页"><span className="brand-symbol"><Icon name="plane" size={23} /></span><span>Flight<span className="brand-iq">IQ</span><small>北美航旅助手</small></span></a><div className="sidebar-label">你的出行工作台</div><nav className="side-nav" aria-label="主导航">{NAV.map(([id, icon, label, en]) => <a key={id} href={`#${id}`} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined}><Icon name={icon} /><span>{label}<small>{en}</small></span>{id === 'trips' && saved.length > 0 && <b>{saved.length}</b>}</a>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><Icon name="globe" size={24} /><strong>每一程，心中有数。</strong><p>航班动态与空域观察，<br />让出发更从容。</p><button onClick={() => navigate('map')}>探索北美空域<Icon name="arrow" size={15} /></button></div><button className="sidebar-help" onClick={() => setHelp(true)}><Icon name="help" size={18} />数据说明与帮助</button><span className="sidebar-version">FLIGHTIQ · PERSONAL EDITION</span></div>
    </aside>
    <div className="workspace"><header className="topbar"><div className="breadcrumb">工作台<Icon name="chevron" size={13} /><strong>{selected[2]}</strong></div><div className="topbar-right"><span className="header-date">{today} <small>本机日期</small></span><button className="service-button" onClick={() => setHelp(true)}><i className={serviceError ? 'offline-dot' : config?.configured ? 'online-dot' : 'pending-dot'} />{serviceError ? '服务连接异常' : config?.configured ? '数据服务已配置' : config ? '数据服务待配置' : '检查数据服务'}</button><a className="avatar" href="#trips" aria-label="我的本机行程"><Icon name="bag" size={18} /></a></div></header>
      <main id="main-content" className="workspace-main">
        {page === 'overview' ? <><section className="welcome-banner"><div><span className="eyebrow">TRAVEL WITH CLARITY</span><h1>下一程，从容出发。</h1><p>查航班、看动态、管行程。<br className="mobile-break" />你的北美航旅信息，一站掌握。</p><span className="banner-label"><i />当前航班动态 & 空域位置查询</span></div><RouteIllustration /></section><div className="home-grid"><div className="home-main"><FlightSearch config={config} preset={preset} onNavigate={navigate} compact /><section className="quick-section"><div className="section-heading"><h2>出行工具</h2><span className="muted">为下一程做好准备</span></div><div className="quick-tools">{[['map', 'map', '航班地图', '看看北美上空，哪些飞机正在飞行', 'blue'], ['flights', 'pin', '机场动态', '按机场查看当前出发和到达航班', 'teal'], ['history', 'chart', '航线可靠性', '用历史准点表现，了解长期趋势', 'amber']].map(([id, icon, title, desc, tone]) => <button key={title} onClick={() => navigate(id, id === 'flights' ? { mode: 'airport' } : undefined)}><span className={`tool-icon tool-${tone}`}><Icon name={icon} size={23} /></span><h3>{title}</h3><p>{desc}</p><span className="tool-link">{id === 'history' ? '查看历史分析' : '立即查看'}<Icon name="arrow" size={16} /></span></button>)}</div></section></div>
          <aside className="home-aside"><section className="trip-preview"><div className="section-heading"><h2>我的行程</h2><a href="#trips" aria-label="查看全部行程"><Icon name="arrow" size={18} /></a></div>{saved.length ? <><span className="trip-count">{saved.length}<small>趟已保存行程</small></span>{saved.slice(-2).reverse().map(s => <a className="mini-trip" href="#trips" key={s.key}><span><strong>{s.flight.airports?.origin}</strong><Icon name="plane" size={16} /><strong>{s.flight.airports?.destination}</strong></span><small>{s.flight.identifier} · {s.flight.date}</small></a>)}</> : <div className="trip-preview-empty"><span><Icon name="bag" size={28} /></span><h3>留住你的下一程</h3><p>查询后加入行程，<br />起降时间、登机口集中查看。</p></div>}<button className="secondary-button" onClick={() => navigate('trips')}><Icon name="plus" size={17} />管理我的行程</button><small className="local-caption"><Icon name="shield" size={13} />仅保存在当前浏览器</small></section><section className="data-explainer"><span className="eyebrow">DATA THAT MAKES SENSE</span><h3>动态与历史，清楚分开。</h3><p><i className="online-dot" />航班动态：当前 API 查询</p><p><i className="map-dot" />空域地图：OpenSky 位置快照</p><p><i className="archive-dot" />历史分析：BTS 年度样本</p><button className="text-button" onClick={() => setHelp(true)}>了解数据更新方式<Icon name="arrow" size={15} /></button></section></aside></div></> : <><div className="page-heading"><div><span className="eyebrow">{selected[3].toUpperCase()}</span><h1>{selected[2]}</h1><p>{({ flights: '从查询到出发，把你关心的信息放在最前面。', map: '观察北美空域的飞机位置，点击飞机了解更多。', trips: '每一趟出行，都值得被好好安排。', history: '用历史表现辅助判断，与当前航班动态分开查看。' })[page]}</p></div>{page === 'flights' && <span className="outline-tag"><Icon name="clock" size={15} />按需查询更新</span>}</div><Suspense fallback={<div className="search-loading" role="status"><span className="spinner" />正在准备页面…</div>}>{page === 'flights' && <FlightSearch config={config} preset={preset} onNavigate={navigate} />}{page === 'map' && <AircraftMap />}{page === 'trips' && <Trips onNavigate={navigate} />}{page === 'history' && <HistoricalData />}</Suspense></>}
        {storageError && page !== 'trips' && <p role="alert" className="warning-message">浏览器存储暂不可用，新行程可能无法在关闭页面后保留。</p>}
        <footer className="site-footer"><span>FlightIQ <small>让每一次出发，更有把握。</small></span><button onClick={() => setHelp(true)}>数据来源与使用说明<Icon name="info" size={14} /></button></footer>
      </main>
    </div>
    {notice && <div className="toast" role="status"><Icon name="check" size={19} /><span>{notice}</span><button aria-label="关闭提示" onClick={() => setNotice('')}><Icon name="close" size={16} /></button></div>}
    {help && <Modal title="数据来源与更新说明" onClose={() => setHelp(false)}><div className="help-content"><section><h3><Icon name="plane" />航班动态 · 当前查询</h3><p>通过 Aviationstack 获取当前可用的航班状态、起降时间和登机口。查询结果不是连续实时推送，可能有来源延迟；重复查询可能读取约 10 分钟内的缓存。获取时间与缓存标记会显示在结果上。</p><p>免费方案不包含完整的历史和未来时刻表。按机场查询只显示返回的第一页，不能当作完整机场航显。</p></section><section><h3><Icon name="map" />空域地图 · 位置快照</h3><p>OpenSky 提供实际观测到的飞机位置。点击加载或刷新获取快照，缓存约 2 分钟。呼号不是已核实的商业航班号，不会自动推断目的地或延误原因。</p></section><section><h3><Icon name="chart" />历史分析 · 年度样本</h3><p>原项目的 BTS 数据集来自 2024 年，显示历史准点率和综合评分。接入实时 API 不会自动替换历史统计，因此年份只保留在历史分析页面。</p></section><section><h3><Icon name="bag" />我的行程 · 本机保存</h3><p>保存查询结果或手动记录行程。当前没有账户登录、自动导入、云端同步、出票和值机功能；手动记录不是机票或登机凭证。</p></section><p className="data-caption">数据供出行参考，请以机场与航空公司的正式通知为准。免费接口有额度与用途限制，当前查询预算为按实例计数，不是账户级计费上限。</p><div className="source-links"><a href="https://aviationstack.com/" target="_blank" rel="noreferrer">Aviationstack ↗</a><a href="https://opensky-network.org/" target="_blank" rel="noreferrer">OpenSky Network ↗</a><a href="https://www.transtats.bts.gov/" target="_blank" rel="noreferrer">美国 BTS ↗</a></div></div></Modal>}
  </div>
}
export default function App() { return <TravelProvider><Workspace /></TravelProvider> }
