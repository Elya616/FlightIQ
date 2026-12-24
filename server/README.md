# FlightIQ API foundation

Requires Node.js 18 or newer. From the repository root, run:

```sh
npm run api
```

The default port is 8787. Available GET endpoints:

- `/api/health`: service health and selected provider.
- `/api/flights?flight=AA100`: development placeholder response.

The default `mock` provider returns no live data. Set `FLIGHT_PROVIDER=flightaware`
and `FLIGHTAWARE_API_KEY` on the backend to enable FlightAware AeroAPI requests.
The frontend Flight tracker tab calls this API. Never commit your key.

Queries accept `date=YYYY-MM-DD`, interpreted as UTC departure date, defaulting
to today UTC. The supported window is 9 days ago through tomorrow. One result
page is requested to bound provider charges; the earliest departure is shown,
with a warning if additional matches or pages exist. This is not yet a full
flight-instance picker. Upstream failures never fall back to mock data.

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

Configuration is supplied through process environment variables. `.env.example`
documents the settings; this server does not automatically load `.env` files.
Set variables in the terminal or in your cloud service configuration.

The cache is in memory with a default 60-second TTL. It is cleared on restart
and is not shared between instances. Database storage, Redis, authentication,
provider integration and production rate limiting remain to be implemented.

Never place provider API keys in browser code or commit them to Git.
