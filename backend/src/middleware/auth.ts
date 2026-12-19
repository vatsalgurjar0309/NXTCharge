import type { NextFunction, Request, Response } from "express";
import { toSessionUser } from "../db/types.ts";
import { hashToken } from "../lib/crypto.ts";
import type { Role } from "../types.ts";

export const SESSION_COOKIE = "nxt_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function setSessionCookie(res: Response, rawToken: string, appOrigin: string): void {
  const isHttps = appOrigin.startsWith("https://");
  res.cookie(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res: Response, appOrigin: string): void {
  const isHttps = appOrigin.startsWith("https://");
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
  });
}

export async function sessionMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (!token) {
    next();
    return;
  }

  const tokenHash = hashToken(token, req.appConfig.sessionPepper);
  const session = await req.db.getSession(tokenHash);
  if (!session) {
    clearSessionCookie(res, req.appConfig.appOrigin);
    next();
    return;
  }

  if (Date.parse(session.expires_at) <= Date.now()) {
    await req.db.deleteSession(tokenHash);
    clearSessionCookie(res, req.appConfig.appOrigin);
    next();
    return;
  }

  const user = await req.db.getUserById(session.user_id);
  if (!user) {
    await req.db.deleteSession(tokenHash);
    clearSessionCookie(res, req.appConfig.appOrigin);
    next();
    return;
  }

  if (user.suspended) {
    res.status(403).json({ error: "Account suspended." });
    return;
  }

  req.user = toSessionUser(user);
  req.sessionTokenHash = tokenHash;
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden for your account role." });
      return;
    }
    next();
  };
}
