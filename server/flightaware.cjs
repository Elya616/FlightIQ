function failure(status, message) {
  return Object.assign(new Error(message), { status })
}

async function lookup(identifier, date, { apiKey = process.env.FLIGHTAWARE_API_KEY, fetchImpl = fetch } = {}) {
  if (!apiKey) throw failure(503, 'Live flight data is not configured.')
  const url = new URL(`https://aeroapi.flightaware.com/aeroapi/flights/${encodeURIComponent(identifier)}`)
  url.searchParams.set('ident_type', 'designator')
  url.searchParams.set('start', `${date}T00:00:00Z`)
  url.searchParams.set('end', new Date(Date.parse(date) + 86400000).toISOString())
  url.searchParams.set('max_pages', '1')
  let response
  try {
    response = await fetchImpl(url, { headers: { 'x-apikey': apiKey }, signal: AbortSignal.timeout(10000) })
  } catch { throw failure(502, 'Flight data service is temporarily unavailable.') }
  if (!response.ok) throw failure(response.status === 429 ? 503 : 502, 'Flight data service could not complete the request.')
  let data
  try { data = await response.json() } catch { throw failure(502, 'Invalid flight data response.') }
  if (!Array.isArray(data.flights)) throw failure(502, 'Invalid flight data response.')
  const flights = data.flights.filter(f => (f.scheduled_out || f.scheduled_off || '').startsWith(date))
    .sort((a, b) => (a.scheduled_out || a.scheduled_off).localeCompare(b.scheduled_out || b.scheduled_off))
  if (!flights.length) throw failure(404, 'No flights found for this UTC departure date.')
  const f = flights[0]
  return {
    provider: 'flightaware', identifier: f.ident_iata || f.ident || identifier,
    flightId: f.fa_flight_id, status: f.status || null,
    date, matches: flights.length, moreAvailable: Boolean(data.links?.next),
    updatedAt: new Date().toISOString(),
    scheduled: { departure: f.scheduled_out || f.scheduled_off || null, arrival: f.scheduled_in || f.scheduled_on || null },
    estimated: { departure: f.estimated_out || f.estimated_off || null, arrival: f.estimated_in || f.estimated_on || null },
    actual: { departure: f.actual_out || f.actual_off || null, arrival: f.actual_in || f.actual_on || null },
    airports: { origin: f.origin?.code_iata || f.origin?.code || null, destination: f.destination?.code_iata || f.destination?.code || null },
    gate: { departure: f.gate_origin || null, arrival: f.gate_destination || null }
  }
}

module.exports = { lookup }
