import { randomUUID } from "node:crypto";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.ts";
import { parseBody } from "../middleware/errors.ts";
import { vehicleSchema } from "../schemas/api.ts";

const router = Router();

router.get("/vehicles", requireAuth, async (req, res) => {
  const list = await req.db.listVehicles(req.user!.id);
  res.json(list);
});

router.post("/vehicles", requireAuth, async (req, res) => {
  const data = parseBody(vehicleSchema, req, res);
  if (!data) return;

  const vehicle = {
    id: `veh-${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    user_id: req.user!.id,
    name: data.name,
    connector: data.connector,
    max_kw: data.max_kw,
    registration_number: data.registration_number ?? null,
    created_at: new Date().toISOString(),
  };
  await req.db.insertVehicle(vehicle);
  res.status(201).json(vehicle);
});

router.patch("/vehicles/:id", requireAuth, async (req, res) => {
  const existing = await req.db.getVehicleById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Vehicle not found." });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: "You do not own this vehicle." });
    return;
  }

  const data = parseBody(vehicleSchema.partial(), req, res);
  if (!data) return;

  const updated = await req.db.updateVehicle(existing.id, data);
  res.json(updated);
});

router.delete("/vehicles/:id", requireAuth, async (req, res) => {
  const existing = await req.db.getVehicleById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Vehicle not found." });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: "You do not own this vehicle." });
    return;
  }
  await req.db.deleteVehicle(existing.id);
  res.json({ ok: true });
});

export default router;
