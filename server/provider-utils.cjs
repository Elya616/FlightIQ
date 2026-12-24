function failure(status, message, code = 'provider_error', retryAfter = null) {
  return Object.assign(new Error(message), { status, code, retryAfter })
}

async function fetchJson(url, options = {}, fetchImpl = fetch) {
  let response
  try {
    response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(10000) })
  } catch { throw failure(502, 'The data provider is temporarily unreachable. Try again later.') }
  if (response.status === 429) {
    const raw = response.headers?.get('X-Rate-Limit-Retry-After-Seconds') || response.headers?.get('retry-after')
    const seconds = Number(raw)
    throw failure(429, 'The data provider request limit was reached. Try again later.', 'provider_rate_limit', Number.isFinite(seconds) && seconds > 0 ? Math.min(86400, Math.ceil(seconds)) : 300)
  }
  if (!response.ok) {
    if ([401, 403].includes(response.status)) throw failure(503, 'The data provider rejected the server credentials or plan permissions.', 'provider_auth')
    throw failure(502, 'The data provider could not complete the request.')
  }
  try { return await response.json() }
  catch { throw failure(502, 'The data provider returned an invalid response.') }
}

class RequestCache {
  constructor({ ttl = 600000, limit = 500, now = Date.now } = {}) {
    this.ttl = ttl
    this.limit = limit
    this.now = now
    this.entries = new Map()
    this.pending = new Map()
  }
  async get(key, load) {
    const entry = this.entries.get(key)
    if (entry && entry.expires > this.now()) {
      if (entry.error) throw entry.error
      return { ...entry.value, cached: true, cacheExpiresAt: new Date(entry.expires).toISOString() }
    }
    if (this.pending.has(key)) return this.pending.get(key)
    if (this.pending.size >= 20) throw failure(429, 'Too many requests. Try again shortly.', 'busy', 30)
    const promise = Promise.resolve().then(load).then(value => {
      const expires = this.now() + this.ttl
      this.store(key, { value, expires })
      return { ...value, cached: false, cacheExpiresAt: new Date(expires).toISOString() }
    }).catch(error => {
      // Cache misses and failures too: repeated clicks must not drain free credits.
      const ttl = error.status === 404 ? this.ttl : Math.max(60000, (error.retryAfter || 0) * 1000)
      this.store(key, { error, expires: this.now() + ttl })
      throw error
    }).finally(() => this.pending.delete(key))
    this.pending.set(key, promise)
    return promise
  }
  store(key, entry) {
    if (this.entries.size >= this.limit) this.entries.delete(this.entries.keys().next().value)
    this.entries.set(key, entry)
  }
}

module.exports = { failure, fetchJson, RequestCache }
