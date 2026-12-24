import { memo } from 'react'
import './RouteCard.css'
function RouteCard({ route, isSelected, onClick }) {
  return <button className={`route-card ${isSelected ? 'selected' : ''}`} onClick={onClick} aria-pressed={isSelected}>
    <div className="route-card-head"><span className="route-name">{route.fromCode} → {route.toCode}</span><strong className="route-score" style={{ color: route.grade?.color }}>{route.score ?? '—'}</strong></div>
    <div className="route-card-meta">{route.from} → {route.to}</div><div className="route-card-meta route-carrier">{route.carrierName}</div>
    <div className="route-card-metrics"><span>Historical on-time {route.onTimePct ?? '—'}%</span><span>Delay {route.delayRate ?? '—'}%</span><span>{route.flightCount?.toLocaleString('en-US') || '—'} sample flights</span></div>
  </button>
}
export default memo(RouteCard)
