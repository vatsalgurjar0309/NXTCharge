import { randomUUID } from "node:crypto";
import { Router } from "express";
import { requireRole } from "../middleware/auth.ts";
import { parseBody } from "../middleware/errors.ts";
import { reviewEnquirySchema, setupEnquirySchema } from "../schemas/host.ts";

const router = Router();

router.get("/host/enquiries", requireRole("host", "admin"), async (req, res) => {
  const list = await req.db.listEnquiries(req.user!.role === "admin" ? undefined : req.user!.id);
  res.json(list);
});

router.post("/host/enquiries", requireRole("host", "admin"), async (req, res) => {
  const data = parseBody(setupEnquirySchema, req, res);
  if (!data) return;

  const now = new Date().toISOString();
  const enquiry = {
    id: `enq-${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    host_id: req.user!.id,
    property_type: data.property_type,
    city: data.city,
    area: data.area,
    parking_type: data.parking_type,
    sanctioned_load_kw: data.sanctioned_load_kw,
    preferred_charger: data.preferred_charger,
    permission_confirmed: data.permission_confirmed ? 1 : 0,
    contact_phone: data.contact_phone,
    notes: data.notes ?? "",
    status: "submitted" as const,
    partner_name: null,
    assessment_note: null,
    reviewed_by: null,
    created_at: now,
    updated_at: now,
  };
  await req.db.insertEnquiry(enquiry);
  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: "enquiry.submitted",
    target_id: enquiry.id,
    details: `${data.property_type} in ${data.city}`,
    created_at: now,
  });
  res.status(201).json(enquiry);
});

router.get("/admin/enquiries", requireRole("admin"), async (req, res) => {
  const list = await req.db.listEnquiries();
  res.json(list);
});

router.post("/admin/enquiries/:id/review", requireRole("admin"), async (req, res) => {
  const existing = await req.db.getEnquiryById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Setup enquiry not found." });
    return;
  }

  const data = parseBody(reviewEnquirySchema, req, res);
  if (!data) return;

  const now = new Date().toISOString();
  const updated = await req.db.updateEnquiry(existing.id, {
    status: data.status,
    partner_name: data.partner_name ?? existing.partner_name,
    assessment_note: data.assessment_note,
    reviewed_by: req.user!.id,
    updated_at: now,
  });

  await req.db.insertNotification({
    id: `ntf-${randomUUID().slice(0, 8)}`,
    user_id: existing.host_id,
    type: "enquiry",
    title: "Setup enquiry updated",
    message: `Your charger setup enquiry (${existing.area}, ${existing.city}) is now ${data.status.replace("_", " ")}.`,
    read: 0,
    link: "/host/listings",
    created_at: now,
  });

  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: `enquiry.${data.status}`,
    target_id: existing.id,
    details: data.assessment_note,
    created_at: now,
  });

  res.json(updated);
});

export default router;
