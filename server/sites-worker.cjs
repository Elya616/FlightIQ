const { createAviationstack, validateQuery } = require('./aviationstack.cjs')
const { createOpenSky, REGIONS } = require('./opensky.cjs')
const { RequestCache } = require('./provider-utils.cjs')
const assets = require('../.sites-generated/assets.cjs')

const flightCache = new RequestCache({ ttl: 600000 })
const mapCache = new RequestCache({ ttl: 120000, limit: 8 })

function response(body, status = 200, headers = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', ...headers } })
}
function errorResponse(error) { return response({ error: error.status ? error.message : 'The flight data service encountered an error.', code: error.code || 'provider_error' }, error.status || 502, error.retryAfter ? { 'retry-after': String(error.retryAfter) } : {}) }

function providers(env) {
  return {
    aviationstack: createAviationstack({ apiKey: env.AVIATIONSTACK_API_KEY, maxRequests: Number(env.AVIATIONSTACK_MONTHLY_LIMIT || 90) }),
    opensky: createOpenSky({ clientId: env.OPENSKY_CLIENT_ID, clientSecret: env.OPENSKY_CLIENT_SECRET })
  }
}
async function api(request, env) {
  const url = new URL(request.url)
  const { aviationstack, opensky } = providers(env)
  if (url.pathname === '/api/health' || url.pathname === '/api/config') return response({ ok: true, provider: 'aviationstack', configured: Boolean(env.AVIATIONSTACK_API_KEY), historicalSearch: false, flightCacheSeconds: 600, mapProvider: 'opensky', mapCacheSeconds: 120, regions: Object.entries(REGIONS).map(([id, r]) => ({ id, label: r.label, bounds: r.bounds })) })
  if (url.pathname === '/api/aircraft') {
    const region = url.searchParams.get('region') || 'northeast'
    if (!Object.hasOwn(REGIONS, region)) return response({ error: 'Choose a supported map region.', code: 'invalid_region' }, 400)
    try { return response(await mapCache.get(region, () => opensky(region))) } catch (e) { return errorResponse(e) }
  }
  if (url.pathname === '/api/flights') {
    let query
    try { query = validateQuery(Object.fromEntries(['flight', 'origin', 'destination'].map(key => [key, url.searchParams.get(key)]))) } catch (e) { return errorResponse(e) }
    if (url.searchParams.has('date')) return response({ error: 'The free Aviationstack integration only searches current flights. Date searches are disabled.', code: 'unsupported_date' }, 400)
    try { return response(await flightCache.get(JSON.stringify(query), () => aviationstack(query))) } catch (e) { return errorResponse(e) }
  }
  return response({ error: 'Not found' }, 404)
}

module.exports = { async fetch(request, env) {
  if (request.method === 'OPTIONS') return response('', 204)
  if (request.method !== 'GET') return response({ error: 'Only GET requests are supported.' }, 405)
  const url = new URL(request.url)
  if (url.pathname.startsWith('/api/')) return api(request, env)
  const asset = assets[url.pathname] || (url.pathname === '/' ? assets['/index.html'] : null)
  if (!asset) return new Response('Not found', { status: 404 })
  const headers = { 'content-type': asset.type, 'cache-control': asset.type === 'text/html' ? 'no-cache' : 'public, max-age=31536000, immutable' }
  return new Response(Uint8Array.from(atob(asset.data), c => c.charCodeAt(0)), { headers })
} }
