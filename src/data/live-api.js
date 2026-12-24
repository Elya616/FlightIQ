export const API_BASE = (import.meta.env?.VITE_API_BASE || '').replace(/\/$/, '')

export async function getLiveData(endpoint, signal) {
  let response
  try { response = await fetch(`${API_BASE}${endpoint}`, { signal }) }
  catch (error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError') throw error
    throw new Error('Unable to reach the flight service. Please try again.')
  }
  let data
  try { data = await response.json() }
  catch { throw new Error('The flight service returned an unreadable response.') }
  if (!response.ok) throw Object.assign(new Error(data.error || 'The flight service is unavailable.'), { code: data.code, status: response.status })
  return data
}

// Preserve local times without an offset instead of treating them as device time.
export function flightTime(value, timezone) {
  if (!value) return 'Unavailable'
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return `${value.replace('T', ' ')}${timezone ? ` (${timezone})` : ' (local time, timezone unavailable)'}`
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Unavailable'
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone || 'UTC' }).format(date) + ` (${timezone || 'UTC'})`
  } catch { return date.toLocaleString('en-US') + ' (device timezone)' }
}
