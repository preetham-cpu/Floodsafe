# FloodSafe Hubballi

FloodSafe Hubballi is a flood-response coordination dashboard for Hubballi-Dharwad. It provides public shelter and verified hazard information, name-based safe-route planning, community hazard/SOS intake, and a password-protected responder console.

## Local demo

From this directory, run:

```sh
docker compose up --build
```

Open http://localhost:3000. The API is at http://localhost:8000 and interactive docs are available at http://localhost:8000/docs in demo mode. The local Compose stack defaults to seeded demo data and development-only secrets. Do not expose this configuration publicly.

Use the admin password `demo-admin-password` to sign in at `/admin` and to view/manage responder records in `/dispatch`. Public SOS and volunteer intake stay available without signing in. Change `ADMIN_PASSWORD` in your local `.env` before sharing a network demo.

## Production deployment

This stack uses PostgreSQL, exact-origin CORS, signed HTTP-only admin sessions, secure cookies, a non-root application container, request limits for public submissions, and no demo seed data when `DEMO_MODE=false`. Next.js is pinned to the patched 16 line; `npm audit --omit=dev` should be clean for the checked lockfile.

1. Copy `.env.example` to `.env`. Replace `POSTGRES_PASSWORD`, `ADMIN_PASSWORD` (at least 16 characters), and `SESSION_SECRET` (at least 32 random bytes). Set `DEMO_MODE=false`, `COOKIE_SECURE=true`, and `CORS_ORIGINS` to the exact HTTPS frontend origin. Set `NEXT_PUBLIC_API_URL` to the HTTPS API URL. Use a URL-encoded database password in `DATABASE_URL`; keep it consistent with `POSTGRES_PASSWORD`. Set `NEXT_PUBLIC_TILE_URL` to a tile provider authorized for the deployment and include that provider's required attribution.
2. Provide `EMERGENCY_CONTACTS_JSON` using only numbers verified by the local emergency-management authority. Demo contacts are not loaded in production.
3. Before starting the backend, prepare an operational JSON dataset containing `nodes`, `edges`, and `shelters`. Each node has `id`, `name`, `lat`, `lng`; each edge has `source_id`, `target_id`, `distance_m`, `pedestrian`, and `vehicle`; each shelter has `id`, `name`, `address`, `lat`, `lng`, `capacity`, `occupied`, `accessible`, and `contact`. Coordinates must be within the Hubballi-Dharwad service bounds. Use verified locations, measured road lengths, and bidirectional edges only; the current graph schema does not model one-way streets or turn restrictions.
4. Start the database and import the dataset before the application. The importer applies the versioned Alembic schema migration first:

```sh
docker compose up -d db
docker compose run --rm -v <absolute-dataset-path>:/run/operations.json:ro backend python -m app.import_data /run/operations.json
docker compose up --build -d
```

Use `--replace-graph` on the importer only when intentionally syncing a complete replacement network, and take a database backup first. The importer validates schema, coordinate bounds, identifiers, edge references, duplicate edges, geographic edge lengths, and shelter occupancy. Production startup refuses to run without non-empty road and shelter tables.

5. Put the services behind a TLS reverse proxy or managed ingress. Keep the PostgreSQL port private, expose only the frontend/API through the ingress, configure the frontend build argument `NEXT_PUBLIC_API_URL`, enable ingress-level rate limiting/WAF and backups, and monitor `/health/ready`. Run one backend worker per instance because live WebSocket fan-out is currently process-local.

Never use demo seed data as a live incident feed. Demo coordinates, hazards, and shelter capacities are illustrative, not verified operational information. The routing graph must be sourced and field-validated before use; this application is a coordination aid, not a certified emergency navigation system.

## Offline behavior and map licensing

Offline mode calculates routes from the cached local Hubballi-Dharwad road graph and saved shelter/hazard data. The offline simulator keeps the OpenStreetMap layer visible while connectivity is available and overlays the saved road graph. Device location can be used as a route origin when the browser grants permission and the device can determine its position; GPS hardware may work without internet. Browser geolocation requires HTTPS (localhost is trusted by browsers). For a basemap that remains available with no connectivity, set `NEXT_PUBLIC_OFFLINE_TILE_URL` to a licensed/local OSM-compatible tile server reachable by the device. Public OpenStreetMap raster tiles are not bulk-downloaded or pre-cached; the standard tile service is not an offline tile provider. Place-name lookup offline is limited to the saved Hubballi-Dharwad dataset.

## API access

- Public reads: `GET /api/bootstrap`, `GET /api/shelters`, `GET /api/hazards`, `POST /api/routing/route`
- Public intake (rate limited): `POST /api/hazards`, `POST /api/sos`, `POST /api/volunteers/tasks`
- Admin session: `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout`
- Responder-only: shelter capacity changes, hazard verification, SOS/volunteer record listing and status changes
- Health: `GET /health`, `GET /health/ready`; live updates: `WS /ws/live`

Do not treat unverified community submissions as confirmed conditions. Responders should independently verify road closures, water levels, shelter capacity, and emergency contacts before dispatch.
