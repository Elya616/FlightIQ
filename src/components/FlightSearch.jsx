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
      if (active.current === controller) setError(controller.signal.aborted ? '查询超时，请稍后重试。' : friendlyError(err))
    } finally { clearTimeout(timer); if (active.current === controller) setBusy(false) }
  }
  function search(event) {
    event.preventDefault()
    let query
    if (mode === 'flight') {
      const flight = input.replace(/\s/g, '').toUpperCase()
      if (!/^(?=.*[A-Z])(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}$/.test(flight)) { setError('请输入正确航班号，例如 AA100、AC123 或 UAL100。'); return }
      query = { flight }
    } else if (mode === 'route') {
      if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) { setError('请输入三位机场代码，例如 JFK、LAX 或 YYZ。'); return }
      if (origin === destination) { setError('出发机场和到达机场不能相同。'); return }
      query = { origin, destination }
    } else {
      if (!/^[A-Z]{3}$/.test(airport)) { setError('请输入三位机场代码，例如 JFK 或 YYZ。'); return }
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
      <div className="section-heading"><h2 id="search-title">{compact ? '查一趟航班，安心出发' : '航班动态查询'}</h2><span className="source-tag"><i />Aviationstack 当前数据</span></div>
      <div className="search-tabs" role="group" aria-label="查询方式">{[['flight', 'plane', '按航班号'], ['route', 'swap', '按航线'], ['airport', 'pin', '机场动态']].map(([id, icon, label]) => <button type="button" key={id} aria-pressed={mode === id} className={mode === id ? 'active' : ''} onClick={() => { setMode(id); setError('') }}><Icon name={icon} size={18} />{label}</button>)}</div>
      <form onSubmit={search} className={`search-form search-form-${mode}`}>
        {mode === 'flight' && <label className="field flight-number-field"><span>航班号 <small>Flight number</small></span><div className="input-icon"><Icon name="plane" /><input aria-label="航班号" placeholder="例如 AA100 / AC123" value={input} onChange={e => setInput(e.target.value.toUpperCase())} maxLength={12} autoComplete="off" required /></div></label>}
        {mode === 'route' && <><label className="field"><span>出发机场 <small>From</small></span><input aria-label="出发机场代码" list="airport-codes" value={origin} onChange={e => setOrigin(e.target.value.toUpperCase())} placeholder="JFK · 纽约" maxLength={3} required /></label><button type="button" className="swap-button" aria-label="交换出发和到达机场" onClick={() => { setOrigin(destination); setDestination(origin) }}><Icon name="swap" /></button><label className="field"><span>到达机场 <small>To</small></span><input aria-label="到达机场代码" list="airport-codes" value={destination} onChange={e => setDestination(e.target.value.toUpperCase())} placeholder="YYZ · 多伦多" maxLength={3} required /></label></>}
        {mode === 'airport' && <><label className="field"><span>机场 <small>Airport</small></span><input aria-label="机场代码" list="airport-codes" placeholder="例如 JFK / YYZ" value={airport} onChange={e => setAirport(e.target.value.toUpperCase())} maxLength={3} required /></label><label className="field"><span>航班方向</span><select aria-label="航班方向" value={direction} onChange={e => setDirection(e.target.value)}><option value="departure">从该机场出发</option><option value="arrival">到达该机场</option></select></label></>}
        <div className="search-period"><Icon name="clock" /><span>当前可查航班<small>不含历史 / 未来时刻表</small></span></div><button className="primary-button search-submit" disabled={busy}><Icon name="search" />{busy ? '查询中…' : '查询航班'}</button>
      </form>
      <datalist id="airport-codes">{AIRPORTS.map(([code, cn, en]) => <option value={code} key={code}>{cn} · {en}</option>)}</datalist>
      <div className="search-bottom"><span><Icon name="info" size={15} />点击查询更新，短时间重复查询使用缓存。动态以航空公司通知为准。</span>{config?.configured && <span className="configured-label"><Icon name="check" size={14} />数据服务已配置</span>}</div>
      {config && !config.configured && <p className="warning-message" role="status">航班数据服务暂未配置，暂时不能查询。地图与本机行程仍可使用。</p>}
      {error && <p className="error-message" role="alert"><Icon name="info" />{error}</p>}
    </section>
    {!result && !busy && recent.length > 0 && <div className="recent-row"><span><Icon name="clock" size={15} />最近查询</span>{recent.map(r => <button key={JSON.stringify(r.query)} onClick={() => { const nextMode = r.query.flight ? 'flight' : r.query.origin && r.query.destination ? 'route' : 'airport'; setMode(nextMode); setInput(r.query.flight || ''); setOrigin(r.query.origin || ''); setDestination(r.query.destination || ''); setAirport(r.query.origin || r.query.destination || ''); setDirection(r.query.origin ? 'departure' : 'arrival'); perform(r.query, nextMode) }}>{r.label}<Icon name="arrow" size={13} /></button>)}</div>}
    {busy && <div className="search-loading" role="status"><span className="spinner" /><strong>正在获取航班动态</strong><p>正在查询数据源，请稍候…</p></div>}
    {result && <section className="results-section" aria-label="查询结果"><div className="section-heading"><div><h2>航班查询结果 <span className="count-badge">{result.flights.length}</span></h2><p className="muted">{result.provider} · 获取时间 {new Date(result.updatedAt).toLocaleString('zh-CN')} · {result.cached ? '缓存数据，非连续更新' : '本次查询获取'}</p></div><span className="outline-tag">机场当地时间</span></div>
      {dates.length > 1 && <label className="returned-date-filter"><span>运营日期</span><select aria-label="结果运营日期" value={dateFilter} onChange={e => { setDateFilter(e.target.value); setPage(1) }}><option value="">全部返回日期</option>{dates.map(d => <option key={d} value={d}>{d}</option>)}</select><small>仅筛选已返回的记录，不额外查询</small></label>}
      <div className="result-filters">{[['all', '全部'], ['active', '飞行中'], ['landed', '已到达'], ['abnormal', '延误 / 异常']].map(([id, label]) => <button key={id} className={status === id ? 'active' : ''} onClick={() => { setStatus(id); setPage(1) }}>{label}<span>{counts[id]}</span></button>)}</div>
      {result.moreAvailable && <p className="warning-message">当前显示数据源返回的第一页，可能不是全部航班。可以按航班号缩小查询范围。</p>}
      <div className="flight-results">{flights.slice((page - 1) * 6, page * 6).map((f, i) => <FlightCard key={`${f.identifier}-${f.date}-${i}`} flight={f} meta={result} onNavigate={onNavigate} />)}</div>
      {!flights.length && <div className="empty-state"><Icon name="search" size={32} /><h3>这个分类下暂时没有航班</h3><p>试试切换到「全部」。</p></div>}
      {pages > 1 && <div className="pagination"><button disabled={page <= 1} onClick={() => setPage(n => n - 1)}>上一页</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(n => n + 1)}>下一页</button></div>}
    </section>}
  </div>
}
