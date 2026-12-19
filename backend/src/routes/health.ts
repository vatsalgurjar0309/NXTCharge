import { Router } from "express";

const router = Router();

router.get("/health", async (req, res) => {
  await req.db.countUsers();
  res.json({
    ok: true,
    service: "nxtcharge-api",
    dbMode: req.db.mode,
    db: "ok",
    time: new Date().toISOString(),
  });
});

export default router;
