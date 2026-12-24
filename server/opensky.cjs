const { failure, fetchJson } = require('./provider-utils.cjs')

// Fixed regions bound API credit consumption and keep browser queries predictable.
const REGIONS = {
  northeast: { label: 'Northeast US & Eastern Canada', bounds: [36, -85, 49, -65] },
  west: { label: 'US & Canada West Coast', bounds: [30, -130, 55, -110] },
  central: { label: 'Central US & Canada', bounds: [25, -110, 55, -85] },
  north_america: { label: 'North America', bounds: [15, -170, 75, -50] }
}
const number = value => typeof value === 'number' && Number.isFinite(value) ? value : null

function createOpenSky({ clientId = process.env.OPENSKY_CLIENT_ID, clientSecret = process.env.OPENSKY_CLIENT_SECRET,
  fetchImpl = fetch, now = Date.now } = {}) {
  let token = null
  let expiresAt = 0
  let pendingToken = null
  let blockedUntil = 0

  async function headers() {
    if (!clientId && !clientSecret) return {}
    if (!clientId || !clientSecret) throw failure(503, 'Configure both OpenSky client ID and client secret, or leave both unset for anonymous access.', 'not_configured')
    if (!token || now() >= expiresAt) {
      if (!pendingToken) pendingToken = (async () => {
        const payload = await fetchJson('https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token', {
          method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }).toString()
        }, fetchImpl)
        if (typeof payload.access_token !== 'string' || !Number.isFinite(payload.expires_in) || payload.expires_in <= 0) throw failure(502, 'OpenSky returned an invalid authentication response.')
        token = payload.access_token
        expiresAt = now() + Math.max(1, payload.expires_in - 30) * 1000
      })().finally(() => { pendingToken = null })
      await pendingToken
    }
    return { Authorization: `Bearer ${token}` }
  }

  return async function positions(region = 'northeast') {
    if (!Object.hasOwn(REGIONS, region)) throw failure(400, 'Choose a supported map region.', 'invalid_region')
    if (blockedUntil > now()) throw failure(429, 'OpenSky request quota is temporarily unavailable.', 'provider_rate_limit', Math.ceil((blockedUntil - now()) / 1000))
    const [lamin, lomin, lamax, lomax] = REGIONS[region].bounds
    const url = new URL('https://opensky-network.org/api/states/all')
    Object.entries({ lamin, lomin, lamax, lomax }).forEach(([key, value]) => url.searchParams.set(key, value))
    let payload
    try {
      try { payload = await fetchJson(url, { headers: await headers() }, fetchImpl) }
      catch (error) {
        if (error.code !== 'provider_auth' || !clientId || !token) throw error
        token = null
        payload = await fetchJson(url, { headers: await headers() }, fetchImpl)
      }
    } catch (error) {
      if (error.status === 429) blockedUntil = now() + (error.retryAfter || 300) * 1000
      throw error
    }
    if (!payload || !Number.isFinite(payload.time) || (payload.states !== null && !Array.isArray(payload.states))) throw failure(502, 'OpenSky returned an invalid position response.')
    const aircraft = (payload.states || []).filter(s => Array.isArray(s) && typeof s[0] === 'string'
      && number(s[5]) !== null && number(s[6]) !== null && number(s[3]) !== null
      && s[5] >= lomin && s[5] <= lomax && s[6] >= lamin && s[6] <= lamax
      && s[3] >= payload.time - 120 && s[3] <= payload.time + 10 && s[8] === false)
      .map(s => ({ icao24: s[0], callsign: typeof s[1] === 'string' ? s[1].trim() : null,
        registrationCountry: typeof s[2] === 'string' ? s[2] : null,
        longitude: s[5], latitude: s[6], altitudeMeters: number(s[7]),
        speedMetersPerSecond: number(s[9]), heading: number(s[10]),
        positionTime: new Date(s[3] * 1000).toISOString() }))
    return { provider: 'opensky', region, regionLabel: REGIONS[region].label,
      bounds: REGIONS[region].bounds, aircraft,
      sourceTime: new Date(payload.time * 1000).toISOString(), updatedAt: new Date(now()).toISOString(),
      access: clientId ? 'authenticated' : 'anonymous' }
  }
}

module.exports = { createOpenSky, REGIONS }
