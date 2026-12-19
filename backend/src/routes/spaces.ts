import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { serializeSpace } from "../lib/spaceSerializer.ts";
import { requireRole } from "../middleware/auth.ts";
import { parseBody, parseQuery } from "../middleware/errors.ts";
import { spaceFilterSchema } from "../schemas/api.ts";
import {
  availabilitySchema,
  createChargerSchema,
  createSpaceSchema,
  editSpaceSchema,
} from "../schemas/host.ts";

const router = Router();

router.get("/spaces", async (req, res) => {
  const q = parseQuery(spaceFilterSchema, req, res);
  if (!q) return;

  const spaces = await req.db.listSpaces({ approvedOnly: true });
  const chargers = await req.db.listChargersBySpaceIds(spaces.map((s) => s.id));
  const bySpace = new Map<string, typeof chargers>();
  for (const c of chargers) {
    if (c.status !== "approved" || !c.enabled) continue;
    const arr = bySpace.get(c.space_id) ?? [];
    arr.push(c);
    bySpace.set(c.space_id, arr);
  }

  const queryLower = q.query?.trim().toLowerCase() || "";
  const cityLower = q.city?.trim().toLowerCase() || "";

  const result = [];
  for (const s of spaces) {
    if (cityLower && s.city.toLowerCase() !== cityLower) continue;
    if (q.type && s.type !== q.type) continue;
    if (q.instantBookOnly && !s.instant_book) continue;
    if (
      queryLower &&
      !`${s.name} ${s.city} ${s.area}`.toLowerCase().includes(queryLower)
    ) {
      continue;
    }

    const list = (bySpace.get(s.id) ?? []).filter((c) => {
      if (q.connector && c.connector !== q.connector) return false;
      if (q.solarOnly && !c.solar) return false;
      if (q.maxPricePaise && c.price_paise > q.maxPricePaise) return false;
      return true;
    });
    if (list.length === 0) continue;

    result.push(serializeSpace(s, list, { viewer: req.user }));
  }

  res.json(result);
});

router.get("/spaces/:id", async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.id));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }

  const isOwnerOrAdmin =
    req.user?.role === "admin" || req.user?.id === space.host_id;
  if (!isOwnerOrAdmin && (space.status !== "approved" || !space.enabled)) {
    res.status(404).json({ error: "Space not found." });
    return;
  }

  const chargers = (await req.db.listChargersBySpaceIds([space.id])).filter(
    (c) => isOwnerOrAdmin || (c.status === "approved" && Boolean(c.enabled)),
  );
  const hasApprovedBooking = req.user
    ? await req.db.hasApprovedBookingForSpace(req.user.id, space.id)
    : false;

  res.json(
    serializeSpace(space, chargers, {
      viewer: req.user,
      hasApprovedBooking,
    }),
  );
});

router.get("/spaces/:id/slots", async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.id));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }

  const chargerId = typeof req.query.chargerId === "string" ? req.query.chargerId : undefined;
  const bookings = await req.db.listBookings({ chargerId });
  const active = bookings
    .filter(
      (b) =>
        b.space_id === space.id &&
        (b.status === "approved" || b.status === "checked_in" || b.status === "charging"),
    )
    .map((b) => ({ start_at: b.start_at, end_at: b.end_at }));
  res.json(active);
});

router.get("/host/spaces", requireRole("host", "admin"), async (req, res) => {
  const spaces = await req.db.listSpaces({ hostId: req.user!.id });
  const chargers = await req.db.listChargersBySpaceIds(spaces.map((s) => s.id));
  const bySpace = new Map<string, typeof chargers>();
  for (const c of chargers) {
    const arr = bySpace.get(c.space_id) ?? [];
    arr.push(c);
    bySpace.set(c.space_id, arr);
  }
  res.json(
    spaces.map((s) =>
      serializeSpace(s, bySpace.get(s.id) ?? [], { viewer: req.user }),
    ),
  );
});

router.post("/host/spaces", requireRole("host", "admin"), async (req, res) => {
  const data = parseBody(createSpaceSchema, req, res);
  if (!data) return;

  const id = `spc-${randomUUID().replace(/-/g, "").slice(0, 10)}`;
  const row = {
    id,
    host_id: req.user!.id,
    name: data.name,
    type: data.type,
    city: data.city,
    area: data.area,
    address: data.address,
    lat: data.lat,
    lng: data.lng,
    pin_code: data.pin_code ?? null,
    contact_phone: data.contact_phone ?? null,
    amenities: JSON.stringify(data.amenities),
    photos: JSON.stringify(data.photos ?? []),
    instructions: data.instructions ?? "",
    availability: JSON.stringify(data.availability),
    status: "pending" as const,
    review_note: null,
    enabled: 1,
    instant_book: data.availability.instantBook ? 1 : 0,
    created_at: new Date().toISOString(),
  };

  await req.db.insertSpace(row);
  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: "space.submitted",
    target_id: id,
    details: `${data.name} (${data.city})`,
    created_at: new Date().toISOString(),
  });

  res.status(201).json(serializeSpace(row, [], { viewer: req.user }));
});

router.patch("/host/spaces/:id", requireRole("host", "admin"), async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.id));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }
  if (req.user!.role !== "admin" && space.host_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const data = parseBody(editSpaceSchema, req, res);
  if (!data) return;

  const updated = await req.db.updateSpace(space.id, {
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.type !== undefined ? { type: data.type } : {}),
    ...(data.city !== undefined ? { city: data.city } : {}),
    ...(data.area !== undefined ? { area: data.area } : {}),
    ...(data.address !== undefined ? { address: data.address } : {}),
    ...(data.lat !== undefined ? { lat: data.lat } : {}),
    ...(data.lng !== undefined ? { lng: data.lng } : {}),
    ...(data.pin_code !== undefined ? { pin_code: data.pin_code } : {}),
    ...(data.contact_phone !== undefined ? { contact_phone: data.contact_phone } : {}),
    ...(data.amenities !== undefined ? { amenities: JSON.stringify(data.amenities) } : {}),
    ...(data.photos !== undefined ? { photos: JSON.stringify(data.photos) } : {}),
    ...(data.instructions !== undefined ? { instructions: data.instructions } : {}),
    ...(data.availability !== undefined
      ? {
          availability: JSON.stringify(data.availability),
          instant_book: data.availability.instantBook ? 1 : 0,
        }
      : {}),
    ...(data.enabled !== undefined ? { enabled: data.enabled ? 1 : 0 } : {}),
  });

  const chargers = await req.db.listChargersBySpaceIds([space.id]);
  res.json(serializeSpace(updated ?? space, chargers, { viewer: req.user }));
});

router.put("/host/spaces/:id/availability", requireRole("host", "admin"), async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.id));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }
  if (req.user!.role !== "admin" && space.host_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const data = parseBody(availabilitySchema, req, res);
  if (!data) return;

  const updated = await req.db.updateSpace(space.id, {
    availability: JSON.stringify(data),
    instant_book: data.instantBook ? 1 : 0,
  });
  const chargers = await req.db.listChargersBySpaceIds([space.id]);
  res.json(serializeSpace(updated ?? space, chargers, { viewer: req.user }));
});

router.post("/host/spaces/:id/chargers", requireRole("host", "admin"), async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.id));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }
  if (req.user!.role !== "admin" && space.host_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const data = parseBody(createChargerSchema, req, res);
  if (!data) return;

  const id = `chg-${randomUUID().replace(/-/g, "").slice(0, 10)}`;
  await req.db.insertCharger({
    id,
    space_id: space.id,
    name: data.name,
    connector: data.connector,
    kw: data.kw,
    price_paise: data.price,
    solar: data.solar ? 1 : 0,
    open_hour: data.open_hour,
    close_hour: data.close_hour,
    instructions: data.instructions ?? "",
    status: space.status,
    enabled: 1,
    created_at: new Date().toISOString(),
  });
  res.status(201).json({ id });
});

router.patch(
  "/host/spaces/:spaceId/chargers/:chargerId",
  requireRole("host", "admin"),
  async (req, res) => {
    const space = await req.db.getSpaceById(String(req.params.spaceId));
    const charger = await req.db.getChargerById(String(req.params.chargerId));
    if (!space || !charger || charger.space_id !== space.id) {
      res.status(404).json({ error: "Charger not found." });
      return;
    }
    if (req.user!.role !== "admin" && space.host_id !== req.user!.id) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const data = parseBody(z.object({ enabled: z.boolean() }), req, res);
    if (!data) return;

    await req.db.updateCharger(charger.id, { enabled: data.enabled ? 1 : 0 });
    res.json({ ok: true });
  },
);

export default router;
