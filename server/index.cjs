const http = require('http')
const { URL } = require('url')
const fs = require('node:fs')
const path = require('node:path')
// Node 22 local convenience; hosted platforms supply environment variables directly.
const envFile = path.join(__dirname, '..', '.env')
if (!process.env.VERCEL && fs.existsSync(envFile) && process.loadEnvFile) process.loadEnvFile(envFile)
const { lookup } = require('./flightaware.cjs')
const { createAviationstack, validateQuery } = require('./aviationstack.cjs')
const { createOpenSky, REGIONS } = require('./opensky.cjs')
const { RequestCache } = require('./provider-utils.cjs')

const PORT = Number(process.env.PORT || 8787)
const PROVIDER = process.env.FLIGHT_PROVIDER || 'aviationstack'
const requestedTtl = Number(process.env.FLIGHT_CACHE_TTL_MS)
const CACHE_TTL_MS = Number.isFinite(requestedTtl) && requestedTtl >= 600000 ? Math.min(requestedTtl, 86400000) : 600000
const flightCache = new RequestCache({ ttl: CACHE_TTL_MS })
const mapCache = new RequestCache({ ttl: 120000, limit: 8 })
const aviationstack = createAviationstack()
const opensky = createOpenSky()

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': process.env.CORS_ORIGIN || '*',
    'access-control-allow-methods': 'GET, OPTIONS',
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

async function getFlight(query, date) {
  const identifier = query.flight
  const key = `${identifier || ''}:${query.origin || ''}:${query.destination || ''}:${date}`
  return flightCache.get(key, async () => {
    if (PROVIDER === 'aviationstack') return aviationstack(query)
    const value = PROVIDER === 'mock' ? { ...mockFlight(identifier), date } : await lookup(identifier.toUpperCase(), date)
    return { provider: PROVIDER, flights: [value], moreAvailable: value.moreAvailable || value.matches > 1, updatedAt: value.updatedAt }
  })
}

function sendError(res, error) {
  if (error.retryAfter) res.setHeader('retry-after', String(error.retryAfter))
  return json(res, error.status || 502, { error: error.status ? error.message : 'The flight data service encountered an error.', code: error.code || 'provider_error' })
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  if (req.method === 'OPTIONS') return json(res, 204, {})
  if (req.method !== 'GET') return json(res, 405, { error: 'Only GET requests are supported.' })
  if (url.pathname === '/api/health' || url.pathname === '/api/config') return json(res, 200, {
    ok: true, provider: PROVIDER,
    configured: PROVIDER === 'aviationstack' ? Boolean(process.env.AVIATIONSTACK_API_KEY) : PROVIDER === 'mock' || Boolean(process.env.FLIGHTAWARE_API_KEY),
    historicalSearch: PROVIDER === 'flightaware', flightCacheSeconds: CACHE_TTL_MS / 1000,
    mapProvider: 'opensky', mapCacheSeconds: 120,
    regions: Object.entries(REGIONS).map(([id, r]) => ({ id, label: r.label, bounds: r.bounds }))
  })
  if (url.pathname === '/api/aircraft') {
    const region = url.searchParams.get('region') || 'northeast'
    if (!Object.hasOwn(REGIONS, region)) return json(res, 400, { error: 'Choose a supported map region.', code: 'invalid_region' })
    try { return json(res, 200, await mapCache.get(region, () => opensky(region))) }
    catch (error) { return sendError(res, error) }
  }
  if (url.pathname === '/api/flights' && req.method === 'GET') {
    let query
    try { query = validateQuery(Object.fromEntries(['flight', 'origin', 'destination'].map(key => [key, url.searchParams.get(key)]))) }
    catch (error) { return sendError(res, error) }
    if (!['aviationstack', 'flightaware', 'mock'].includes(PROVIDER)) return json(res, 503, { error: 'Flight provider is not configured.', code: 'not_configured' })
    if (PROVIDER !== 'aviationstack' && (!query.flight || query.origin || query.destination)) return json(res, 400, { error: 'Airport searches require the Aviationstack integration.', code: 'unsupported_query' })
    if (PROVIDER === 'aviationstack' && url.searchParams.has('date')) return json(res, 400, { error: 'The free Aviationstack integration only searches current flights. Date searches are disabled.', code: 'unsupported_date' })
    const date = url.searchParams.get('date') || new Date().toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return json(res, 400, { error: 'Invalid UTC departure date.' })
    const day = Math.floor(Date.parse(date) / 86400000)
    const today = Math.floor(Date.now() / 86400000)
    if (day < today - 9 || day > today + 1) return json(res, 400, { error: 'Choose a UTC departure date from 9 days ago through tomorrow.' })
    try { return json(res, 200, await getFlight(query, date)) }
    catch (error) { return sendError(res, error) }
  }
  return json(res, 404, { error: 'Not found' })
}

module.exports = handler
if (require.main === module) {
  const server = http.createServer(handler)
  server.listen(PORT, () => console.log(`FlightIQ API listening on http://localhost:${PORT}`))
}
