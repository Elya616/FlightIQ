import { motion } from 'framer-motion'
import CountUpScore from './CountUpScore'
import './RouteDetail.css'

const names = { 'On-time %': '准点表现', 'Flight volume': '航班量', 'Monthly stability': '月度稳定性', 'Baggage mishandled': '行李处理', 'Fleet age': '机队年龄' }
const descriptions = { 'On-time %': '这家航空公司在此航线的历史准点率。', 'Flight volume': '相对于当前筛选样本的航班量。', 'Monthly stability': '各月航班数量的稳定程度，不是延误预测。', 'Baggage mishandled': '航空公司级别的行李错运指标。', 'Fleet age': '航空公司级别的平均机队年龄。' }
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
        <button type="button" className="detail-close" onClick={onClose} aria-label="关闭历史航线详情">×</button>
      </div>
      {(from || to) && (
        <p className="detail-airline">{from} → {to}</p>
      )}
      {carrierName && <p className="detail-carrier">航空公司：{carrierName}</p>}
      {score != null && (
        <div className="detail-score-box">
          <CountUpScore
            value={score}
            color={grade?.color}
            className="detail-score-num"
          />
          <span className="detail-grade" style={{ color: grade?.color }}>{({ Excellent: '优秀', Great: '很好', Good: '良好', Fair: '一般', Poor: '较低' })[grade?.label] || grade?.label}</span>
        </div>
      )}

      {scoreBreakdown && scoreBreakdown.length > 0 && (
        <div className="detail-section">
          <h3>历史评分构成</h3>
          {formulaText && (
            <p className="detail-formula">
              加权总分 = {formulaText}，再除以可用指标的总权重。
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
                  指标 {b.score} × 权重 {Math.round(b.weight * 100)}% = <strong>{b.contribution}</strong> 加权分
                </div>
              </li>
            ))}
          </ul>
          <div className="breakdown-total">
            综合评分 = ({scoreBreakdown.map(b => b.contribution).join(' + ')}) / {totalWeight.toFixed(2)} ≈ <strong>{score}</strong> 分
          </div>
        </div>
      )}

      <div className="detail-section">
        <h3>历史数据 · {periodLabel}</h3>
        <ul className="detail-facts">
          {onTimePct != null && <li>准点率：<strong>{onTimePct}%</strong></li>}
          {delayRate != null && <li>延误率（≥15 分钟）：<strong>{delayRate}%</strong></li>}
          {cancelRate != null && <li>取消率：<strong>{cancelRate}%</strong></li>}
          {count != null && <li>航班样本：<strong>{count}</strong></li>}
        </ul>
        <p className="detail-note">
          这些是历史样本的统计值，不能用于判断今天某一趟航班是否准点。缺失指标按可用权重归一化计算。
        </p>
      </div>
    </motion.aside>
  )
}
