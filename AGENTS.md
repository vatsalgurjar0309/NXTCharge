# NXTCharge · ChargeGhar project rules

Product: shared EV-charging marketplace ("Turn Homes into Charging Hubs" —
hosts list existing chargers or submit new residential setup enquiries, drivers
discover and book them, admins moderate). Team EvolveX.

## Stack (fixed)
- Frontend: React + TypeScript + Vite, plain CSS only (no Tailwind, no UI kits).
- Routing: react-router-dom.
- Validation: Zod.
- Maps: MapLibre GL via react-map-gl/maplibre, OpenStreetMap-based tiles
  (OpenFreeMap). Keep the visible attribution on every map. No Leaflet, no
  Google Maps, no Mapbox.
- Backend: Node.js + Express + TypeScript.
- Database & Storage: Supabase (PostgreSQL + Supabase Storage), with automatic
  Node built-in SQLite (`node:sqlite`) local fallback when `SUPABASE_URL` is
  not configured for offline dev/testing.
- AI: Shield AI photo inspection (Gemini, server-side). Website chatbot uses
  the Groq API (server-side). API keys must NEVER be in frontend code or any
  `VITE_` variable.
- Frontend talks only to `src/api/*`. UI components never call `fetch` directly.

## Pages are separated by role
- Public: `/`, `/explore`, `/safety`, `/support`, `/login`, `/register/driver`, `/register/host`, `/complete-profile`
- Driver portal: `/driver/*`
- Host portal: `/host/*`
- Admin portal: `/admin/*`
Each portal has its own layout, sidebar and route guard. A user can only open the
portal that matches their role. Never show another role's navigation.

## Theme
Tokens on `:root`: `--bg:#F4F3EF; --surface:#FBFAF6; --soft:#EBE9E2; --ink:#131311;
--muted:#787875; --orange:#FF5A36; --lime:#D4FF52; --violet:#8E6CFF;
--cobalt:#2456F0; --sidebar:#0E0E0C; --line:rgba(0,0,0,.06); --radius-card:22px;
--radius-inner:12px; --radius-pill:999px; --gap:10px`.
Dark sidebar, off-white content, lime for highlights, orange for primary CTAs,
black pill buttons. Inter 500/600/700 for text, JetBrains Mono uppercase 10-11px
for micro-labels. No gradients or shadows. Mobile first. Visible 2px focus rings.
Respect `prefers-reduced-motion`.

## Safety wording
- Payments and identity checks are DEMO. Label them "Demo" in the UI.
- AI output is an alert or evidence summary, never a decision about fault.
  An admin makes the final call.
- Never show a private address before a booking is approved.
- ChargeGhar / NXTCharge is a software and coordination platform, NOT an
  electrical installation contractor. Software approval is not electrical
  safety certification.

## Workflow
Run `npm run build` after every change and fix errors before finishing.
Keep each file under ~300 lines. No dead code, no commented-out code.
