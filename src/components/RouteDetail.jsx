import { motion } from 'framer-motion'
import CountUpScore from './CountUpScore'
import './RouteDetail.css'

const names = { 'On-time %': 'On-time performance', 'Flight volume': 'Flight volume', 'Monthly stability': 'Monthly stability', 'Baggage mishandled': 'Baggage handling', 'Fleet age': 'Fleet age' }
const descriptions = { 'On-time %': 'Historical on-time rate for this airline on this route.', 'Flight volume': 'Flight volume relative to the currently filtered sample.', 'Monthly stability': 'Stability of monthly flight counts, not a delay prediction.', 'Baggage mishandled': 'Carrier-level mishandled baggage metric.', 'Fleet age': 'Carrier-level average fleet age.' }
export default function RouteDetail({ route, onClose, periodLabel }) {
  const { from, to, fromCode, toCode, carrierName, onTimePct, delayRate, cancelRate, flightCount, totalFlightCount, score, grade, scoreBreakdown } = route
  const count = flightCount ?? totalFlightCount
  const formulaText = scoreBreakdown?.length
    ? scoreBreakdown.map(b => `${names[b.name] || b.name}×${(b.weight * 100).toFixed(0)}%`).join(' + ')
    : ''

  const totalWeight = (scoreBreakdown || []).reduce((sum, b) => sum + b.weight, 0)

  return (
    <motion.aside
      className="detail"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
    >
      <div className="detail-header">
        <h2 className="detail-title">{fromCode || from} → {toCode || to}</h2>
        <button type="button" className="detail-close" onClick={onClose} aria-label="Close historical route details">×</button>
      </div>
      {(from || to) && (
        <p className="detail-airline">{from} → {to}</p>
      )}
      {carrierName && <p className="detail-carrier">Airline: {carrierName}</p>}
      {score != null && (
        <div className="detail-score-box">
          <CountUpScore
            value={score}
            color={grade?.color}
            className="detail-score-num"
          />
          <span className="detail-grade" style={{ color: grade?.color }}>{({ Excellent: 'Excellent', Great: 'Great', Good: 'Good', Fair: 'Fair', Poor: 'Poor' })[grade?.label] || grade?.label}</span>
        </div>
      )}

      {scoreBreakdown && scoreBreakdown.length > 0 && (
        <div className="detail-section">
          <h3>Historical score breakdown</h3>
          {formulaText && (
            <p className="detail-formula">
              Weighted total = {formulaText}, divided by the total weight of available factors.
            </p>
          )}
          <ul className="breakdown-list">
            {scoreBreakdown.map((b, i) => (
              <li key={i} className="breakdown-item">
                <div className="breakdown-row">
                  <span className="breakdown-name">{names[b.name] || b.name}</span>
                  <span className="breakdown-value">{b.value}{b.unit}</span>
                </div>
                <div className="breakdown-bar" role="presentation" aria-hidden>
                  <div className="breakdown-bar-fill" style={{ width: `${b.score != null ? b.score : 0}%` }} />
                </div>
                <div className="breakdown-desc">{descriptions[b.name] || b.desc}</div>
                <div className="breakdown-math">
                  Factor {b.score} × weight {Math.round(b.weight * 100)}% = <strong>{b.contribution}</strong> weighted points
                </div>
              </li>
            ))}
          </ul>
          <div className="breakdown-total">
            Composite score = ({scoreBreakdown.map(b => b.contribution).join(' + ')}) / {totalWeight.toFixed(2)} ≈ <strong>{score}</strong> pts
          </div>
        </div>
      )}

      <div className="detail-section">
        <h3>Historical data · {periodLabel}</h3>
        <ul className="detail-facts">
          {onTimePct != null && <li>On-time rate: <strong>{onTimePct}%</strong></li>}
          {delayRate != null && <li>Delay rate (15+ min): <strong>{delayRate}%</strong></li>}
          {cancelRate != null && <li>Cancellation rate: <strong>{cancelRate}%</strong></li>}
          {count != null && <li>Sample flights: <strong>{count}</strong></li>}
        </ul>
        <p className="detail-note">
          Historical sample statistics do not determine whether a specific flight will be on time today. Missing factors are normalized by available weights.
        </p>
      </div>
    </motion.aside>
  )
}
