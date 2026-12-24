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
    if (!/^(?=.*[A-Z])(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}$/.test(form.identifier)) { setError('请输入正确的航班号。'); return }
    if (!/^[A-Z]{3}$/.test(form.origin) || !/^[A-Z]{3}$/.test(form.destination) || form.origin === form.destination) { setError('请填写不同的三位出发、到达机场代码。'); return }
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
      if (!match) { setError(`${entry.flight.identifier}：没有找到与保存日期及航线一致的当前航班，原行程已保留。历史及未来航班可能不在免费数据范围内。`); return }
      update(entry.key, match, data)
    } catch (err) { if (active.current === controller) setError(controller.signal.aborted ? '更新超时，请稍后重试。' : friendlyError(err)) }
    finally { clearTimeout(timer); if (active.current === controller) setBusy(null) }
  }
  const entries = [...saved].filter(x => filter === 'all' || (filter === 'manual' ? x.flight.manual : !x.flight.manual)).sort((a, b) => (b.flight.date || '').localeCompare(a.flight.date || ''))
  return <section><div className="section-heading"><div><h2>把每一程，放在一起 <span className="count-badge">{saved.length}</span></h2><p className="muted">保存已查询的航班，或手动记录未来行程。</p></div><button className="primary-button" onClick={() => { setAdding(true); setError('') }}><Icon name="plus" />添加行程</button></div>
    <div className="privacy-note"><Icon name="shield" /><span><strong>仅保存在当前浏览器</strong> · 无需登录，尚未开启云端同步。清除浏览器数据会移除这些记录。</span></div>
    {storageError && <p role="alert" className="error-message">浏览器存储不可用，当前新增记录可能无法在关闭页面后保留。</p>}
    {error && !adding && <p role="alert" className="error-message">{error}</p>}
    <div className="result-filters">{[['all', '全部行程'], ['live', '已查询航班'], ['manual', '手动记录']].map(([id, label]) => <button className={filter === id ? 'active' : ''} key={id} onClick={() => setFilter(id)}>{label}</button>)}</div>
    <div className="flight-results">{entries.map(entry => <FlightCard key={entry.key} flight={entry.flight} meta={entry.meta} onNavigate={onNavigate} trip refreshing={busy === entry.key} onRefresh={() => refresh(entry)} />)}</div>
    {!entries.length && <div className="empty-state trips-empty"><span className="empty-icon"><Icon name="bag" size={36} /></span><h3>{saved.length ? '暂无此类行程' : '你的下一程，从这里开始'}</h3><p>查询航班后点击「加入行程」，随时回来查看。<br />也可以手动记录旅行计划。</p><button className="primary-button" onClick={() => onNavigate('flights')}><Icon name="search" />去查询航班</button></div>}
    {adding && <Modal title="手动添加行程" onClose={() => setAdding(false)}><p className="muted">这是一条个人旅行记录，不会自动验证航班或生成登机凭证。</p><form onSubmit={add} className="manual-trip-form">{[['identifier', '航班号', 'AA100'], ['origin', '出发机场代码', 'JFK'], ['destination', '到达机场代码', 'YYZ']].map(([key, label, placeholder]) => <label className="field" key={key}><span>{label}</span><input aria-label={label} list={key === 'identifier' ? undefined : 'manual-airports'} value={form[key]} placeholder={placeholder} required maxLength={key === 'identifier' ? 10 : 3} onChange={e => setForm(old => ({ ...old, [key]: e.target.value.toUpperCase() }))} /></label>)}<label className="field"><span>出发日期（出发机场当地日期）</span><input aria-label="出发日期" type="date" required value={form.date} onChange={e => setForm(old => ({ ...old, date: e.target.value }))} /></label><datalist id="manual-airports">{AIRPORTS.map(a => <option key={a[0]} value={a[0]}>{a[1]}</option>)}</datalist>{error && <p className="error-message" role="alert">{error}</p>}<button className="primary-button" type="submit">保存到我的行程<Icon name="arrow" /></button></form></Modal>}
  </section>
}
