# FlightIQ API

Requires Node.js 22 or newer. From the repository root, run:

```sh
npm run api
```

The default port is 8787. Available GET endpoints:

- `/api/health`: service health and selected provider.
- `/api/config`: provider readiness and supported map regions.
- `/api/flights?flight=AA100`: current Aviationstack flight matches.
- `/api/aircraft?region=northeast`: OpenSky airborne positions.

The default provider is `aviationstack`. Set `AVIATIONSTACK_API_KEY` on the backend
to retrieve current flight status. The free integration sends no historical-date
parameter. Responses contain `flights`, `provider`, `updatedAt`, `cached` and
`cacheExpiresAt`. Missing keys and upstream errors are explicit; there is no
automatic mock fallback. Never commit your key.

One page is retrieved per lookup, with all matches returned for selection. The
frontend uses manual refresh. Free mode rejects date queries without calling
Aviationstack. The legacy `flightaware` provider is opt-in and retains its date
query support. Explicit `mock` mode returns placeholders only.

OpenSky supports fixed North American regions and anonymous access. Optional
`OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` enable OAuth2. Tokens stay on the
server, are reused until expiry and are refreshed once after authentication
rejection. Callsigns are not assumed to identify commercial flight numbers.

For a container host, build the root Dockerfile and configure the host's port
and health check `/api/health`. The container serves the API only. Deploy the
Vite frontend separately with build command `npm run build`, output `dist`,
and set `VITE_API_BASE` to the API HTTPS origin before building. Set the backend
`CORS_ORIGIN` to the frontend HTTPS origin. No cloud resources are created by
these files. Live account access and deployment must be validated separately.

For local development, run `npm run api` and `npm run dev` in separate terminals.
Vite proxies `/api` to port 8787. If you change the API port, update the proxy.
For separate cloud deployments, set `VITE_API_BASE` when building the frontend
and `CORS_ORIGIN` to the frontend origin on the backend. Vite environment
variables are public: put only the backend URL there, never provider keys.

Configuration is supplied through process environment variables or a local `.env`
file on Node 22+. Copy `.env.example` and fill in credentials locally. Hosted
platforms supply environment variables directly.

The in-memory cache defaults to 10 minutes for flight queries and 2 minutes for
map regions; it combines concurrent identical requests and caches errors. The
Aviationstack adapter defaults to 90 attempts per calendar month PER INSTANCE.
Restarting the process resets this counter. Multiple serverless instances have
independent counters and caches: this is not a durable account-wide cost cap.
Database storage, shared Redis and shared persistent quotas remain future work.

See [deployment and free-plan limits](../DEPLOYMENT.md) for setup and limitations.

Never place provider API keys in browser code or commit them to Git.
