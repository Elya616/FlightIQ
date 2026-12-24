const http = require('http')
const { URL } = require('url')
const { lookup } = require('./flightaware.cjs')

const PORT = Number(process.env.PORT || 8787)
const PROVIDER = process.env.FLIGHT_PROVIDER || 'mock'
const cache = new Map()
const CACHE_TTL_MS = Number(process.env.FLIGHT_CACHE_TTL_MS || 60_000)

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': process.env.CORS_ORIGIN || '*',
    'cache-control': 'no-store'
  })
  res.end(JSON.stringify(body))
}

function mockFlight(identifier) {
  return {
    provider: 'mock',
    identifier: identifier.toUpperCase(),
    status: null,
    message: 'Development mode: configure a flight-data provider to receive live status.',
    updatedAt: new Date().toISOString(),
    scheduled: { departure: null, arrival: null },
    estimated: { departure: null, arrival: null },
    airports: { origin: null, destination: null },
    gate: { departure: null, arrival: null }
  }
}

async function getFlight(identifier, date) {
  const key = `${identifier.toUpperCase()}:${date}`
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  // Provider adapters belong here. Keeping this boundary server-side prevents API keys
  // from reaching the browser and lets us switch providers without changing the UI.
  let value
  if (PROVIDER === 'mock') value = { ...mockFlight(identifier), date }
  else if (PROVIDER === 'flightaware') value = await lookup(identifier.toUpperCase(), date)
  else throw new Error(`Flight provider "${PROVIDER}" is not configured yet`)

  if (cache.size >= 1000) cache.delete(cache.keys().next().value)
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
  return value
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  if (req.method === 'OPTIONS') return json(res, 204, {})
  if (url.pathname === '/api/health') return json(res, 200, { ok: true, provider: PROVIDER, now: new Date().toISOString() })
  if (url.pathname === '/api/flights' && req.method === 'GET') {
    const identifier = url.searchParams.get('flight')?.trim()
    if (!identifier) return json(res, 400, { error: 'Missing flight query parameter, e.g. ?flight=AA100' })
    if (!/^(?=[A-Z0-9]{2,3}\d{1,4}$)(?=.*[A-Z])[A-Z0-9]{2,3}\d{1,4}$/.test(identifier.toUpperCase())) return json(res, 400, { error: 'Invalid flight number. Use a number such as AA100.' })
    const date = url.searchParams.get('date') || new Date().toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return json(res, 400, { error: 'Invalid UTC departure date.' })
    const day = Math.floor(Date.parse(date) / 86400000)
    const today = Math.floor(Date.now() / 86400000)
    if (day < today - 9 || day > today + 1) return json(res, 400, { error: 'Choose a UTC departure date from 9 days ago through tomorrow.' })
    try { return json(res, 200, await getFlight(identifier, date)) }
    catch (error) { return json(res, error.status || 503, { error: error.status ? error.message : 'Flight provider is not configured.' }) }
  }
  return json(res, 404, { error: 'Not found' })
}

module.exports = handler
if (require.main === module) {
  const server = http.createServer(handler)
  server.listen(PORT, () => console.log(`FlightIQ API listening on http://localhost:${PORT}`))
}
