const { test } = require('node:test')
const assert = require('node:assert/strict')
const { lookup } = require('./flightaware.cjs')

test('provider authenticates server-side, constrains dates, sorts matches and maps nullable fields', async () => {
  const result = await lookup('AA100', '2026-12-24', {
    apiKey: 'test-only',
    fetchImpl: async (url, options) => {
      assert.equal(url.origin, 'https://aeroapi.flightaware.com')
      assert.equal(url.searchParams.get('start'), '2026-12-24T00:00:00Z')
      assert.equal(url.searchParams.get('end'), '2026-12-25T00:00:00.000Z')
      assert.equal(options.headers['x-apikey'], 'test-only')
      return { ok: true, json: async () => ({ flights: [
        { ident: 'AA100', scheduled_out: '2026-12-24T18:00:00Z' },
        { ident: 'AA100', scheduled_out: '2026-12-24T12:00:00Z', origin: { code_iata: 'JFK' } }
      ], links: { next: '/next' } }) }
    }
  })
  assert.equal(result.matches, 2)
  assert.equal(result.moreAvailable, true)
  assert.equal(result.scheduled.departure, '2026-12-24T12:00:00Z')
  assert.equal(result.airports.origin, 'JFK')
  assert.equal(result.gate.departure, null)
})

test('missing credentials, empty results and upstream errors remain explicit', async () => {
  await assert.rejects(lookup('AA100', '2026-12-24', { apiKey: '' }), { status: 503 })
  await assert.rejects(lookup('AA100', '2026-12-24', { apiKey: 'test', fetchImpl: async () => ({ ok: true, json: async () => ({ flights: [] }) }) }), { status: 404 })
  await assert.rejects(lookup('AA100', '2026-12-24', { apiKey: 'test', fetchImpl: async () => ({ ok: false, status: 429 }) }), { status: 503 })
  await assert.rejects(lookup('AA100', '2026-12-24', { apiKey: 'test', fetchImpl: async () => { throw new Error('secret upstream detail') } }), { status: 502, message: 'Flight data service is temporarily unavailable.' })
})
