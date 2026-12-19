import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { toSessionUser } from "../db/types.ts";
import { serializeSpace } from "../lib/spaceSerializer.ts";
import { requireRole } from "../middleware/auth.ts";
import { parseBody, parseQuery } from "../middleware/errors.ts";

const router = Router();
router.use("/admin", requireRole("admin"));

router.get("/admin/metrics", async (req, res) => {
  const [users, spaces, bookings, payments, inspections, disputes, enquiries, sessions] =
    await Promise.all([
      req.db.listUsers(),
      req.db.listSpaces(),
      req.db.listBookings(),
      req.db.listPayments(),
      req.db.listInspections(),
      req.db.listDisputes(),
      req.db.listEnquiries(),
      req.db.listChargingSessions(),
    ]);

  const captured = payments.filter((p) => p.status === "captured");
  const demoGmvPaise = captured.reduce((s, p) => s + p.amount_paise, 0);
  const demoPlatformFeePaise = captured.reduce((s, p) => s + p.platform_fee_paise, 0);
  const meteredKwh = sessions
    .filter((s) => s.source === "metered")
    .reduce((sum, s) => sum + s.energy_kwh, 0);

  res.json({
    totalUsers: users.length,
    totalDrivers: users.filter((u) => u.role === "driver").length,
    totalHosts: users.filter((u) => u.role === "host").length,
    totalSpaces: spaces.length,
    approvedSpaces: spaces.filter((s) => s.status === "approved").length,
    pendingSpaces: spaces.filter((s) => s.status === "pending").length,
    totalBookings: bookings.length,
    completedBookings: bookings.filter((b) => b.status === "completed").length,
    openDisputes: disputes.filter((d) => d.status === "open" || d.status === "under_review").length,
    pendingInspections: inspections.filter((i) => i.admin_decision === "pending").length,
    totalEnquiries: enquiries.length,
    pendingEnquiries: enquiries.filter((e) => e.status === "submitted" || e.status === "under_assessment").length,
    meteredKwh: Math.round(meteredKwh * 10) / 10,
    demoGmvPaise,
    demoPlatformFeePaise,
  });
});

router.get("/admin/spaces", async (req, res) => {
  const q = parseQuery(
    z.object({ status: z.enum(["pending", "approved", "rejected", "suspended"]).optional() }),
    req,
    res,
  );
  if (!q) return;

  const spaces = await req.db.listSpaces({ status: q.status });
  const chargers = await req.db.listChargersBySpaceIds(spaces.map((s) => s.id));
  const bySpace = new Map<string, typeof chargers>();
  for (const c of chargers) {
    const arr = bySpace.get(c.space_id) ?? [];
    arr.push(c);
    bySpace.set(c.space_id, arr);
  }
  res.json(spaces.map((s) => serializeSpace(s, bySpace.get(s.id) ?? [], { viewer: req.user })));
});

router.post("/admin/spaces/:id/review", async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.id));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }

  const data = parseBody(
    z
      .object({
        status: z.enum(["approved", "rejected", "suspended"]),
        note: z.string().trim().max(300).optional(),
      })
      .refine((d) => d.status !== "rejected" || Boolean(d.note && d.note.length >= 5), {
        message: "Rejection reason must be at least 5 characters.",
      }),
    req,
    res,
  );
  if (!data) return;

  const updated = await req.db.updateSpace(space.id, {
    status: data.status,
    review_note: data.note ?? null,
  });
  const chargers = await req.db.listChargersBySpaceIds([space.id]);
  for (const c of chargers) {
    await req.db.updateCharger(c.id, { status: data.status });
  }
  const freshChargers = await req.db.listChargersBySpaceIds([space.id]);

  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: `space.${data.status}`,
    target_id: space.id,
    details: data.note ?? null,
    created_at: new Date().toISOString(),
  });
  await req.db.insertNotification({
    id: `ntf-${randomUUID().slice(0, 8)}`,
    user_id: space.host_id,
    type: "system",
    title: `Space ${data.status}`,
    message: `${space.name} is now ${data.status}.${data.note ? ` Note: ${data.note}` : ""}`,
    read: 0,
    link: "/host/listings",
    created_at: new Date().toISOString(),
  });

  res.json(serializeSpace(updated ?? space, freshChargers, { viewer: req.user }));
});

router.get("/admin/users", async (req, res) => {
  const q = parseQuery(
    z.object({ role: z.enum(["driver", "host", "admin"]).optional() }),
    req,
    res,
  );
  if (!q) return;

  const users = await req.db.listUsers(q.role);
  res.json(users.map(toSessionUser));
});

router.patch("/admin/users/:id/status", async (req, res) => {
  const targetId = String(req.params.id);
  if (targetId === req.user!.id) {
    res.status(409).json({ error: "Admins cannot suspend their own account." });
    return;
  }
  const target = await req.db.getUserById(targetId);
  if (!target) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const body = parseBody(
    z.object({ suspended: z.boolean(), note: z.string().trim().max(300).optional() }),
    req,
    res,
  );
  if (!body) return;

  const updated = await req.db.updateUser(target.id, { suspended: body.suspended ? 1 : 0 });
  if (body.suspended) await req.db.deleteUserSessions(target.id);

  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: body.suspended ? "user.suspended" : "user.restored",
    target_id: target.id,
    details: body.note ?? null,
    created_at: new Date().toISOString(),
  });
  res.json(toSessionUser(updated!));
});

router.get("/admin/bookings", async (req, res) => {
  const list = await req.db.listBookings();
  res.json(list);
});

router.get("/admin/payments", async (req, res) => {
  const list = await req.db.listPayments();
  res.json(list.map((p) => ({ ...p, demo: true })));
});

router.get("/admin/audit", async (req, res) => {
  res.json(await req.db.listAuditLogs());
});

router.get("/admin/audit/extended", async (req, res) => {
  res.json(await req.db.listAuditLogs());
});

router.get("/admin/support", async (req, res) => {
  res.json(await req.db.listSupportTickets());
});

router.post("/admin/inspections/:id/decision", async (req, res) => {
  const ins = await req.db.getInspectionById(String(req.params.id));
  if (!ins) {
    res.status(404).json({ error: "Inspection not found." });
    return;
  }
  const data = parseBody(
    z.object({
      decision: z.enum(["approved", "rejected", "escalated"]),
      note: z.string().trim().min(5).max(400),
    }),
    req,
    res,
  );
  if (!data) return;

  const now = new Date().toISOString();
  const updated = await req.db.updateInspection(ins.id, {
    admin_decision: data.decision,
    admin_note: data.note,
    reviewed_by: req.user!.id,
    reviewed_at: now,
    updated_at: now,
  });
  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: `inspection.${data.decision}`,
    target_id: ins.id,
    details: data.note,
    created_at: now,
  });
  res.json({ ...updated, issues: JSON.parse(updated?.issues || "[]") });
});

router.get("/admin/disputes", async (req, res) => {
  res.json(await req.db.listDisputes());
});

router.post("/admin/disputes/:id/resolve", async (req, res) => {
  const d = await req.db.getDisputeById(String(req.params.id));
  if (!d) {
    res.status(404).json({ error: "Dispute not found." });
    return;
  }
  const body = parseBody(
    z.object({
      status: z.enum(["under_review", "resolved", "dismissed"]),
      resolution_note: z.string().trim().min(5).max(400),
    }),
    req,
    res,
  );
  if (!body) return;

  const now = new Date().toISOString();
  const updated = await req.db.updateDispute(d.id, {
    status: body.status,
    resolution_note: body.resolution_note,
    resolved_by: req.user!.id,
    resolved_at: body.status === "under_review" ? null : now,
  });
  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: `dispute.${body.status}`,
    target_id: d.id,
    details: body.resolution_note,
    created_at: now,
  });
  res.json(updated);
});

router.get("/admin/verifications", async (req, res) => {
  const q = parseQuery(
    z.object({ status: z.enum(["pending", "verified", "rejected"]).optional() }),
    req,
    res,
  );
  if (!q) return;

  res.json(await req.db.listVerifications({ status: q.status }));
});

router.post("/admin/verifications/:id/review", async (req, res) => {
  const v = await req.db.getVerificationById(String(req.params.id));
  if (!v) {
    res.status(404).json({ error: "Verification request not found." });
    return;
  }
  const body = parseBody(
    z.object({
      status: z.enum(["verified", "rejected"]),
      note: z.string().trim().max(300).optional(),
    }),
    req,
    res,
  );
  if (!body) return;

  const now = new Date().toISOString();
  const updated = await req.db.updateVerification(v.id, {
    status: body.status,
    reviewer_note: body.note ?? null,
    reviewed_at: now,
  });
  await req.db.updateUser(v.user_id, { verification_status: body.status });
  await req.db.insertAuditLog({
    id: `aud-${randomUUID().slice(0, 8)}`,
    actor_id: req.user!.id,
    action: `verification.${body.status}`,
    target_id: v.id,
    details: body.note ?? null,
    created_at: now,
  });
  res.json(updated);
});

export default router;
