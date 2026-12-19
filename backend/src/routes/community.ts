import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { runShieldAiInspection } from "../lib/ai.ts";
import { requireAuth, requireRole } from "../middleware/auth.ts";
import { parseBody, parseQuery } from "../middleware/errors.ts";
import {
  createDisputeSchema,
  createInspectionSchema,
  createReviewSchema,
  createVerificationSchema,
} from "../schemas/api.ts";

const router = Router();

router.get("/spaces/:spaceId/reviews", async (req, res) => {
  const space = await req.db.getSpaceById(String(req.params.spaceId));
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }
  const chargerId = typeof req.query.chargerId === "string" ? req.query.chargerId : undefined;
  const rows = await req.db.listReviews({ spaceId: space.id, chargerId });
  res.json(
    rows.map((r) => ({
      ...r,
      tags: JSON.parse(r.tags || "[]") as string[],
    })),
  );
});

router.post("/reviews", requireRole("driver"), async (req, res) => {
  const data = parseBody(createReviewSchema, req, res);
  if (!data) return;

  const booking = await req.db.getBookingById(data.booking_id);
  if (!booking || booking.driver_id !== req.user!.id) {
    res.status(403).json({ error: "Only the booking driver can review." });
    return;
  }
  if (booking.status !== "completed") {
    res.status(400).json({ error: "Reviews open after the charging session completes." });
    return;
  }
  if (await req.db.getReviewByBooking(booking.id)) {
    res.status(409).json({ error: "A review already exists for this booking." });
    return;
  }

  const row = {
    id: `rev-${randomUUID().slice(0, 8)}`,
    booking_id: booking.id,
    charger_id: data.charger_id,
    space_id: booking.space_id,
    user_id: req.user!.id,
    rating: data.rating,
    comment: data.comment,
    tags: JSON.stringify(data.tags ?? []),
    host_reply: null,
    host_replied_at: null,
    created_at: new Date().toISOString(),
  };
  await req.db.insertReview(row);
  res.status(201).json({ ...row, tags: data.tags ?? [] });
});

router.post("/reviews/:id/reply", requireRole("host", "admin"), async (req, res) => {
  const rev = await req.db.getReviewById(String(req.params.id));
  if (!rev) {
    res.status(404).json({ error: "Review not found." });
    return;
  }
  const space = await req.db.getSpaceById(rev.space_id);
  if (req.user!.role !== "admin" && space?.host_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  const data = parseBody(z.object({ reply: z.string().trim().min(2).max(400) }), req, res);
  if (!data) return;

  const updated = await req.db.updateReview(rev.id, {
    host_reply: data.reply,
    host_replied_at: new Date().toISOString(),
  });
  res.json({ ...updated, tags: JSON.parse(updated?.tags || "[]") });
});

router.get("/inspections", requireAuth, async (req, res) => {
  const q = parseQuery(
    z.object({
      bookingId: z.string().optional(),
      aiStatus: z.enum(["clear", "flagged", "uncertain"]).optional(),
      adminDecision: z.enum(["pending", "approved", "rejected", "escalated"]).optional(),
    }),
    req,
    res,
  );
  if (!q) return;

  const rows = await req.db.listInspections({
    bookingId: q.bookingId,
    aiStatus: q.aiStatus,
    adminDecision: q.adminDecision,
    ...(req.user!.role === "driver"
      ? { driverId: req.user!.id }
      : req.user!.role === "host"
        ? { hostId: req.user!.id }
        : {}),
  });
  res.json(rows.map((r) => ({ ...r, issues: JSON.parse(r.issues || "[]") })));
});

router.get("/inspections/:id", requireAuth, async (req, res) => {
  const row = await req.db.getInspectionById(String(req.params.id));
  if (!row) {
    res.status(404).json({ error: "Inspection not found." });
    return;
  }
  if (
    req.user!.role !== "admin" &&
    row.driver_id !== req.user!.id &&
    row.host_id !== req.user!.id
  ) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  res.json({ ...row, issues: JSON.parse(row.issues || "[]") });
});

router.post("/inspections", requireAuth, async (req, res) => {
  const data = parseBody(createInspectionSchema, req, res);
  if (!data) return;

  const booking = await req.db.getBookingById(data.booking_id);
  if (!booking) {
    res.status(404).json({ error: "Booking not found." });
    return;
  }
  const space = await req.db.getSpaceById(booking.space_id);
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }
  if (
    req.user!.role !== "admin" &&
    booking.driver_id !== req.user!.id &&
    space.host_id !== req.user!.id
  ) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const existing = await req.db.getInspectionByBooking(booking.id);
  const beforeUrl = data.beforeImageUrl ?? existing?.before_image_url ?? null;
  const afterUrl =
    data.afterImageUrl !== undefined ? data.afterImageUrl : existing?.after_image_url ?? null;

  const ai = await runShieldAiInspection(req.appConfig, {
    beforeImageUrl: beforeUrl,
    afterImageUrl: afterUrl,
    fileName: data.fileName,
  });

  const now = new Date().toISOString();
  if (existing) {
    const updated = await req.db.updateInspection(existing.id, {
      before_image_url: beforeUrl,
      after_image_url: afterUrl,
      ai_status: ai.ai_status,
      confidence: ai.confidence,
      summary: ai.summary,
      issues: JSON.stringify(ai.issues),
      updated_at: now,
    });
    res.status(201).json({ ...updated, issues: ai.issues });
    return;
  }

  const row = {
    id: `ins-${randomUUID().slice(0, 8)}`,
    booking_id: booking.id,
    charger_id: data.charger_id,
    driver_id: booking.driver_id,
    host_id: space.host_id,
    before_image_url: beforeUrl,
    after_image_url: afterUrl,
    ai_status: ai.ai_status,
    confidence: ai.confidence,
    summary: ai.summary,
    issues: JSON.stringify(ai.issues),
    admin_decision: "pending" as const,
    admin_note: null,
    reviewed_by: null,
    reviewed_at: null,
    created_at: now,
    updated_at: now,
  };
  await req.db.insertInspection(row);
  res.status(201).json({ ...row, issues: ai.issues });
});

router.get("/disputes", requireRole("driver", "host"), async (req, res) => {
  const rows =
    req.user!.role === "host"
      ? await req.db.listDisputes({ raisedById: req.user!.id, hostId: req.user!.id })
      : await req.db.listDisputes({ raisedById: req.user!.id });
  res.json(rows);
});

router.post("/disputes", requireRole("driver", "host"), async (req, res) => {
  const data = parseBody(createDisputeSchema, req, res);
  if (!data) return;

  const booking = await req.db.getBookingById(data.booking_id);
  if (!booking) {
    res.status(404).json({ error: "Booking not found." });
    return;
  }
  const space = await req.db.getSpaceById(booking.space_id);
  if (booking.driver_id !== req.user!.id && space?.host_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const row = {
    id: `dsp-${randomUUID().slice(0, 8)}`,
    booking_id: booking.id,
    charger_id: booking.charger_id,
    raised_by_id: req.user!.id,
    reason: data.reason,
    description: data.description,
    status: "open" as const,
    inspection_id: data.inspection_id ?? null,
    evidence_url: data.evidence_url ?? null,
    resolution_note: null,
    resolved_by: null,
    created_at: new Date().toISOString(),
    resolved_at: null,
  };
  await req.db.insertDispute(row);
  res.status(201).json(row);
});

router.get("/verification/me", requireAuth, async (req, res) => {
  const list = await req.db.listVerifications({ userId: req.user!.id });
  res.json({
    status: req.user!.verification_status,
    latestRequest: list[0] ?? null,
  });
});

router.post("/verification", requireAuth, async (req, res) => {
  const data = parseBody(createVerificationSchema, req, res);
  if (!data) return;

  const row = {
    id: `ver-${randomUUID().slice(0, 8)}`,
    user_id: req.user!.id,
    document_type: data.document_type,
    last4: data.document_last4,
    document_url: data.document_url,
    status: "pending" as const,
    reviewer_note: null,
    submitted_at: new Date().toISOString(),
    reviewed_at: null,
  };
  await req.db.insertVerification(row);
  await req.db.updateUser(req.user!.id, { verification_status: "pending" });
  res.status(201).json(row);
});

export default router;
