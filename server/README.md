# FlightIQ API foundation

Requires Node.js 18 or newer. From the repository root, run:

```sh
npm run api
```

The default port is 8787. Available GET endpoints:

- `/api/health`: service health and selected provider.
- `/api/flights?flight=AA100`: development placeholder response.

This version only supports the `mock` provider. It does not retrieve live flight
data. Flight times, airports and gates are null; the returned status is a
placeholder, not an actual flight status. The frontend is not yet connected.

Configuration is supplied through process environment variables. `.env.example`
documents the settings; this server does not automatically load `.env` files.
Set variables in the terminal or in your cloud service configuration.

The cache is in memory with a default 60-second TTL. It is cleared on restart
and is not shared between instances. Database storage, Redis, authentication,
provider integration and production rate limiting remain to be implemented.

Never place provider API keys in browser code or commit them to Git.
