# Deployment

## Vercel: frontend and API together

Import this GitHub repository as a Vercel project. The root `vercel.json`
builds the Vite frontend and the `api` directory hosts server-side functions.
Leave `VITE_API_BASE` unset to use same-origin requests. Default deployments
show demo mode and make no paid provider requests.

To enable real data, set these server environment variables and redeploy:

```
FLIGHT_PROVIDER=flightaware
FLIGHTAWARE_API_KEY=<your private AeroAPI key>
```

No account subscription or paid data purchases are performed by this repository.
FlightAware access requires your own account. Test access and monitor usage before
opening live lookups to a broad audience. The memory cache is per function instance,
not a shared Redis cache or global billing quota.

## Local development

Requires Node.js 22 (recommended) and npm. Run `npm ci`, then `npm run api`
in one terminal and `npm run dev` in another. Open the URL printed by Vite.
Environment variables must be supplied by the shell; `.env` is not loaded by
the standalone API. The Vite proxy expects the API on port 8787.

## Verification

```
node --test server/flightaware.test.cjs
npm run build
```

The API provides `/api/health` and `/api/flights?flight=AA100&date=YYYY-MM-DD`.
Date is a UTC departure date. Choose from 9 days ago through tomorrow.

## Remaining product work

This release provides historical route scoring and a flight lookup interface.
Accounts, cloud database, shared Redis, airport boards, live aircraft maps,
push notifications and itinerary synchronization are not implemented yet.
Favorites and other browser-only storage, if added, do not replace cloud sync.
