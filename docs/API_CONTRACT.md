# NXTCharge — Hono on Cloudflare Workers API Contract

Single source of truth for implementing the **Hono on Cloudflare Workers** backend (backed by **Cloudflare D1** and **Cloudflare R2**) to replace the frontend mock layer (`frontend/src/api/mock/`) when `VITE_MOCK_*` flags in `frontend/src/api/config.ts` are set to `false`.

## Global Conventions

- **Base path**: `/api` (client reads `VITE_API_BASE_URL`, default `"/api"`).
- **Session cookie**: `nxt_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`).
- **CSRF protection**: Mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`, excluding OAuth redirects/callbacks) must validate `Origin` against `APP_ORIGIN` and require header `X-NXTCharge: 1`.
- **Roles**: `driver`, `host`, `admin` (plus unauthenticated `guest` on public routes).
- **Money**: All monetary values (`price`, `rate`, `amount_paise`, `cost_paise`, `platform_fee_paise`, `host_payout_paise`, `demoGmvPaise`, `maxPricePaise`) are **integers in INR paise** (e.g., `1200` = ₹12.00). Never store or return floating-point currency.
- **Timestamps**: All request parameters, database timestamps, and JSON responses use **ISO 8601 UTC** (`YYYY-MM-DDTHH:mm:ss.sssZ`). `Asia/Kolkata` (IST) is strictly for UI display formatting.
- **Privacy rule**: Public endpoints (`/api/spaces`, `/api/spaces/:id`) must omit `address` and `instructions` and round `lat`/`lng` to 2 decimal places. Private `address` and `instructions` are returned only to the owning `host`, an `admin`, or the booking `driver` when booking `status` is `approved`, `checked_in`, or `charging`.
- **Error envelope**: `{ "error": string }`
  - `400` Validation / domain rule error
  - `401` Unauthenticated
  - `403` Forbidden (wrong role or non-owner)
  - `404` Resource not found
  - `409` Conflict (duplicate identifier, overlapping booking slot, invalid state transition)
  - `429` Too many requests (auth, assistant, support, uploads rate limiting)

---

## 1. Auth & Profile (`VITE_MOCK_AUTH`)

### `GET /api/me`
- **Role**: Public (returns `null` when signed out)
- **Request schema**: None
- **Response**: `200 { user: User | null }`
- **Errors**: `429`

### `PATCH /api/me`
- **Role**: Authenticated (`driver`, `host`, `admin`)
- **Zod request schema**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().regex(/^\+91[6-9]\d{9}$/).optional(),
    avatar_url: z.string().min(1).nullable().optional(),
    role: z.enum(["driver", "host"]).optional(), // rejected with 403 if caller is admin
  })
  ```
- **Response**: `200 { user: User }`
- **Errors**: `400` (invalid name/+91 phone), `401`, `403` (admin role switch), `409` (duplicate phone), `429`

### `DELETE /api/me`
- **Role**: Authenticated
- **Zod request schema**:
  ```ts
  z.object({
    password: z.string().min(1).optional(), // required for auth_provider === "local"
  })
  ```
- **Response**: `200 { ok: true }` (deletes user and clears `nxt_session` cookie)
- **Errors**: `400`, `401` (wrong password / unauthenticated), `409` (active charging session), `429`

### `GET /api/auth/providers`
- **Role**: Public
- **Request schema**: None
- **Response**: `200 { google: boolean, googleClientId: string | null }`
- **Errors**: `429`

### `POST /api/auth/google` (redirect)
- **Role**: Public
- **Zod request schema** (query or body): `z.object({ role: z.enum(["driver", "host"]).default("driver") })`
- **Response**: `302` redirect to Google OAuth 2.0 consent URL with PKCE + signed `state` cookie (browser navigation links may initiate `GET` or `POST`)
- **Errors**: `400` (invalid role), `429`

### `GET /api/auth/google/callback`
- **Role**: Public
- **Zod request schema** (query): `z.object({ code: z.string().optional(), state: z.string().optional(), error: z.string().optional() })`
- **Response**: `302` sets `nxt_session` cookie and redirects to `/complete-profile` if `user.phone` is missing, else `/driver/discover` or `/host` (on error, redirects to `/login?auth_error=<code>`)
- **Errors**: Redirects with `?auth_error=access_denied|oauth_failed|invalid_state|account_suspended|email_unverified`

### `POST /api/auth/google/token`
- **Role**: Public
- **Zod request schema**: `z.object({ credential: z.string().min(1), role: z.enum(["driver", "host"]).optional() })`
- **Response**: `200 { user: User }` (sets `nxt_session` cookie)
- **Errors**: `400`, `401` (invalid ID token), `403` (account suspended), `429`

### `POST /api/auth/register`
- **Role**: Public (`driver` or `host` only; `admin` rejected)
- **Zod request schema**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(80),
    role: z.enum(["driver", "host"]),
    email: z.string().trim().email().optional(),
    username: z.string().trim().regex(/^[a-zA-Z0-9_.-]{3,30}$/).optional(),
    phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/).optional(),
    password: z.string().min(10).max(128),
  }).refine(d => Boolean(d.email || d.username || d.phone))
  ```
- **Response**: `201 { user: User }` (sets `nxt_session`)
- **Errors**: `400`, `409` (email/username/phone exists), `429`

### `POST /api/auth/login`
- **Role**: Public
- **Zod request schema**:
  ```ts
  z.object({
    identifier: z.string().trim().min(1).optional(),
    email: z.string().trim().optional(),
    username: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(10).max(128),
  })
  ```
- **Response**: `200 { user: User }` (sets `nxt_session`)
- **Errors**: `400`, `401` (invalid credentials), `403` (suspended), `429`

### `POST /api/auth/change-password`
- **Role**: Authenticated (`local` auth provider only)
- **Zod request schema**: `z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).max(128) })`
- **Response**: `200 { ok: true }`
- **Errors**: `400` (`google` account or invalid password), `401` (incorrect current password), `429`

### `POST /api/auth/logout`
- **Role**: Authenticated
- **Request schema**: None
- **Response**: `200 { ok: true }` (clears `nxt_session`)
- **Errors**: `401`, `429`

---

## 2. Spaces & Nested Chargers (`VITE_MOCK_SPACES`, `VITE_MOCK_CHARGERS`)

Canonical space model with nested `chargers: Charger[]`. Legacy `/api/chargers`, `/api/host/chargers`, and `/api/admin/chargers` routes are removed.

### `GET /api/spaces`
- **Role**: Public
- **Zod request schema** (query):
  ```ts
  z.object({
    city: z.string().optional(),
    type: z.enum(["home","mall","cafe_restaurant","hotel","office","parking_lot","society"]).optional(),
    connector: z.enum(["Type 2","CCS2","Bharat AC","CHAdeMO","3-pin"]).optional(),
    solarOnly: z.coerce.boolean().optional(),
    maxPricePaise: z.coerce.number().int().positive().optional(),
    query: z.string().optional(),
    instantBookOnly: z.coerce.boolean().optional(),
  })
  ```
- **Response**: `200 SpaceDetail[]` (approved, enabled spaces + nested approved chargers; private `address`/`instructions` omitted, `lat`/`lng` rounded to 2 decimals)
- **Errors**: `400`, `429`

### `GET /api/spaces/:id`
- **Role**: Public
- **Request schema**: Path param `id: string`
- **Response**: `200 SpaceDetail` (`Space & { chargers: Charger[] }`, sanitized)
- **Errors**: `404`, `429`

### `GET /api/spaces/:id/slots`
- **Role**: Public
- **Zod request schema**: Query `z.object({ chargerId: z.string().optional() })`
- **Response**: `200 Array<{ start_at: string; end_at: string }>` (ISO UTC slots for future `approved`/`checked_in`/`charging` bookings)
- **Errors**: `404`, `429`

### `GET /api/host/spaces`
- **Role**: `host`, `admin`
- **Request schema**: None
- **Response**: `200 SpaceDetail[]` (caller's owned spaces + nested chargers, full private fields)
- **Errors**: `401`, `403`, `429`

### `POST /api/host/spaces`
- **Role**: `host`, `admin`
- **Zod request schema**:
  ```ts
  z.object({
    name: z.string().trim().min(3).max(100),
    type: z.enum(["home","mall","cafe_restaurant","hotel","office","parking_lot","society"]),
    city: z.string().trim().min(2).max(60),
    area: z.string().trim().min(2).max(100),
    address: z.string().trim().min(8).max(300),
    lat: z.number().min(5).max(38.5),
    lng: z.number().min(66).max(99),
    amenities: z.array(z.string()).default([]),
    photos: z.array(z.string().min(1)).max(5).optional(),
    instructions: z.string().trim().max(500).optional(),
    availability: AvailabilitySchema,
  })
  ```
- **Response**: `201 SpaceDetail` (`status: "pending"`)
- **Errors**: `400`, `401`, `403`, `429`

### `PATCH /api/host/spaces/:id`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `CreateSpaceSchema.partial().extend({ enabled: z.boolean().optional() })`
- **Response**: `200 SpaceDetail`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `PUT /api/host/spaces/:id/availability`
- **Role**: `host` (owner), `admin`
- **Zod request schema**:
  ```ts
  z.object({
    timezone: z.string().min(1),
    instantBook: z.boolean().optional(),
    blackoutDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    weekly: z.record(
      z.enum(["mon","tue","wed","thu","fri","sat","sun"]),
      z.object({ enabled: z.boolean(), open: z.string().regex(/^\d{2}:\d{2}$/), close: z.string().regex(/^\d{2}:\d{2}$/) })
    ),
  })
  ```
- **Response**: `200 SpaceDetail`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `POST /api/host/spaces/:id/chargers`
- **Role**: `host` (owner), `admin`
- **Zod request schema**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(120),
    connector: z.enum(["Type 2","CCS2","Bharat AC","CHAdeMO","3-pin"]),
    kw: z.number().min(0.5).max(350),
    price: z.number().int().min(100).max(10000), // paise per kWh
    solar: z.boolean(),
    open_hour: z.number().int().min(0).max(22),
    close_hour: z.number().int().min(1).max(23),
    instructions: z.string().trim().max(500).optional(),
  })
  ```
- **Response**: `201 { id: string }`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `PATCH /api/host/spaces/:spaceId/chargers/:chargerId`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ enabled: z.boolean() })`
- **Response**: `200 { ok: true }`
- **Errors**: `400`, `401`, `403`, `404`, `429`

---

## 3. Vehicles (`VITE_MOCK_VEHICLES`)

### `GET /api/vehicles`
- **Role**: Authenticated
- **Request schema**: None
- **Response**: `200 Vehicle[]`
- **Errors**: `401`, `429`

### `POST /api/vehicles`
- **Role**: Authenticated
- **Zod request schema**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(80),
    connector: z.enum(["Type 2","CCS2","Bharat AC","CHAdeMO","3-pin"]),
    max_kw: z.number().min(0.5).max(350),
    registration_number: z.string().trim().max(24).optional(),
  })
  ```
- **Response**: `201 Vehicle`
- **Errors**: `400`, `401`, `429`

### `PATCH /api/vehicles/:id`
- **Role**: Authenticated (owner)
- **Zod request schema**: Partial of `POST /api/vehicles`
- **Response**: `200 Vehicle`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `DELETE /api/vehicles/:id`
- **Role**: Authenticated (owner)
- **Request schema**: Path param `id`
- **Response**: `200 { ok: true }`
- **Errors**: `401`, `403`, `404`, `429`

---

## 4. Bookings & Host Session Lifecycle (`VITE_MOCK_BOOKINGS`, `VITE_MOCK_HOST_APPROVAL`)

Canonical paths `/api/bookings` and `/api/host/bookings`. Legacy `/bookings/requests` and `/host/booking-requests` routes are removed.
`BookingStatus`: `"requested" | "approved" | "declined" | "checked_in" | "charging" | "completed" | "cancelled"`

### `GET /api/bookings`
- **Role**: Authenticated (`driver`)
- **Request schema**: None
- **Response**: `200 Booking[]` (ISO UTC times, rates/costs in paise; `address`/`instructions` present only when `status` is `approved`, `checked_in`, or `charging`)
- **Errors**: `401`, `429`

### `POST /api/bookings`
- **Role**: Authenticated (`driver`)
- **Zod request schema**:
  ```ts
  z.object({
    charger_id: z.string().min(1),
    vehicle_id: z.string().min(1),
    vehicle_name: z.string().optional(),
    start_at: z.string().datetime(), // ISO 8601 UTC
    end_at: z.string().datetime(),   // ISO 8601 UTC (duration 30m..8h)
    note: z.string().trim().max(400).optional(),
  })
  ```
- **Response**: `201 Booking` (includes `id`, `access_code`, `status`: `"requested"` or `"approved"` when `instantBook` is enabled)
- **Errors**: `400` (connector mismatch or invalid duration), `401`, `403` (host self-booking), `404`, `409` (overlapping booking slot), `429`

### `POST /api/bookings/:id/cancel`
- **Role**: Booking driver, charger host, or `admin`
- **Request schema**: Path param `id`
- **Response**: `200 { ok: true }` (valid only from `requested` or `approved`)
- **Errors**: `401`, `403`, `404`, `409` (already cancelled/active/completed), `429`

### `GET /api/host/bookings`
- **Role**: `host`, `admin`
- **Zod request schema** (query): `z.object({ status: BookingStatusEnum.optional() })`
- **Response**: `200 Booking[]` (for caller's owned chargers)
- **Errors**: `400`, `401`, `403`, `429`

### `POST /api/host/bookings/:id/approve`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ note: z.string().trim().max(400).optional() })`
- **Response**: `200 Booking` (`requested` -> `approved`)
- **Errors**: `400`, `401`, `403`, `404`, `409`, `429`

### `POST /api/host/bookings/:id/decline`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ reason: z.string().trim().min(4).max(240) })`
- **Response**: `200 Booking` (`requested` -> `declined`)
- **Errors**: `400`, `401`, `403`, `404`, `409`, `429`

### `POST /api/host/bookings/:id/check-in`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ access_code: z.string().trim().regex(/^\d{6}$/) })`
- **Response**: `200 Booking` (`approved` -> `checked_in`)
- **Errors**: `400` (wrong code), `401`, `403`, `404`, `409`, `429`

### `POST /api/host/bookings/:id/start`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ code: z.string().trim().optional(), reading: z.number().min(0).max(1_000_000) })`
- **Response**: `200 { ok: true }` (requires `checked_in` + existing Shield AI `beforeImageUrl` -> `charging`)
- **Errors**: `400` (missing before photo or wrong code), `401`, `403`, `404`, `409`, `429`

### `POST /api/host/bookings/:id/finish`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ reading: z.number().min(0).max(1_000_000) })`
- **Response**: `200 { ok: true }` (computes `energy_kwh` and `cost_paise` integer -> `completed`)
- **Errors**: `400` (`reading < opening`), `401`, `403`, `404`, `409`, `429`

### `PATCH /api/host/bookings/:id/status`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ status: BookingStatusEnum, reading: z.number().optional(), reason: z.string().optional(), access_code: z.string().optional() })`
- **Response**: `200 Booking`
- **Errors**: `400`, `401`, `403`, `404`, `409`, `429`

---

## 5. Demo Payments (`VITE_MOCK_PAYMENTS`)

All amounts are integer paise (`INR`), `"demo": true` while simulated.

### `GET /api/payments`
- **Role**: Authenticated (`driver`, `host`, `admin`)
- **Response**: `200 Payment[]`
- **Errors**: `401`, `429`

### `GET /api/payments/booking/:bookingId`
- **Role**: Booking driver, host, or `admin`
- **Response**: `200 Payment | null`
- **Errors**: `401`, `403`, `404`, `429`

### `POST /api/payments/demo/intent`
- **Role**: Authenticated (`driver`)
- **Zod request schema**:
  ```ts
  z.object({
    booking_id: z.string().min(1),
    amount_paise: z.number().int().positive(),
    method: z.enum(["upi","card","netbanking","wallet"]),
    upi_id: z.string().trim().optional(),
  }).refine(d => d.method !== "upi" || Boolean(d.upi_id?.includes("@")))
  ```
- **Response**: `201 Payment` (`platform_fee_paise` = 10% rounded integer, `host_payout_paise` = remainder, `demo: true`)
- **Errors**: `400`, `401`, `403`, `404`, `409`, `429`

### `POST /api/payments/demo/:id/confirm`
- **Role**: Payment owner
- **Zod request schema**: `z.object({ upi_id: z.string().optional(), simulate_failure: z.boolean().optional() })`
- **Response**: `200 Payment` (`status: "captured" | "failed"`)
- **Errors**: `400`, `401`, `403`, `404`, `409`, `429`

### `POST /api/payments/demo/:id/refund`
- **Role**: Payment owner, host, or `admin`
- **Zod request schema**: `z.object({ reason: z.string().trim().max(240).optional() })`
- **Response**: `200 Payment` (`status: "refunded"`)
- **Errors**: `400`, `401`, `403`, `404`, `409`, `429`

---

## 6. Reviews (`VITE_MOCK_REVIEWS`)

### `GET /api/spaces/:spaceId/reviews`
- **Role**: Public
- **Zod request schema** (query): `z.object({ chargerId: z.string().optional() })`
- **Response**: `200 Review[]`
- **Errors**: `404`, `429`

### `POST /api/reviews`
- **Role**: Completed-booking `driver`
- **Zod request schema**:
  ```ts
  z.object({
    booking_id: z.string().min(1),
    charger_id: z.string().min(1),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(5).max(400),
    tags: z.array(z.string()).optional(),
  })
  ```
- **Response**: `201 Review`
- **Errors**: `400`, `401`, `403`, `404`, `409` (duplicate review for booking), `429`

### `POST /api/reviews/:id/reply`
- **Role**: `host` (owner), `admin`
- **Zod request schema**: `z.object({ reply: z.string().trim().min(2).max(400) })`
- **Response**: `200 Review`
- **Errors**: `400`, `401`, `403`, `404`, `429`

---

## 7. Shield AI Before/After Inspections (`VITE_MOCK_INSPECTIONS`)

AI output is decision-support evidence only; an administrator makes the final call. Gemini keys remain strictly Worker secrets.

### `GET /api/inspections`
- **Role**: Authenticated (filtered to caller's bookings/chargers unless `admin`)
- **Zod request schema** (query): `z.object({ bookingId: z.string().optional(), aiStatus: z.enum(["clear","flagged","uncertain"]).optional(), adminDecision: z.enum(["pending","approved","rejected","escalated"]).optional() })`
- **Response**: `200 Inspection[]`
- **Errors**: `400`, `401`, `429`

### `GET /api/inspections/:id`
- **Role**: Driver, host (owner), or `admin`
- **Response**: `200 Inspection`
- **Errors**: `401`, `403`, `404`, `429`

### `POST /api/inspections`
- **Role**: Booking `driver` or `host`
- **Zod request schema**:
  ```ts
  z.object({
    booking_id: z.string().min(1),
    charger_id: z.string().min(1),
    beforeImageUrl: z.string().min(1).optional(),
    afterImageUrl: z.string().min(1).nullable().optional(),
    fileName: z.string().optional(),
  })
  ```
- **Response**: `201 Inspection`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `POST /api/admin/inspections/:id/decision`
- **Role**: `admin`
- **Zod request schema**: `z.object({ decision: z.enum(["approved","rejected","escalated"]), note: z.string().trim().min(5).max(400) })`
- **Response**: `200 Inspection`
- **Errors**: `400`, `401`, `403`, `404`, `429`

---

## 8. Disputes (`VITE_MOCK_DISPUTES`)

### `GET /api/disputes`
- **Role**: `driver`, `host`
- **Response**: `200 Dispute[]`
- **Errors**: `401`, `429`

### `POST /api/disputes`
- **Role**: `driver`, `host`
- **Zod request schema**: `z.object({ booking_id: z.string().min(1), reason: z.string().trim().min(3).max(120), description: z.string().trim().min(8).max(600), inspection_id: z.string().nullable().optional(), evidence_url: z.string().nullable().optional() })`
- **Response**: `201 Dispute`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `GET /api/admin/disputes`
- **Role**: `admin`
- **Response**: `200 Dispute[]`
- **Errors**: `401`, `403`, `429`

### `POST /api/admin/disputes/:id/resolve`
- **Role**: `admin`
- **Zod request schema**: `z.object({ status: z.enum(["under_review","resolved","dismissed"]), resolution_note: z.string().trim().min(5).max(400) })`
- **Response**: `200 Dispute`
- **Errors**: `400`, `401`, `403`, `404`, `429`

---

## 9. Demo Identity Verification (`VITE_MOCK_VERIFICATION`)

### `GET /api/verification/me`
- **Role**: Authenticated
- **Response**: `200 { status: VerificationStatus, latestRequest: VerificationRequest | null }`
- **Errors**: `401`, `429`

### `POST /api/verification`
- **Role**: Authenticated
- **Zod request schema**: `z.object({ document_type: z.enum(["aadhaar_masked","pan","driving_license","electricity_bill","society_noc"]), document_last4: z.string().regex(/^\d{4}$/), document_url: z.string().min(1) })`
- **Response**: `201 VerificationRequest`
- **Errors**: `400`, `401`, `429`

### `GET /api/admin/verifications`
- **Role**: `admin`
- **Zod request schema** (query): `z.object({ status: z.enum(["pending","verified","rejected"]).optional() })`
- **Response**: `200 VerificationRequest[]`
- **Errors**: `400`, `401`, `403`, `429`

### `POST /api/admin/verifications/:id/review`
- **Role**: `admin`
- **Zod request schema**: `z.object({ status: z.enum(["verified","rejected"]), note: z.string().trim().max(300).optional() })`
- **Response**: `200 VerificationRequest`
- **Errors**: `400`, `401`, `403`, `404`, `429`

---

## 10. Notifications, Impact & Live Polling (`VITE_MOCK_NOTIFICATIONS`, `VITE_MOCK_IMPACT`)

### `GET /api/notifications`
- **Role**: Authenticated (polled every 20s by `api/updates.ts` while tab visible)
- **Response**: `200 Notification[]`
- **Errors**: `401`, `429`

### `POST /api/notifications/:id/read`
- **Role**: Authenticated (owner)
- **Response**: `200 { ok: true }`
- **Errors**: `401`, `403`, `404`, `429`

### `GET /api/impact`
- **Role**: Authenticated
- **Response**: `200 ImpactStats`
- **Errors**: `401`, `429`

---

## 11. Admin Operations (`VITE_MOCK_ADMIN_EXTRAS`)

### `GET /api/admin/metrics`
- **Role**: `admin`
- **Response**: `200 AdminPlatformMetrics` (all currency fields in integer paise)
- **Errors**: `401`, `403`, `429`

### `GET /api/admin/spaces`
- **Role**: `admin`
- **Zod request schema** (query): `z.object({ status: z.enum(["pending","approved","rejected","suspended"]).optional() })`
- **Response**: `200 SpaceDetail[]`
- **Errors**: `400`, `401`, `403`, `429`

### `POST /api/admin/spaces/:id/review`
- **Role**: `admin`
- **Zod request schema**:
  ```ts
  z.object({
    status: z.enum(["approved","rejected","suspended"]),
    note: z.string().trim().max(300).optional(),
  }).refine(d => d.status !== "rejected" || Boolean(d.note && d.note.length >= 5))
  ```
- **Response**: `200 SpaceDetail`
- **Errors**: `400`, `401`, `403`, `404`, `429`

### `GET /api/admin/users`
- **Role**: `admin`
- **Zod request schema** (query): `z.object({ role: z.enum(["driver","host","admin"]).optional() })`
- **Response**: `200 User[]`
- **Errors**: `400`, `401`, `403`, `429`

### `PATCH /api/admin/users/:id/status`
- **Role**: `admin` (cannot suspend self)
- **Zod request schema**: `z.object({ suspended: z.boolean(), note: z.string().trim().max(300).optional() })`
- **Response**: `200 User`
- **Errors**: `400`, `401`, `403`, `404`, `409` (self-suspension), `429`

### `GET /api/admin/bookings`
- **Role**: `admin`
- **Response**: `200 Booking[]`
- **Errors**: `401`, `403`, `429`

### `GET /api/admin/payments`
- **Role**: `admin`
- **Response**: `200 Payment[]`
- **Errors**: `401`, `403`, `429`

### `GET /api/admin/audit` & `GET /api/admin/audit/extended`
- **Role**: `admin`
- **Response**: `200 AuditEntry[]` (ISO UTC timestamps)
- **Errors**: `401`, `403`, `429`

---

## 12. Uploads & Files (`VITE_MOCK_UPLOADS`)

### `POST /api/uploads`
- **Role**: Authenticated
- **Request schema** (`multipart/form-data`): `file` (`image/jpeg | image/png | image/webp`, max `5 MB`), `purpose` (`z.enum(["inspection_before","inspection_after","dispute_evidence","kyc_demo","space_photo","avatar"])`)
- **Response**: `201 { id: string, url: string }` (`url` = `/api/files/:id`, stored in Cloudflare R2)
- **Errors**: `400` (unsupported MIME / >5 MB), `401`, `429`

### `GET /api/files/:id`
- **Role**: Public for `space_photo` & `avatar`; authenticated owner, booking party, or `admin` for `inspection_*`, `dispute_evidence`, and `kyc_demo`
- **Request schema**: Path param `id: string`
- **Response**: `200` binary image stream (`Content-Type: image/*`, `Cache-Control: private, max-age=3600`)
- **Errors**: `401`, `403`, `404`, `429`

---

## 13. AI Help Assistant & Support (`VITE_MOCK_ASSISTANT`, `VITE_MOCK_SUPPORT`)

### `POST /api/assistant`
- **Role**: Public or Authenticated (`GROQ_API_KEY` stays strictly in Worker secrets)
- **Zod request schema**:
  ```ts
  z.object({
    messages: z.array(z.object({ role: z.enum(["user","assistant"]), content: z.string().trim().min(1).max(500) })).min(1).max(20),
    userRole: z.enum(["guest","driver","host","admin"]),
    currentPath: z.string().max(200),
  })
  ```
- **Response**: `200 { reply: string, links: Array<{ label: string; path: string }> }`
- **Errors**: `400`, `429`

### `POST /api/support`
- **Role**: Public or Authenticated
- **Zod request schema**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    topic: z.enum(["booking","host_listing","shield_ai","account","other"]),
    message: z.string().trim().min(10).max(1000),
  })
  ```
- **Response**: `201 SupportTicket`
- **Errors**: `400`, `429`
