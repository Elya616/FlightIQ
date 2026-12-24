export const AIRPORTS = [
  ['JFK', 'New York JFK', 'New York JFK'], ['LGA', 'New York LaGuardia', 'New York LaGuardia'], ['EWR', 'Newark', 'Newark'],
  ['LAX', 'Los Angeles', 'Los Angeles'], ['SFO', 'San Francisco', 'San Francisco'], ['SEA', 'Seattle', 'Seattle'],
  ['ORD', 'Chicago O’Hare', 'Chicago'], ['ATL', 'Atlanta', 'Atlanta'], ['DFW', 'Dallas/Fort Worth', 'Dallas/Fort Worth'],
  ['BOS', 'Boston', 'Boston'], ['MIA', 'Miami', 'Miami'], ['DEN', 'Denver', 'Denver'], ['LAS', 'Las Vegas', 'Las Vegas'],
  ['IAD', 'Washington Dulles', 'Washington Dulles'], ['DCA', 'Washington Reagan', 'Washington Reagan'], ['PHX', 'Phoenix', 'Phoenix'],
  ['YYZ', 'Toronto Pearson', 'Toronto'], ['YVR', 'Vancouver', 'Vancouver'], ['YUL', 'Montréal', 'Montréal'],
  ['YYC', 'Calgary', 'Calgary'], ['YOW', 'Ottawa', 'Ottawa'], ['YEG', 'Edmonton', 'Edmonton'],
  ['MEX', 'Mexico City', 'Mexico City'], ['CUN', 'Cancún', 'Cancún'], ['LHR', 'London Heathrow', 'London Heathrow']
]
export function airportName(code, fallback) { return AIRPORTS.find(a => a[0] === code)?.[1] || fallback || code || 'Airport unavailable' }
export function flightKey(f) { return [f.identifier, f.date, f.airports?.origin, f.airports?.destination].join('|') }
export const STATUS = {
  scheduled: ['Scheduled departure', 'scheduled'], active: ['In flight', 'active'], landed: ['Arrived', 'landed'],
  cancelled: ['Cancelled', 'cancelled'], diverted: ['Diverted', 'warning'], incident: ['Disrupted', 'warning']
}
export function statusInfo(f) {
  if (f.manual) return ['Manual entry', 'manual']
  const result = STATUS[f.status] || ['Status unavailable', 'manual']
  if (f.status === 'scheduled' && f.delayMinutes?.departure > 0) return [`Delayed ${f.delayMinutes.departure} min`, 'warning']
  return result
}
export function timeParts(value, timezone, basis) {
  if (!value) return { time: '—:—', date: 'Time unavailable', zone: timezone || 'Timezone unavailable' }
  if (basis === 'airport-local' || !/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return { time: value.slice(11, 16), date: value.slice(5, 10).replace('-', '/'), zone: timezone || 'Airport local time' }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return { time: '—:—', date: 'Time unavailable', zone: 'Timezone unavailable' }
  try {
    const options = { timeZone: timezone || 'UTC', hour12: false }
    const parts = new Intl.DateTimeFormat('en-GB', { ...options, hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).formatToParts(date)
    return { time: parts.filter(p => ['hour', 'minute', 'literal'].includes(p.type)).map(p => p.value).join('').trim(),
      date: new Intl.DateTimeFormat('en-US', { ...options, month: '2-digit', day: '2-digit' }).format(date),
      zone: parts.find(p => p.type === 'timeZoneName')?.value || timezone || 'UTC' }
  } catch { return { time: value.slice(11, 16), date: value.slice(0, 10), zone: 'Original time (timezone unavailable)' } }
}
export function queryLabel(q) {
  if (q.flight) return q.flight
  if (q.origin && q.destination) return `${q.origin} → ${q.destination}`
  return `${q.origin || q.destination} ${q.origin ? 'Departures' : 'Arrivals'}`
}
export function friendlyError(error) {
  return ({ not_found: 'No current flights found. Check the flight number or airport. Complete past and future schedules are not included in the free data.',
    not_configured: 'Flight data is not configured yet.', provider_auth: 'The data provider could not authorize this request. Please try again later.',
    local_budget: 'This server instance has reached its monthly request budget. Saved trips are still available.', provider_rate_limit: 'The provider request limit has been reached. Please try again later.',
    provider_error: 'The data service is temporarily unavailable. Please try again later.', invalid_flight: 'Enter a valid flight number, such as AA100 or AC123.',
    invalid_airport: 'Enter a three-letter airport code, such as JFK, LAX or YYZ.' })[error.code] || (error.status ? 'The search could not be completed. Check your input and try again.' : 'Unable to reach the data service. Please try again later.')
}
