import type { NextFunction, Request, Response } from "express";

export function rateLimitMiddleware(opts: {
  scope: string;
  windowMs: number;
  max: number;
}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const ip =
      req.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.ip ||
      "local";
    const key = `${opts.scope}:${ip}`;
    const allowed = await req.db.checkAndRecordRateLimit(
      key,
      opts.windowMs,
      opts.max,
    );
    if (!allowed) {
      res.status(429).json({ error: "Too many requests. Please wait a moment." });
      return;
    }
    next();
  };
}
