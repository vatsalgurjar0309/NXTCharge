import type { NextFunction, Request, Response } from "express";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function csrfMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!MUTATING.has(req.method.toUpperCase())) {
    next();
    return;
  }

  // OAuth browser form redirect may omit custom header
  if (req.path === "/auth/google" || req.path === "/auth/google/callback") {
    next();
    return;
  }

  const origin = req.get("origin");
  const host = req.get("x-forwarded-host") || req.get("host");
  const proto = req.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.protocol || "https";
  const sameHostOrigin = host ? `${proto}://${host}` : "";
  if (origin && origin !== req.appConfig.appOrigin && origin !== sameHostOrigin) {
    res.status(403).json({ error: "Invalid request origin." });
    return;
  }

  if (req.get("x-nxtcharge") !== "1") {
    res.status(403).json({ error: "Missing CSRF header." });
    return;
  }

  next();
}
