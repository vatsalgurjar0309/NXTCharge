import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { runHelpAssistant } from "../lib/ai.ts";
import { requireAuth } from "../middleware/auth.ts";
import { parseBody } from "../middleware/errors.ts";
import { assistantSchema, supportTicketSchema } from "../schemas/api.ts";

const router = Router();
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadPurposeSchema = z.enum([
  "inspection_before",
  "inspection_after",
  "dispute_evidence",
  "kyc_demo",
  "space_photo",
  "avatar",
]);

router.get("/notifications", requireAuth, async (req, res) => {
  res.json(await req.db.listNotifications(req.user!.id));
});

router.post("/notifications/:id/read", requireAuth, async (req, res) => {
  const n = await req.db.getNotificationById(String(req.params.id));
  if (!n) {
    res.status(404).json({ error: "Notification not found." });
    return;
  }
  if (n.user_id !== req.user!.id) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }
  await req.db.markNotificationRead(n.id);
  res.json({ ok: true });
});

router.get("/impact", requireAuth, async (req, res) => {
  const [bookings, sessions, spaces] = await Promise.all([
    req.db.listBookings({ driverId: req.user!.id }),
    req.db.listChargingSessions(),
    req.db.listSpaces({ approvedOnly: true }),
  ]);

  const myBookingIds = new Set(bookings.map((b) => b.id));
  const mySessions = sessions.filter((s) => myBookingIds.has(s.booking_id));
  const meteredKwh = mySessions
    .filter((s) => s.source === "metered")
    .reduce((sum, s) => sum + s.energy_kwh, 0);
  const simulatedKwh = mySessions
    .filter((s) => s.source === "simulated")
    .reduce((sum, s) => sum + s.energy_kwh, 0);
  const totalKwh = Math.round((meteredKwh + simulatedKwh) * 10) / 10;

  res.json({
    completedSessions: bookings.filter((b) => b.status === "completed").length,
    totalKwh,
    meteredKwh: Math.round(meteredKwh * 10) / 10,
    simulatedKwh: Math.round(simulatedKwh * 10) / 10,
    activeHubs: spaces.length,
    solarShareNote:
      "Solar share and kWh figures marked simulated are demo estimates until hardware smart meters are connected.",
    sdgAlignment: [
      { code: "SDG 7", title: "Affordable & Clean Energy", status: "Solar-tagged residential bays" },
      { code: "SDG 9", title: "Industry, Innovation & Infrastructure", status: "Distributed home charging network" },
      { code: "SDG 11", title: "Sustainable Cities & Communities", status: "Neighborhood EV access" },
      { code: "SDG 13", title: "Climate Action", status: "Supports EV mobility adoption" },
    ],
  });
});

router.post("/uploads", requireAuth, upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: "No image file provided." });
    return;
  }
  if (!ALLOWED_MIME.has(file.mimetype)) {
    res.status(400).json({ error: "Only JPEG, PNG, and WebP images are supported." });
    return;
  }

  const parsedPurpose = uploadPurposeSchema.safeParse(req.body?.purpose);
  if (!parsedPurpose.success) {
    res.status(400).json({ error: "Invalid upload purpose." });
    return;
  }

  const id = `fil-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const ext = file.mimetype.split("/")[1] || "png";
  const storageKey = `${parsedPurpose.data}/${req.user!.id}/${id}.${ext}`;
  await req.db.saveFile(
    {
      id,
      owner_id: req.user!.id,
      purpose: parsedPurpose.data,
      storage_key: storageKey,
      mime: file.mimetype,
      size: file.size,
      created_at: new Date().toISOString(),
    },
    file.buffer,
  );

  res.status(201).json({ id, url: `/api/files/${id}` });
});

router.get("/files/:id", async (req, res) => {
  const loaded = await req.db.getFile(String(req.params.id));
  if (!loaded) {
    res.status(404).json({ error: "File not found." });
    return;
  }

  const isPublic =
    loaded.meta.purpose === "space_photo" || loaded.meta.purpose === "avatar";
  if (!isPublic) {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (req.user.role !== "admin" && loaded.meta.owner_id !== req.user.id) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
  }

  res.setHeader("Content-Type", loaded.meta.mime);
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.send(loaded.bytes);
});

router.post("/assistant", async (req, res) => {
  const data = parseBody(assistantSchema, req, res);
  if (!data) return;
  const reply = await runHelpAssistant(req.appConfig, data);
  res.json(reply);
});

router.post("/support", async (req, res) => {
  const data = parseBody(supportTicketSchema, req, res);
  if (!data) return;

  const ticket = {
    id: `tkt-${randomUUID().slice(0, 8)}`,
    name: data.name,
    email: data.email,
    topic: data.topic,
    message: data.message,
    status: "received",
    created_at: new Date().toISOString(),
  };
  await req.db.insertSupportTicket(ticket);
  res.status(201).json(ticket);
});

export default router;
