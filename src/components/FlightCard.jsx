import { useState } from 'react'
import { airportName, flightKey, statusInfo, timeParts } from '../data/travel'
import { useTravel } from '../data/TravelContext'
import Icon from './Icon'

export default function FlightCard({ flight: f, meta = {}, onNavigate, trip = false, onRefresh, refreshing = false }) {
  const [expanded, setExpanded] = useState(false)
  const { saved, save, remove } = useTravel()
  const key = flightKey(f)
  const isSaved = saved.some(s => s.key === key)
  const [status, tone] = statusInfo(f)
  const basis = f.timeBasis || (meta.provider === 'aviationstack' ? 'airport-local' : undefined)
  const dep = timeParts(f.actual?.departure || f.estimated?.departure || f.scheduled?.departure, f.timezones?.departure, basis)
  const arr = timeParts(f.actual?.arrival || f.estimated?.arrival || f.scheduled?.arrival, f.timezones?.arrival, basis)
  const plannedDep = timeParts(f.scheduled?.departure, f.timezones?.departure, basis)
  const plannedArr = timeParts(f.scheduled?.arrival, f.timezones?.arrival, basis)
  const step = f.status === 'landed' ? 3 : f.status === 'active' ? 2 : 0
  return <article className="flight-card" aria-label={`${f.identifier} ${f.airports?.origin || ''} 至 ${f.airports?.destination || ''}`}>
    <header className="flight-card-header"><div className="flight-identity"><span className="airline-mark">{f.identifier?.replace(/\d/g, '').slice(0, 2)}</span><div><strong>{f.identifier}</strong><span>{f.airline || (f.manual ? '手动添加的行程' : '航空公司待提供')} · {f.date || '日期待提供'}</span></div></div><span className={`status-pill status-${tone}`}><i />{status}</span></header>
    <div className="flight-journey"><div className="flight-end"><span className="airport-city">{airportName(f.airports?.origin, f.airportNames?.origin)}</span><div className="airport-time">{dep.time}</div><strong>{f.airports?.origin || '—'}</strong><span className="airport-zone">{dep.date} · {dep.zone}</span></div>
      <div className="flight-connector"><span>{f.status === 'active' ? '航班飞行中' : f.status === 'landed' ? '已完成航程' : '出发 → 到达'}</span><div className="flight-line"><i /><Icon name="plane" size={23} /><i /></div><small>起降时间均为机场当地时间</small></div>
      <div className="flight-end flight-end-arrival"><span className="airport-city">{airportName(f.airports?.destination, f.airportNames?.destination)}</span><div className="airport-time">{arr.time}</div><strong>{f.airports?.destination || '—'}</strong><span className="airport-zone">{arr.date} · {arr.zone}</span></div></div>
    <div className="flight-essentials"><span>出发航站楼 <strong>{f.terminal?.departure || '—'}</strong></span><span>登机口 <strong>{f.gate?.departure || '—'}</strong></span><span>到达航站楼 <strong>{f.terminal?.arrival || '—'}</strong></span><span>行李转盘 <strong>{f.baggage || '—'}</strong></span></div>
    {expanded && <div className="flight-expanded">{!f.manual && ['scheduled', 'active', 'landed'].includes(f.status) && <div className="flight-progress" aria-label="航班进度">{['计划', '已起飞', '飞行中', '已到达'].map((s, i) => <span key={s} className={i <= step ? 'complete' : ''}><i />{s}</span>)}</div>}
      <dl className="detail-grid"><div><dt>计划起飞</dt><dd>{plannedDep.date} {plannedDep.time} {plannedDep.zone}</dd></div><div><dt>计划到达</dt><dd>{plannedArr.date} {plannedArr.time} {plannedArr.zone}</dd></div><div><dt>出发 / 到达延误</dt><dd>{f.delayMinutes?.departure ?? '—'} / {f.delayMinutes?.arrival ?? '—'} 分钟</dd></div><div><dt>机型 / 注册号</dt><dd>{f.aircraft?.type || '—'} / {f.aircraft?.registration || '—'}</dd></div></dl>
      {f.codeshare && <p className="muted">共享航班执行编号：{f.codeshare}</p>}
      <p className="data-caption">{meta.provider === 'manual' ? '手动记录，尚未通过航班数据验证。' : `${meta.provider || 'Aviationstack'} · 获取于 ${meta.updatedAt ? new Date(meta.updatedAt).toLocaleString('zh-CN') : '时间未记录'} · ${meta.cached ? '缓存结果' : '最近一次查询结果'}。缺失字段显示为「—」。`}</p>
    </div>}
    <footer className="flight-card-footer"><button className="text-button" onClick={() => setExpanded(v => !v)} aria-expanded={expanded}>{expanded ? '收起详情' : '航班详情'}<Icon name="chevron" size={16} /></button><div className="flight-actions">{trip && <button className="text-button" onClick={onRefresh} disabled={refreshing}><Icon name="refresh" size={16} />{refreshing ? '更新中…' : '更新动态'}</button>}{onNavigate && <button className="text-button" onClick={() => onNavigate('map')}><Icon name="map" size={16} />空域地图</button>}<button className={isSaved ? 'save-button saved' : 'save-button'} onClick={() => isSaved ? remove(key) : save(f, meta)}><Icon name={isSaved ? 'check' : 'bookmark'} size={16} />{isSaved ? (trip ? '移除行程' : '已加入行程') : '加入行程'}</button></div></footer>
  </article>
}
