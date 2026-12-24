const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createAviationstack } = require('./aviationstack.cjs')
const { createOpenSky } = require('./opensky.cjs')
const { RequestCache } = require('./provider-utils.cjs')
const response = data => ({ ok: true, status: 200, json: async () => data })
const now = () => Date.parse('2026-12-24T12:00:00Z')
const flight = { flight: { iata: 'AA100', icao: 'AAL100' }, flight_date: '2026-12-24', flight_status: 'active',
  departure: { iata: 'JFK', scheduled: '2026-12-24T08:00:00-05:00', timezone: 'America/New_York' },
  arrival: { iata: 'LAX', delay: 0 }, aircraft: null }

test('Aviationstack uses HTTPS, exact number filters, no paid date parameter, and retains multiple flights', async () => {
  let calls = 0
  const lookup = createAviationstack({ apiKey: 'test-only', now, fetchImpl: async url => {
    calls++
    assert.equal(url.protocol, 'https:')
    assert.equal(url.searchParams.get('access_key'), 'test-only')
    assert.equal(url.searchParams.has('flight_date'), false)
    assert.equal(url.searchParams.get(calls === 1 ? 'flight_iata' : 'flight_icao'), calls === 1 ? 'AA100' : 'AAL100')
    return response({ data: [flight, { ...flight, flight_date: '2026-12-25' }], pagination: { total: 3, offset: 0 } })
  } })
  const result = await lookup('AA100')
  assert.equal(result.flights.length, 2)
  assert.equal(result.moreAvailable, true)
  assert.equal(result.flights[0].delayMinutes.arrival, 0)
  assert.equal(result.flights[0].gate.departure, null)
  assert.equal(result.flights[0].timezones.departure, 'America/New_York')
  assert.equal(result.flights[0].timeBasis, 'airport-local')
  assert.equal(JSON.stringify(result).includes('test-only'), false)
  await lookup('AAL100')
})

test('Aviationstack stops before network calls without a key or after budget, resetting next month', async () => {
  await assert.rejects(createAviationstack({ apiKey: '' })('AA100'), { status: 503, code: 'not_configured' })
  let clock = now()
  let calls = 0
  const lookup = createAviationstack({ apiKey: 'test', maxRequests: 1, now: () => clock, fetchImpl: async () => { calls++; return response({ data: [flight] }) } })
  await lookup('AA100')
  await assert.rejects(lookup('AA100'), { status: 429, code: 'local_budget' })
  assert.equal(calls, 1)
  clock = Date.parse('2027-01-01T12:00:00Z')
  await lookup('AA100')
  assert.equal(calls, 2)
})

test('route and airport filters stay on the free flights endpoint and discard unrelated records', async () => {
  let calls = 0
  const lookup = createAviationstack({ apiKey: 'test-only', now, fetchImpl: async url => {
    calls++
    assert.equal(url.pathname, '/v1/flights')
    assert.equal(url.searchParams.get('dep_iata'), 'JFK')
    assert.equal(url.searchParams.get('arr_iata'), calls === 1 ? 'LAX' : null)
    assert.equal(url.searchParams.has('flight_date'), false)
    return response({ data: [flight, { ...flight, departure: { iata: 'YYZ' } }] })
  } })
  assert.equal((await lookup({ origin: 'jfk', destination: 'lax' })).flights.length, 1)
  assert.equal((await lookup({ origin: 'JFK' })).flights.length, 1)
  await assert.rejects(lookup({ origin: 'JFK', destination: 'JFK' }), { status: 400 })
  await assert.rejects(lookup({ origin: '123' }), { status: 400 })
  assert.equal(calls, 2)
})

test('saved trip identity distinguishes dates and routes; status remains unknown without provider evidence', async () => {
  const { flightKey, statusInfo, timeParts } = await import('../src/data/travel.js')
  const f = { identifier: 'AA100', date: '2026-12-24', airports: { origin: 'JFK', destination: 'LHR' } }
  assert.notEqual(flightKey(f), flightKey({ ...f, date: '2026-12-25' }))
  assert.deepEqual(statusInfo(f), ['Status unavailable', 'manual'])
  assert.deepEqual(statusInfo({ ...f, manual: true, status: 'active' }), ['Manual entry', 'manual'])
  assert.equal(timeParts(null).time, '—:—')
  assert.equal(timeParts('2026-12-24T13:00:00Z', 'America/New_York').time, '08:00')
  assert.equal(timeParts('2026-12-24T18:00:00+00:00', 'America/New_York', 'airport-local').time, '18:00')
  assert.equal(timeParts('2026-12-25T06:20:00+00:00', 'Europe/London', 'airport-local').date, '12/25')
})

test('Aviationstack handles HTTP-200 API errors without exposing provider details', async () => {
  let calls = 0
  const lookup = createAviationstack({ apiKey: 'secret', now, fetchImpl: async () => { calls++; return response({ error: { type: 'usage_limit_reached', info: 'secret' } }) } })
  await assert.rejects(lookup('AA100'), error => error.status === 429 && !error.message.includes('secret'))
  await assert.rejects(lookup('AC123'), { status: 429 })
  assert.equal(calls, 1)
  await assert.rejects(createAviationstack({ apiKey: 'test', fetchImpl: async () => response({ data: [] }) })('AA100'), { status: 404 })
  await assert.rejects(createAviationstack({ apiKey: 'test', fetchImpl: async () => response({}) })('AA100'), { status: 502 })
})

function state(overrides = {}) {
  return Object.assign(['abc123', 'AAL100  ', 'United States', now() / 1000 - 10, now() / 1000, -74, 40, 1000, false, 100, 90], overrides)
}

test('OpenSky bounds anonymous queries and excludes ground, missing, stale and outside positions', async () => {
  const positions = createOpenSky({ clientId: '', clientSecret: '', now, fetchImpl: async (url, options) => {
    assert.equal(url.searchParams.get('lamin'), '36')
    assert.deepEqual(options.headers, {})
    return response({ time: now() / 1000, states: [state(), state({ 5: null }), state({ 3: now() / 1000 - 121 }), state({ 8: true }), state({ 5: -120 })] })
  } })
  const result = await positions('northeast')
  assert.equal(result.aircraft.length, 1)
  assert.equal(result.aircraft[0].callsign, 'AAL100')
  assert.equal(result.aircraft[0].speedMetersPerSecond, 100)
  assert.equal(result.access, 'anonymous')
  await assert.rejects(positions('__proto__'), { status: 400 })
})

test('OpenSky caches OAuth tokens and refreshes rejected credentials once', async () => {
  let tokens = 0
  let calls = 0
  const positions = createOpenSky({ clientId: 'client', clientSecret: 'secret', now, fetchImpl: async (url, options) => {
    if (String(url).includes('/token')) { tokens++; assert.equal(new URLSearchParams(options.body).get('client_secret'), 'secret'); return response({ access_token: `token-${tokens}`, expires_in: 1800 }) }
    calls++
    assert.equal(options.headers.Authorization, `Bearer token-${tokens}`)
    if (calls === 2) return { ok: false, status: 401 }
    return response({ time: now() / 1000, states: null })
  } })
  await positions()
  await positions()
  assert.equal(tokens, 2)
  assert.equal(calls, 3)
})

test('OpenSky provider cooldown applies across regions, without repeated requests', async () => {
  let calls = 0
  const positions = createOpenSky({ clientId: '', clientSecret: '', now, fetchImpl: async () => {
    calls++
    return { ok: false, status: 429, headers: { get: () => '3600' } }
  } })
  await assert.rejects(positions('west'), { status: 429, retryAfter: 3600 })
  await assert.rejects(positions('central'), { status: 429 })
  assert.equal(calls, 1)
})

test('cache coalesces concurrent lookups, expires results, and caches failures', async () => {
  let clock = now()
  let calls = 0
  const cache = new RequestCache({ now: () => clock, ttl: 600000 })
  const load = async () => { calls++; return { flights: [] } }
  await Promise.all([cache.get('a', load), cache.get('a', load)])
  assert.equal(calls, 1)
  assert.equal((await cache.get('a', load)).cached, true)
  clock += 600001
  assert.equal((await cache.get('a', load)).cached, false)
  assert.equal(calls, 2)
  const fail = async () => { calls++; throw Object.assign(new Error('Not found'), { status: 404 }) }
  await assert.rejects(cache.get('b', fail))
  await assert.rejects(cache.get('b', fail))
  assert.equal(calls, 3)
})

test('airport timestamps retain the correct timezone and handle missing times', async () => {
  const { flightTime } = await import('../src/data/live-api.js')
  assert.equal(flightTime(null, 'America/New_York'), 'Unavailable')
  const local = flightTime('2026-12-24T08:00:00', 'America/New_York')
  assert.equal(local, '2026-12-24 08:00:00 (America/New_York)')
  assert.match(flightTime('2026-12-24T13:00:00Z', 'America/New_York'), /America\/New_York/)
})
