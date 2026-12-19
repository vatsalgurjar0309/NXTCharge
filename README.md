# NXTCharge · ChargeGhar

Shared residential & community EV-charging platform (**Turn Homes into Charging Hubs**, Team EvolveX): hosts list existing chargers or submit new residential setup enquiries, drivers discover and book chargers, and admins moderate listings, enquiries, Shield AI inspections, and disputes.

## Stack

- **Frontend**: React + TypeScript + Vite (plain CSS with fixed design tokens, `react-router-dom`, `zod`)
- **Backend**: Node.js + Express + TypeScript (`zod`, `scrypt` password hashing, HTTP-only `nxt_session` cookies, CSRF protection, rate limiting)
- **Database & Storage**: Supabase (PostgreSQL + Supabase Storage), with an automatic `node:sqlite` local fallback when `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are unset for local dev and automated tests
- **Maps**: MapLibre GL (`react-map-gl/maplibre`) + OpenFreeMap OpenStreetMap-based tiles
- **AI**: Groq API website help assistant and Gemini Shield AI photo inspection (server-side only)

## Project Structure

- `frontend/` — React + TypeScript + Vite web application (`src/`, `public/`, `index.html`, `vite.config.ts`)
- `backend/` — Node.js + Express + Supabase REST API (`src/`, `supabase/`, `scripts/`, `tests/`)
- `tests/` — Playwright end-to-end specs
- `docs/` — Architecture and API contract (`docs/API_CONTRACT.md`)

## Getting Started

1. Install Node.js 24+, copy `.env.example` to `.env`, and run `npm install` at the repository root.
2. To connect live Supabase, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env` and apply `backend/supabase/migrations/0001_init.sql` (and optionally `backend/supabase/seed.sql`) in your Supabase SQL Editor. Leave them empty to run immediately with the built-in local `node:sqlite` store.
3. Run `npm run dev` to start Express (`:3001`) and Vite (`:5173`), then open `http://localhost:5173`.

### Useful Commands

- `npm run dev` — Start both `backend` (`:3001`) and `frontend` (`:5173`) concurrently
- `npm run build` — Typecheck `backend` and typecheck + bundle `frontend` (`frontend/dist`)
- `npm test` — Run backend API and domain tests (Vitest)
- `npm start` — Run the production Express server (serves API + built `frontend/dist`)
- `npm run admin:create` — Generate SQL or provision an admin user
- `npm run test:browser` — Run Playwright end-to-end browser tests

## Portal Map

| Area | Routes | Access |
| --- | --- | --- |
| Public | `/`, `/explore`, `/safety`, `/support`, `/login`, `/register/driver`, `/register/host`, `/complete-profile` | Everyone / incomplete profile |
| Driver portal | `/driver/discover`, `/driver/chargers/:id`, `/driver/bookings`, `/driver/garage`, `/driver/access`, `/driver/disputes`, `/driver/impact`, `/driver/notifications`, `/driver/profile` | `driver` role only |
| Host portal | `/host`, `/host/listings`, `/host/requests`, `/host/earnings`, `/host/access`, `/host/disputes`, `/host/profile` | `host` role only |
| Admin portal | `/admin`, `/admin/listings`, `/admin/verifications`, `/admin/disputes`, `/admin/users`, `/admin/audit`, `/admin/profile` | `admin` role only |
