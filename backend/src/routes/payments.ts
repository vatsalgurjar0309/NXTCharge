import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth.ts";
import { parseBody } from "../middleware/errors.ts";
import { demoPaymentIntentSchema } from "../schemas/api.ts";

const router = Router();

router.get("/payments", requireAuth, async (req, res) => {
  const list =
    req.user!.role === "admin"
      ? await req.db.listPayments()
      : req.user!.role === "host"
        ? await req.db.listPayments({ hostId: req.user!.id })
        : await req.db.listPayments({ userId: req.user!.id });
  res.json(list.map((p) => ({ ...p, demo: true })));
});

router.get("/payments/booking/:bookingId", requireAuth, async (req, res) => {
  const booking = await req.db.getBookingById(String(req.params.bookingId));
  if (!booking) {
    res.status(404).json({ error: "Booking not found." });
    return;
  }
  const space = await req.db.getSpaceById(booking.space_id);
  const allowed =
    req.user!.role === "admin" ||
    booking.driver_id === req.user!.id ||
    space?.host_id === req.user!.id;
  if (!allowed) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  const payment = await req.db.getPaymentByBooking(booking.id);
  res.json(payment ? { ...payment, demo: true } : null);
});

router.post("/payments/demo/intent", requireRole("driver"), async (req, res) => {
  const data = parseBody(demoPaymentIntentSchema, req, res);
  if (!data) return;

  const booking = await req.db.getBookingById(data.booking_id);
  if (!booking) {
    res.status(404).json({ error: "Booking not found." });
    return;
  }
  if (booking.driver_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  const space = await req.db.getSpaceById(booking.space_id);
  if (!space) {
    res.status(404).json({ error: "Space not found." });
    return;
  }

  const fee = Math.round(data.amount_paise * 0.1);
  const payout = data.amount_paise - fee;
  const payment = {
    id: `pay-${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    booking_id: booking.id,
    user_id: req.user!.id,
    host_id: space.host_id,
    amount_paise: data.amount_paise,
    platform_fee_paise: fee,
    host_payout_paise: payout,
    currency: "INR",
    method: data.method,
    upi_id: data.upi_id ?? null,
    status: "pending" as const,
    demo: 1,
    reference: `CG-DEMO-${randomUUID().slice(0, 6).toUpperCase()}`,
    created_at: new Date().toISOString(),
    settled_at: null,
  };
  await req.db.insertPayment(payment);
  res.status(201).json({ ...payment, demo: true });
});

router.post("/payments/demo/:id/confirm", requireAuth, async (req, res) => {
  const payment = await req.db.getPaymentById(String(req.params.id));
  if (!payment) {
    res.status(404).json({ error: "Payment not found." });
    return;
  }
  if (payment.user_id !== req.user!.id && req.user!.role !== "admin") {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  const body = parseBody(
    z.object({ upi_id: z.string().optional(), simulate_failure: z.boolean().optional() }),
    req,
    res,
  );
  if (!body) return;

  const status = body.simulate_failure ? "failed" : "captured";
  const updated = await req.db.updatePayment(payment.id, {
    status,
    upi_id: body.upi_id ?? payment.upi_id,
    settled_at: status === "captured" ? new Date().toISOString() : null,
  });
  res.json({ ...updated, demo: true });
});

router.post("/payments/demo/:id/refund", requireAuth, async (req, res) => {
  const payment = await req.db.getPaymentById(String(req.params.id));
  if (!payment) {
    res.status(404).json({ error: "Payment not found." });
    return;
  }
  const allowed =
    req.user!.role === "admin" ||
    payment.user_id === req.user!.id ||
    payment.host_id === req.user!.id;
  if (!allowed) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const updated = await req.db.updatePayment(payment.id, {
    status: "refunded",
    settled_at: new Date().toISOString(),
  });
  res.json({ ...updated, demo: true });
});

export default router;
