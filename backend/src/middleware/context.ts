import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { DbClient } from "../db/types.ts";
import type { AppConfig, SessionUser } from "../types.ts";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      db: DbClient;
      appConfig: AppConfig;
      user: SessionUser | null;
      sessionTokenHash: string | null;
    }
  }
}

export function createContextMiddleware(db: DbClient, config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestId = randomUUID();
    req.requestId = requestId;
    req.db = db;
    req.appConfig = config;
    req.user = null;
    req.sessionTokenHash = null;

    res.setHeader("X-Request-Id", requestId);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  };
}
