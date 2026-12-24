const { failure, fetchJson } = require('./provider-utils.cjs')

const FLIGHT_PATTERN = /^(?=.*[A-Z])(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}$/
const text = value => typeof value === 'string' ? value : null
const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : null

function validateQuery(input) {
  const query = typeof input === 'string' ? { flight: input } : input || {}
  const normalized = {}
  for (const key of ['flight', 'origin', 'destination']) {
    if (query[key]) normalized[key] = String(query[key]).trim().toUpperCase()
  }
  if (!Object.keys(normalized).length) throw failure(400, 'Enter a flight number or an airport code.', 'invalid_query')
  if (normalized.flight && !FLIGHT_PATTERN.test(normalized.flight)) throw failure(400, 'Enter a flight number such as AA100, AC123 or UAL100.', 'invalid_flight')
  for (const key of ['origin', 'destination']) {
    if (normalized[key] && !/^[A-Z]{3}$/.test(normalized[key])) throw failure(400, 'Airport codes must contain three letters, such as JFK or YYZ.', 'invalid_airport')
  }
  if (normalized.origin && normalized.origin === normalized.destination) throw failure(400, 'Departure and arrival airports must be different.', 'invalid_airport')
  return normalized
}

function normalize(f) {
  const dep = f.departure || {}
  const arr = f.arrival || {}
  const pair = key => ({ departure: text(dep[key]), arrival: text(arr[key]) })
  return {
    identifier: text(f.flight?.iata) || text(f.flight?.icao),
    // Aviationstack airport timestamps are local wall times, even with a +00:00 suffix.
    // https://blog.apilayer.com/how-to-build-a-live-flight-tracker-with-the-aviationstack-api-and-vibe-code-it/
    timeBasis: 'airport-local',
    date: text(f.flight_date), status: text(f.flight_status),
    airline: text(f.airline?.name),
    codeshare: text(f.flight?.codeshared?.flight_iata) || text(f.flight?.codeshared?.flight_icao),
    airports: { origin: text(dep.iata) || text(dep.icao), destination: text(arr.iata) || text(arr.icao) },
    airportNames: { origin: text(dep.airport), destination: text(arr.airport) },
    timezones: pair('timezone'), scheduled: pair('scheduled'),
    estimated: pair('estimated'), actual: pair('actual'), gate: pair('gate'),
    terminal: pair('terminal'), delayMinutes: { departure: finite(dep.delay), arrival: finite(arr.delay) },
    baggage: text(arr.baggage),
    aircraft: { registration: text(f.aircraft?.registration), type: text(f.aircraft?.icao) || text(f.aircraft?.iata) }
  }
}

function createAviationstack({ apiKey = process.env.AVIATIONSTACK_API_KEY, fetchImpl = fetch,
  maxRequests = Number(process.env.AVIATIONSTACK_MONTHLY_LIMIT || 90), now = Date.now } = {}) {
  let month = ''
  let used = 0
  let blockedUntil = 0
  const limit = Number.isInteger(maxRequests) && maxRequests > 0 ? Math.min(maxRequests, 100) : 90
  return async function lookup(input) {
    const query = validateQuery(input)
    const identifier = query.flight
    if (!apiKey) throw failure(503, 'Flight status is not connected yet. Add the Aviationstack API key on the server.', 'not_configured')
    const currentMonth = new Date(now()).toISOString().slice(0, 7)
    if (month !== currentMonth) { month = currentMonth; used = 0; blockedUntil = 0 }
    if (blockedUntil > now()) throw failure(429, 'Aviationstack quota is temporarily unavailable. Try again later.', 'provider_rate_limit', Math.ceil((blockedUntil - now()) / 1000))
    if (used >= limit) throw failure(429, 'This server instance has reached its monthly Aviationstack request budget.', 'local_budget')
    const url = new URL('https://api.aviationstack.com/v1/flights')
    url.searchParams.set('access_key', apiKey)
    if (identifier) url.searchParams.set(/^[A-Z]{3}\d/.test(identifier) ? 'flight_icao' : 'flight_iata', identifier)
    if (query.origin) url.searchParams.set('dep_iata', query.origin)
    if (query.destination) url.searchParams.set('arr_iata', query.destination)
    url.searchParams.set('limit', '100')
    // No flight_date or paid endpoints: the free plan only retrieves current data.
    used++
    let payload
    try { payload = await fetchJson(url, {}, fetchImpl) }
    catch (error) {
      if (error.status === 429) blockedUntil = now() + (error.retryAfter || 300) * 1000
      throw error
    }
    if (!payload || typeof payload !== 'object') throw failure(502, 'Aviationstack returned an invalid response.')
    if (payload.error) {
      const type = payload.error.type
      if (['usage_limit_reached', 'rate_limit_reached'].includes(type)) {
        blockedUntil = now() + (type === 'usage_limit_reached' ? 86400000 : 300000)
        throw failure(429, 'Aviationstack free request quota is exhausted or rate limited.', 'provider_rate_limit', type === 'usage_limit_reached' ? 86400 : 300)
      }
      throw failure(503, 'Aviationstack rejected the API key, request or free-plan permissions.', 'provider_auth')
    }
    if (!Array.isArray(payload.data)) throw failure(502, 'Aviationstack returned an invalid response.')
    const matching = payload.data.filter(f => f && (!identifier || f.flight?.iata === identifier || f.flight?.icao === identifier)
      && (!query.origin || f.departure?.iata === query.origin)
      && (!query.destination || f.arrival?.iata === query.destination))
    const flights = matching.map(normalize).sort((a, b) => (a.scheduled.departure || '').localeCompare(b.scheduled.departure || ''))
    if (!flights.length) throw failure(404, 'No current flights found for this number. Coverage may be incomplete; historical and future searches are not included.', 'not_found')
    return { provider: 'aviationstack', identifier: identifier || null, query, flights,
      moreAvailable: Number(payload.pagination?.total) > Number(payload.pagination?.offset || 0) + payload.data.length,
      updatedAt: new Date(now()).toISOString(),
      budget: { used, limit, scope: 'server-instance', month } }
  }
}

module.exports = { createAviationstack, FLIGHT_PATTERN, validateQuery }
