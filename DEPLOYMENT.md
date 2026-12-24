# Deployment

## Vercel: frontend and API together

Import this GitHub repository as a Vercel project. The root `vercel.json`
builds the Vite frontend and the `api` directory hosts server-side functions.
Leave `VITE_API_BASE` unset to use same-origin requests. The default provider is
Aviationstack. Without its key, the status page displays a not-connected message.
The OpenSky map uses anonymous requests when no OpenSky credentials are set.

To enable real data, set these server environment variables and redeploy:

```
FLIGHT_PROVIDER=aviationstack
AVIATIONSTACK_API_KEY=<your private free-plan key>
AVIATIONSTACK_MONTHLY_LIMIT=90
FLIGHT_CACHE_TTL_MS=600000
```

Register for the Aviationstack Free plan yourself; this app does not open accounts,
upgrade subscriptions or buy data. Free access currently allows 100 monthly
requests for non-commercial use. Only the real-time `/v1/flights` endpoint is used;
historical/future date parameters and automatic refresh are disabled. One page is
retrieved per lookup; all returned matches can be selected without another request.

OpenSky can be used anonymously subject to availability and IP limits. For optional
authenticated access, create an API client on your OpenSky account and configure
both `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` on the server. Passwords are not
used. OAuth tokens are renewed server-side. Aircraft data is independent of the
status results: callsigns are not automatically matched to commercial flight numbers.

The default flight cache lasts 10 minutes and the map cache 2 minutes. Concurrent
identical requests are combined; failed lookups are cached briefly too. A soft
monthly request budget of 90 attempts applies PER SERVER INSTANCE and counts
upstream attempts, including failures. It resets on process restart and is not
shared between serverless functions/instances. It is NOT an account-wide or durable
billing cap. Check your provider dashboard and quota settings before exposing a
key-backed API publicly. Shared persistent metering requires additional storage.

The map uses Leaflet with OpenStreetMap tiles. Attribution remains visible; browser
caching is respected and no tile prefetch/offline features are implemented. Observe
the tile provider usage policy when publishing or increasing traffic.

## Local development

Requires Node.js 22 (recommended) and npm. Run `npm ci`, then `npm run api`
in one terminal and `npm run dev` in another. Open the URL printed by Vite.
Copy `.env.example` to `.env`, fill in your own Aviationstack key and leave OpenSky
fields blank for anonymous access. Node 22+ loads `.env` for the standalone API;
existing shell variables take precedence. Never commit `.env`. The Vite proxy
expects the API on port 8787. Hosted deployments use their environment settings.

## Verification

```
npm test
npm run build
```

API endpoints:

- `/api/health` and `/api/config`: configuration readiness, no credentials.
- `/api/flights?flight=AA100`: current flight matches, source and cache metadata.
- `/api/flights?origin=JFK&destination=LAX`: current route matches.
- `/api/flights?origin=JFK` or `?destination=YYZ`: current airport departure/arrival matches, one page only. This is not a complete airport schedule.
- `/api/aircraft?region=northeast`: airborne positions from the selected region.

Map regions are `northeast`, `west`, `central`, `north_america`. The map makes no
aircraft request until Load aircraft is clicked. Panning, filtering and selection
are local. Grounded, missing-coordinate and stale position records are discarded.
Snapshot and per-aircraft timestamps remain visible, including an old-data label.

The legacy FlightAware adapter remains opt-in with `FLIGHT_PROVIDER=flightaware`
and its own key. Only this adapter accepts a UTC `date` query. `mock` is an explicit
development option and is never an automatic fallback after a live API failure.

## Remaining product work

The workspace includes a travel overview, flight/route/airport search, an aircraft
map, browser-local saved and manual trips, and separate dated historical analysis.
Saved trips can be refreshed only when the returned record matches their original
departure date and airports; a daily repeated flight number does not replace them.
Accounts, cloud database, shared Redis, complete airport boards, push notifications
and itinerary synchronization are not implemented yet. The map shows observed position
snapshots, not predicted movements or a historical flight-track playback.
Trips and recent searches use localStorage, with no identity documents or tickets.
They do not sync across devices and can be lost when browser data is cleared.

Aviationstack airport timestamps are interpreted as local wall times, including
the provider's misleading `+00:00` suffix, using its published timezone semantics.
The adapter marks these records with `timeBasis=airport-local`; generic UTC times
from other adapters are still converted normally. OpenSky position timestamps and
API retrieval timestamps are actual UTC instants.
