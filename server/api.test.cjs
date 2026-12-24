const { test } = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
process.env.FLIGHT_PROVIDER = 'aviationstack'
process.env.AVIATIONSTACK_API_KEY = ''
const handler = require('./index.cjs')

test('API exposes safe config and rejects invalid, unsupported and unconfigured lookups', async t => {
  const server = http.createServer(handler)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`
  const config = await (await fetch(`${base}/api/config`)).json()
  assert.equal(config.provider, 'aviationstack')
  assert.equal(config.configured, false)
  assert.equal(config.historicalSearch, false)
  assert.equal(config.regions.length, 4)
  assert.equal(JSON.stringify(config).includes('API_KEY'), false)
  assert.equal((await fetch(`${base}/api/flights?flight=AA100&date=2026-12-24`)).status, 400)
  assert.equal((await fetch(`${base}/api/flights?flight=invalid`)).status, 400)
  const missing = await fetch(`${base}/api/flights?flight=AA100`)
  assert.equal(missing.status, 503)
  assert.equal((await missing.json()).code, 'not_configured')
  assert.equal((await fetch(`${base}/api/aircraft?region=global`)).status, 400)
  assert.equal((await fetch(`${base}/api/flights?origin=123`)).status, 400)
  assert.equal((await fetch(`${base}/api/flights?origin=JFK&destination=JFK`)).status, 400)
  assert.equal((await fetch(`${base}/api/flights?origin=JFK`)).status, 503)
  assert.equal((await fetch(`${base}/api/flights?flight=AA100`, { method: 'POST' })).status, 405)
})
