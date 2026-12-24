export const AIRPORTS = [
  ['JFK', '纽约肯尼迪', 'New York JFK'], ['LGA', '纽约拉瓜迪亚', 'New York LaGuardia'], ['EWR', '纽瓦克', 'Newark'],
  ['LAX', '洛杉矶', 'Los Angeles'], ['SFO', '旧金山', 'San Francisco'], ['SEA', '西雅图', 'Seattle'],
  ['ORD', '芝加哥奥黑尔', 'Chicago'], ['ATL', '亚特兰大', 'Atlanta'], ['DFW', '达拉斯', 'Dallas/Fort Worth'],
  ['BOS', '波士顿', 'Boston'], ['MIA', '迈阿密', 'Miami'], ['DEN', '丹佛', 'Denver'], ['LAS', '拉斯维加斯', 'Las Vegas'],
  ['IAD', '华盛顿杜勒斯', 'Washington Dulles'], ['DCA', '华盛顿里根', 'Washington Reagan'], ['PHX', '凤凰城', 'Phoenix'],
  ['YYZ', '多伦多皮尔逊', 'Toronto'], ['YVR', '温哥华', 'Vancouver'], ['YUL', '蒙特利尔', 'Montréal'],
  ['YYC', '卡尔加里', 'Calgary'], ['YOW', '渥太华', 'Ottawa'], ['YEG', '埃德蒙顿', 'Edmonton'],
  ['MEX', '墨西哥城', 'Mexico City'], ['CUN', '坎昆', 'Cancún'], ['LHR', '伦敦希思罗', 'London Heathrow']
]
export function airportName(code, fallback) { return AIRPORTS.find(a => a[0] === code)?.[1] || fallback || code || '机场待提供' }
export function flightKey(f) { return [f.identifier, f.date, f.airports?.origin, f.airports?.destination].join('|') }
export const STATUS = {
  scheduled: ['计划起飞', 'scheduled'], active: ['飞行中', 'active'], landed: ['已到达', 'landed'],
  cancelled: ['已取消', 'cancelled'], diverted: ['已备降', 'warning'], incident: ['航班异常', 'warning']
}
export function statusInfo(f) {
  if (f.manual) return ['手动记录', 'manual']
  const result = STATUS[f.status] || ['状态待更新', 'manual']
  if (f.status === 'scheduled' && f.delayMinutes?.departure > 0) return [`延误 ${f.delayMinutes.departure} 分钟`, 'warning']
  return result
}
export function timeParts(value, timezone, basis) {
  if (!value) return { time: '—:—', date: '时间待提供', zone: timezone || '时区待提供' }
  if (basis === 'airport-local' || !/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return { time: value.slice(11, 16), date: value.slice(5, 10).replace('-', '/'), zone: timezone || '机场当地时间' }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return { time: '—:—', date: '时间待提供', zone: '时区待提供' }
  try {
    const options = { timeZone: timezone || 'UTC', hour12: false }
    const parts = new Intl.DateTimeFormat('en-GB', { ...options, hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).formatToParts(date)
    return { time: parts.filter(p => ['hour', 'minute', 'literal'].includes(p.type)).map(p => p.value).join('').trim(),
      date: new Intl.DateTimeFormat('zh-CN', { ...options, month: '2-digit', day: '2-digit' }).format(date),
      zone: parts.find(p => p.type === 'timeZoneName')?.value || timezone || 'UTC' }
  } catch { return { time: value.slice(11, 16), date: value.slice(0, 10), zone: '原始时间（时区未知）' } }
}
export function queryLabel(q) {
  if (q.flight) return q.flight
  if (q.origin && q.destination) return `${q.origin} → ${q.destination}`
  return `${q.origin || q.destination} ${q.origin ? '出发' : '到达'}`
}
export function friendlyError(error) {
  return ({ not_found: '暂未查到当前航班。请核对航班号或机场；免费数据不包含完整的历史和未来时刻表。',
    not_configured: '航班服务尚未配置，暂时无法查询。', provider_auth: '数据服务暂时无法授权，请稍后再试。',
    local_budget: '本实例的本月查询预算已用完，已保存的行程仍可查看。', provider_rate_limit: '数据服务已达到请求限制，请稍后再试。',
    provider_error: '数据服务暂时不可用，请稍后重试。', invalid_flight: '请输入正确航班号，例如 AA100 或 AC123。',
    invalid_airport: '请输入三位机场代码，例如 JFK、LAX 或 YYZ。' })[error.code] || (error.status ? '查询暂时无法完成，请检查输入后重试。' : '无法连接数据服务，请稍后重试。')
}
