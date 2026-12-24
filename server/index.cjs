const http = require('http')
const { URL } = require('url')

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

async function getFlight(identifier) {
  const key = identifier.toUpperCase()
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  // Provider adapters belong here. Keeping this boundary server-side prevents API keys
  // from reaching the browser and lets us switch providers without changing the UI.
  let value
  if (PROVIDER === 'mock') value = mockFlight(key)
  else throw new Error(`Flight provider "${PROVIDER}" is not configured yet`)

  if (cache.size >= 1000) cache.delete(cache.keys().next().value)
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
  return value
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  if (req.method === 'OPTIONS') return json(res, 204, {})
  if (url.pathname === '/api/health') return json(res, 200, { ok: true, provider: PROVIDER, now: new Date().toISOString() })
  if (url.pathname === '/api/flights' && req.method === 'GET') {
    const identifier = url.searchParams.get('flight')?.trim()
    if (!identifier) return json(res, 400, { error: 'Missing flight query parameter, e.g. ?flight=AA100' })
    if (!/^(?=[A-Z0-9]{2,3}\d{1,4}$)(?=.*[A-Z])[A-Z0-9]{2,3}\d{1,4}$/.test(identifier.toUpperCase())) return json(res, 400, { error: 'Invalid flight number. Use a number such as AA100.' })
    try { return json(res, 200, await getFlight(identifier)) }
    catch (error) { return json(res, 501, { error: error.message }) }
  }
  return json(res, 404, { error: 'Not found' })
})

server.listen(PORT, () => console.log(`FlightIQ API listening on http://localhost:${PORT}`))
