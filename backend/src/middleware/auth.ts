import type { NextFunction, Request, Response } from "express";
import { toSessionUser, type DbUserRow } from "../db/types.ts";
import { hashToken, verifyJsonCookie } from "../lib/crypto.ts";
import type { Role } from "../types.ts";

export interface ServerlessSessionPayload {
  uid: string;
  name: string;
  email: string | null;
  role: Role;
  auth_provider: "local" | "google";
  city: string;
  exp: number;
  jti: string;
}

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
    // Vercel serverless /tmp SQLite fallback isn't shared across containers;
    // verify signed cookie fallback so sessions survive container switches until Supabase is active.
    if (process.env.VERCEL && req.db.mode === "sqlite") {
      const signed = verifyJsonCookie<ServerlessSessionPayload>(token, req.appConfig.sessionPepper);
      if (signed && signed.exp > Date.now()) {
        let user = await req.db.getUserById(signed.uid);
        if (!user) {
          const stub: DbUserRow = {
            id: signed.uid,
            name: signed.name,
            email: signed.email,
            username: null,
            phone: null,
            password_hash: null,
            google_id: null,
            avatar_url: null,
            auth_provider: signed.auth_provider,
            role: signed.role,
            verification_status: "unverified",
            suspended: 0,
            city: signed.city || "Indore",
            created_at: new Date().toISOString(),
          };
          try {
            await req.db.insertUser(stub);
            user = stub;
          } catch {
            user = await req.db.getUserById(signed.uid);
          }
        }
        if (user && !user.suspended) {
          req.user = toSessionUser(user);
          req.sessionTokenHash = tokenHash;
          next();
          return;
        }
      }
    }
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
