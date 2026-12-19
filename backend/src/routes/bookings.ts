import { randomInt, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { DbClient, DbBookingRow } from "../db/types.ts";
import { requireAuth, requireRole } from "../middleware/auth.ts";
import { parseBody, parseQuery } from "../middleware/errors.ts";
import { bookingStatusEnum, createBookingSchema } from "../schemas/api.ts";

const router = Router();

async function hydrateBookings(
  db: DbClient,
  rows: DbBookingRow[],
  viewerRole: "driver" | "host" | "admin",
) {
  const result = [];
  for (const b of rows) {
    const [space, charger, session, driver] = await Promise.all([
      db.getSpaceById(b.space_id),
      db.getChargerById(b.charger_id),
      db.getChargingSessionByBooking(b.id),
      db.getUserById(b.driver_id),
    ]);
    const unlockPrivate =
      viewerRole === "host" ||
      viewerRole === "admin" ||
      b.status === "approved" ||
      b.status === "checked_in" ||
      b.status === "charging";

    result.push({
      ...b,
      charger_name: charger?.name ?? space?.name ?? "Charger",
      space_name: space?.name ?? "Charging Space",
      city: space?.city ?? "",
      area: space?.area ?? "",
      connector: charger?.connector ?? "Type 2",
      kw: charger?.kw ?? 7.4,
      driver_name: driver?.name ?? "EV Driver",
      opening_reading: session?.opening_reading ?? null,
      closing_reading: session?.closing_reading ?? null,
      energy_kwh: session?.energy_kwh ?? null,
      cost_paise: session?.cost_paise ?? null,
      source: session?.source ?? "simulated",
      access_code: unlockPrivate ? b.access_code : null,
      ...(unlockPrivate && space
        ? { address: space.address, instructions: space.instructions }
        : {}),
    });
  }
  return result;
}

router.get("/bookings", requireRole("driver", "admin"), async (req, res) => {
  const rows = await req.db.listBookings({ driverId: req.user!.id });
  res.json(await hydrateBookings(req.db, rows, "driver"));
});

router.post("/bookings", requireRole("driver"), async (req, res) => {
  const data = parseBody(createBookingSchema, req, res);
  if (!data) return;

  const startMs = Date.parse(data.start_at);
  const endMs = Date.parse(data.end_at);
  const durationMins = (endMs - startMs) / 60_000;
  if (!Number.isFinite(durationMins) || durationMins < 30 || durationMins > 480) {
    res.status(400).json({ error: "Booking duration must be between 30 minutes and 8 hours." });
    return;
  }

  const charger = await req.db.getChargerById(data.charger_id);
  if (!charger || !charger.enabled || charger.status !== "approved") {
    res.status(404).json({ error: "Charger not found or unavailable." });
    return;
  }
  const space = await req.db.getSpaceById(charger.space_id);
  if (!space || !space.enabled || space.status !== "approved") {
    res.status(404).json({ error: "Space not found or unavailable." });
    return;
  }
  if (space.host_id === req.user!.id) {
    res.status(403).json({ error: "Hosts cannot book their own charger." });
    return;
  }

  const vehicle = await req.db.getVehicleById(data.vehicle_id);
  if (!vehicle || vehicle.user_id !== req.user!.id) {
    res.status(400).json({ error: "Select a valid vehicle from your garage." });
    return;
  }
  if (vehicle.connector !== charger.connector) {
    res.status(400).json({
      error: `Connector mismatch: ${vehicle.connector} cannot use ${charger.connector}.`,
    });
    return;
  }

  if (await req.db.hasOverlappingBooking(charger.id, data.start_at, data.end_at)) {
    res.status(409).json({ error: "That time slot overlaps with an existing booking." });
    return;
  }

  const now = new Date().toISOString();
  const status = space.instant_book ? "approved" : "requested";
  const booking: DbBookingRow = {
    id: `bkg-${randomUUID().replace(/-/g, "").slice(0, 8)}`,
    driver_id: req.user!.id,
    charger_id: charger.id,
    space_id: space.id,
    vehicle_id: vehicle.id,
    vehicle_name: data.vehicle_name ?? vehicle.name,
    status,
    access_code: String(randomInt(100000, 999999)),
    host_note: null,
    driver_note: data.note ?? null,
    decline_reason: null,
    rate_paise_per_kwh: charger.price_paise,
    start_at: data.start_at,
    end_at: data.end_at,
    created_at: now,
    updated_at: now,
  };

  await req.db.insertBooking(booking);
  await req.db.insertNotification({
    id: `ntf-${randomUUID().slice(0, 8)}`,
    user_id: space.host_id,
    type: "booking",
    title: status === "approved" ? "Instant booking confirmed" : "New booking request",
    message: `${req.user!.name} requested ${charger.name}.`,
    read: 0,
    link: "/host/requests",
    created_at: now,
  });

  const [hydrated] = await hydrateBookings(req.db, [booking], "driver");
  res.status(201).json(hydrated);
});

router.post("/bookings/:id/cancel", requireAuth, async (req, res) => {
  const b = await req.db.getBookingById(String(req.params.id));
  if (!b) {
    res.status(404).json({ error: "Booking not found." });
    return;
  }
  const space = await req.db.getSpaceById(b.space_id);
  const canCancel =
    req.user!.role === "admin" ||
    b.driver_id === req.user!.id ||
    space?.host_id === req.user!.id;
  if (!canCancel) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  if (b.status !== "requested" && b.status !== "approved") {
    res.status(409).json({ error: "Booking can no longer be cancelled." });
    return;
  }

  await req.db.updateBooking(b.id, {
    status: "cancelled",
    updated_at: new Date().toISOString(),
  });
  res.json({ ok: true });
});

router.get("/host/bookings", requireRole("host", "admin"), async (req, res) => {
  const q = parseQuery(z.object({ status: bookingStatusEnum.optional() }), req, res);
  if (!q) return;

  const rows = await req.db.listBookings({
    hostId: req.user!.role === "admin" ? undefined : req.user!.id,
    status: q.status,
  });
  res.json(await hydrateBookings(req.db, rows, "host"));
});

async function loadHostBooking(req: import("express").Request, res: import("express").Response) {
  const b = await req.db.getBookingById(String(req.params.id));
  if (!b) {
    res.status(404).json({ error: "Booking not found." });
    return null;
  }
  const space = await req.db.getSpaceById(b.space_id);
  if (!space || (req.user!.role !== "admin" && space.host_id !== req.user!.id)) {
    res.status(403).json({ error: "Forbidden." });
    return null;
  }
  return b;
}

router.post("/host/bookings/:id/approve", requireRole("host", "admin"), async (req, res) => {
  const b = await loadHostBooking(req, res);
  if (!b) return;
  if (b.status !== "requested") {
    res.status(409).json({ error: "Only requested bookings can be approved." });
    return;
  }
  const body = parseBody(z.object({ note: z.string().trim().max(400).optional() }), req, res);
  if (!body) return;

  const now = new Date().toISOString();
  const updated = await req.db.updateBooking(b.id, {
    status: "approved",
    host_note: body.note ?? b.host_note,
    updated_at: now,
  });
  await req.db.insertNotification({
    id: `ntf-${randomUUID().slice(0, 8)}`,
    user_id: b.driver_id,
    type: "booking",
    title: "Booking approved",
    message: "Your charging slot was approved. Address and arrival code are now unlocked.",
    read: 0,
    link: "/driver/bookings",
    created_at: now,
  });
  const [hydrated] = await hydrateBookings(req.db, [updated!], "host");
  res.json(hydrated);
});

router.post("/host/bookings/:id/decline", requireRole("host", "admin"), async (req, res) => {
  const b = await loadHostBooking(req, res);
  if (!b) return;
  if (b.status !== "requested") {
    res.status(409).json({ error: "Only requested bookings can be declined." });
    return;
  }
  const body = parseBody(z.object({ reason: z.string().trim().min(4).max(240) }), req, res);
  if (!body) return;

  const updated = await req.db.updateBooking(b.id, {
    status: "declined",
    decline_reason: body.reason,
    updated_at: new Date().toISOString(),
  });
  const [hydrated] = await hydrateBookings(req.db, [updated!], "host");
  res.json(hydrated);
});

router.post("/host/bookings/:id/check-in", requireRole("host", "admin"), async (req, res) => {
  const b = await loadHostBooking(req, res);
  if (!b) return;
  if (b.status !== "approved") {
    res.status(409).json({ error: "Booking must be approved before check-in." });
    return;
  }
  const body = parseBody(z.object({ access_code: z.string().trim().regex(/^\d{6}$/) }), req, res);
  if (!body) return;
  if (body.access_code !== b.access_code) {
    res.status(400).json({ error: "Incorrect 6-digit arrival code." });
    return;
  }

  const updated = await req.db.updateBooking(b.id, {
    status: "checked_in",
    updated_at: new Date().toISOString(),
  });
  const [hydrated] = await hydrateBookings(req.db, [updated!], "host");
  res.json(hydrated);
});

router.post("/host/bookings/:id/start", requireRole("host", "admin"), async (req, res) => {
  const b = await loadHostBooking(req, res);
  if (!b) return;
  if (b.status !== "checked_in") {
    res.status(409).json({ error: "Driver must be checked in first." });
    return;
  }
  const body = parseBody(
    z.object({ code: z.string().trim().optional(), reading: z.number().min(0).max(1_000_000) }),
    req,
    res,
  );
  if (!body) return;

  const inspection = await req.db.getInspectionByBooking(b.id);
  if (!inspection?.before_image_url) {
    res.status(400).json({ error: "Driver must upload the Shield AI before-session photo first." });
    return;
  }

  const now = new Date().toISOString();
  const sessionId = `ses-${randomUUID().slice(0, 8)}`;
  await req.db.upsertChargingSession({
    id: sessionId,
    booking_id: b.id,
    charger_id: b.charger_id,
    opening_reading: body.reading,
    closing_reading: null,
    energy_kwh: 0,
    cost_paise: 0,
    source: "metered",
    started_at: now,
    ended_at: null,
  });
  await req.db.insertMeterLog({
    id: `mlg-${randomUUID().slice(0, 8)}`,
    session_id: sessionId,
    booking_id: b.id,
    recorded_by: req.user!.id,
    reading_kwh: body.reading,
    kind: "open",
    recorded_at: now,
  });
  await req.db.updateBooking(b.id, { status: "charging", updated_at: now });
  res.json({ ok: true });
});

router.post("/host/bookings/:id/finish", requireRole("host", "admin"), async (req, res) => {
  const b = await loadHostBooking(req, res);
  if (!b) return;
  if (b.status !== "charging") {
    res.status(409).json({ error: "Session is not currently charging." });
    return;
  }
  const body = parseBody(z.object({ reading: z.number().min(0).max(1_000_000) }), req, res);
  if (!body) return;

  const session = await req.db.getChargingSessionByBooking(b.id);
  const opening = session?.opening_reading ?? 0;
  if (body.reading < opening) {
    res.status(400).json({ error: "Closing meter reading cannot be less than opening reading." });
    return;
  }

  const energy = Math.round((body.reading - opening) * 100) / 100;
  const costPaise = Math.round(energy * b.rate_paise_per_kwh);
  const now = new Date().toISOString();
  const sesId = session?.id ?? `ses-${randomUUID().slice(0, 8)}`;

  await req.db.upsertChargingSession({
    id: sesId,
    booking_id: b.id,
    charger_id: b.charger_id,
    opening_reading: opening,
    closing_reading: body.reading,
    energy_kwh: energy,
    cost_paise: costPaise,
    source: "metered",
    started_at: session?.started_at ?? now,
    ended_at: now,
  });
  await req.db.insertMeterLog({
    id: `mlg-${randomUUID().slice(0, 8)}`,
    session_id: sesId,
    booking_id: b.id,
    recorded_by: req.user!.id,
    reading_kwh: body.reading,
    kind: "close",
    recorded_at: now,
  });
  await req.db.updateBooking(b.id, { status: "completed", updated_at: now });
  res.json({ ok: true });
});

export default router;
