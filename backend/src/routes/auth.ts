import { randomUUID } from "node:crypto";
import { Router } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { toSessionUser, type DbUserRow } from "../db/types.ts";
import {
  hashToken,
  normalizeIndianPhone,
  pkceChallenge,
  randomToken,
  signJsonCookie,
  verifyJsonCookie,
} from "../lib/crypto.ts";
import { hashPassword, verifyPassword } from "../lib/password.ts";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  type ServerlessSessionPayload,
} from "../middleware/auth.ts";
import { parseBody } from "../middleware/errors.ts";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../schemas/api.ts";

const router = Router();
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OAUTH_COOKIE = "nxt_oauth_state";

const googleJwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

async function verifyGoogleIdToken(idToken: string, clientId: string) {
  const { payload } = await jwtVerify(idToken, googleJwks, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
  });
  return payload as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
}

function resolveRequestOrigin(req: import("express").Request): string {
  if (process.env.VERCEL) {
    const host = req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host")?.trim();
    if (host) {
      const proto = req.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.protocol || "https";
      return `${proto}://${host}`;
    }
  }
  return req.appConfig.appOrigin;
}

function resolveGoogleRedirectUri(req: import("express").Request, origin: string): string {
  if (process.env.VERCEL && !process.env.GOOGLE_REDIRECT_URI) {
    return `${origin.replace(/\/$/, "")}/api/auth/google/callback`;
  }
  return req.appConfig.googleRedirectUri;
}

async function issueSession(
  req: import("express").Request,
  res: import("express").Response,
  user: DbUserRow,
) {
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  const raw =
    process.env.VERCEL && req.db.mode === "sqlite"
      ? signJsonCookie<ServerlessSessionPayload>(
          {
            uid: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            auth_provider: user.auth_provider,
            city: user.city,
            exp: expiresAtMs,
            jti: randomToken(16),
          },
          req.appConfig.sessionPepper,
        )
      : randomToken(32);
  const tokenHash = hashToken(raw, req.appConfig.sessionPepper);
  const expiresAt = new Date(expiresAtMs).toISOString();
  await req.db.createSession(tokenHash, user.id, expiresAt);
  setSessionCookie(res, raw, resolveRequestOrigin(req));
}

router.get("/me", (req, res) => {
  res.json({ user: req.user });
});

router.patch("/me", requireAuth, async (req, res) => {
  const data = parseBody(updateProfileSchema, req, res);
  if (!data) return;

  if (data.role && req.user!.role === "admin") {
    res.status(403).json({ error: "Admin accounts cannot switch roles." });
    return;
  }

  let normalizedPhone: string | undefined;
  if (data.phone !== undefined) {
    const p = normalizeIndianPhone(data.phone);
    if (!p) {
      res.status(400).json({ error: "Enter a valid Indian +91 mobile number." });
      return;
    }
    const conflict = await req.db.findConflictingUser({
      phone: p,
      excludeId: req.user!.id,
    });
    if (conflict) {
      res.status(409).json({ error: "Phone number already in use." });
      return;
    }
    normalizedPhone = p;
  }

  const updated = await req.db.updateUser(req.user!.id, {
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
    ...(data.avatar_url !== undefined ? { avatar_url: data.avatar_url } : {}),
    ...(data.role !== undefined ? { role: data.role } : {}),
    ...(data.city !== undefined ? { city: data.city } : {}),
  });

  if (!updated) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  if (process.env.VERCEL && req.db.mode === "sqlite") {
    await issueSession(req, res, updated);
  }
  res.json({ user: toSessionUser(updated) });
});

router.delete("/me", requireAuth, async (req, res) => {
  const body = parseBody(z.object({ password: z.string().min(1).optional() }), req, res);
  if (!body) return;

  const user = await req.db.getUserById(req.user!.id);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  if (user.auth_provider === "local") {
    if (!body.password || !(await verifyPassword(body.password, user.password_hash))) {
      res.status(401).json({ error: "Password verification failed." });
      return;
    }
  }

  const bookings = await req.db.listBookings({ driverId: user.id });
  if (bookings.some((b) => b.status === "charging")) {
    res.status(409).json({ error: "Cannot delete account during an active charging session." });
    return;
  }

  await req.db.deleteUser(user.id);
  clearSessionCookie(res, resolveRequestOrigin(req));
  res.json({ ok: true });
});

router.get("/auth/providers", (req, res) => {
  const enabled = Boolean(req.appConfig.googleClientId && req.appConfig.googleClientSecret);
  res.json({
    google: enabled,
    googleClientId: enabled ? req.appConfig.googleClientId : null,
  });
});

async function handleGoogleStart(req: import("express").Request, res: import("express").Response) {
  const origin = resolveRequestOrigin(req);
  const rawRole = (req.query.role ?? req.body?.role ?? "driver") as string;
  const parsed = z.enum(["driver", "host"]).safeParse(rawRole);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid account role." });
    return;
  }
  if (!req.appConfig.googleClientId || !req.appConfig.googleClientSecret) {
    res.redirect(`${origin}/login?auth_error=oauth_failed`);
    return;
  }

  const state = randomToken(24);
  const verifier = randomToken(32);
  const expiresAtMs = Date.now() + 10 * 60_000;
  const expiresAt = new Date(expiresAtMs).toISOString();
  await req.db.saveOauthState(state, parsed.data, verifier, expiresAt);

  res.cookie(
    OAUTH_COOKIE,
    signJsonCookie(
      { state, role: parsed.data, verifier, exp: expiresAtMs },
      req.appConfig.sessionPepper,
    ),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 10 * 60_000,
    },
  );

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", req.appConfig.googleClientId);
  url.searchParams.set("redirect_uri", resolveGoogleRedirectUri(req, origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", pkceChallenge(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  res.redirect(302, url.toString());
}

router.get("/auth/google", handleGoogleStart);
router.post("/auth/google", handleGoogleStart);

async function upsertGoogleUser(
  req: import("express").Request,
  payload: { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string },
  requestedRole: "driver" | "host",
): Promise<{ user?: DbUserRow; errorCode?: string; status?: number }> {
  if (!payload.email || payload.email_verified !== true || !payload.sub) {
    return { errorCode: "email_unverified", status: 401 };
  }

  const email = payload.email.toLowerCase();
  let user = await req.db.getUserByGoogleId(payload.sub);
  if (!user) {
    const byEmail = await req.db.getUserByIdentifier(email);
    if (byEmail) {
      user =
        (await req.db.updateUser(byEmail.id, {
          google_id: payload.sub,
          avatar_url: byEmail.avatar_url ?? payload.picture ?? null,
        })) ?? byEmail;
    }
  }

  if (!user) {
    const id = `usr-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    user = {
      id,
      name: payload.name || email.split("@")[0],
      email,
      username: null,
      phone: null,
      password_hash: null,
      google_id: payload.sub,
      avatar_url: payload.picture ?? null,
      auth_provider: "google",
      role: requestedRole,
      verification_status: "unverified",
      suspended: 0,
      city: "Indore",
      created_at: new Date().toISOString(),
    };
    await req.db.insertUser(user);
  }

  if (user.suspended) {
    return { errorCode: "account_suspended", status: 403 };
  }
  return { user };
}

router.get("/auth/google/callback", async (req, res) => {
  const origin = resolveRequestOrigin(req);
  const redirectUri = resolveGoogleRedirectUri(req, origin);
  if (req.query.error) {
    res.redirect(`${origin}/login?auth_error=access_denied`);
    return;
  }

  const state = String(req.query.state || "");
  const code = String(req.query.code || "");
  const rawCookie = String(req.cookies?.[OAUTH_COOKIE] || "");
  res.clearCookie(OAUTH_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
  });

  const verifiedCookie = verifyJsonCookie<{
    state: string;
    role: "driver" | "host";
    verifier: string;
    exp: number;
  }>(rawCookie, req.appConfig.sessionPepper);
  if (
    !state ||
    !code ||
    !verifiedCookie ||
    verifiedCookie.state !== state ||
    verifiedCookie.exp <= Date.now()
  ) {
    res.redirect(`${origin}/login?auth_error=invalid_state`);
    return;
  }

  let saved = await req.db.consumeOauthState(state);
  if (!saved && process.env.VERCEL && req.db.mode === "sqlite") {
    saved = {
      role: verifiedCookie.role,
      verifier: verifiedCookie.verifier,
      expires_at: new Date(verifiedCookie.exp).toISOString(),
    };
  }
  if (!saved || Date.parse(saved.expires_at) <= Date.now()) {
    res.redirect(`${origin}/login?auth_error=invalid_state`);
    return;
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: req.appConfig.googleClientId,
        client_secret: req.appConfig.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: saved.verifier,
      }),
    });
    if (!tokenRes.ok) {
      const detail = await tokenRes.text().catch(() => "");
      console.error("[oauth] token exchange failed:", tokenRes.status, detail.slice(0, 300));
      res.redirect(`${origin}/login?auth_error=oauth_failed`);
      return;
    }
    const tokenJson = (await tokenRes.json()) as { id_token?: string };
    if (!tokenJson.id_token) {
      console.error("[oauth] token response missing id_token");
      res.redirect(`${origin}/login?auth_error=oauth_failed`);
      return;
    }
    const payload = await verifyGoogleIdToken(tokenJson.id_token, req.appConfig.googleClientId);
    const result = await upsertGoogleUser(req, payload, saved.role);
    if (!result.user) {
      res.redirect(`${origin}/login?auth_error=${result.errorCode || "oauth_failed"}`);
      return;
    }
    await issueSession(req, res, result.user);
    if (!result.user.phone) {
      res.redirect(302, `${origin}/complete-profile`);
      return;
    }
    const target = result.user.role === "host" ? "/host" : result.user.role === "admin" ? "/admin" : "/driver/discover";
    res.redirect(302, `${origin}${target}`);
  } catch (err) {
    console.error("[oauth] callback error:", err instanceof Error ? err.message : String(err));
    res.redirect(`${origin}/login?auth_error=oauth_failed`);
  }
});

router.post("/auth/google/token", async (req, res) => {
  const body = parseBody(
    z.object({
      credential: z.string().min(1),
      role: z.enum(["driver", "host"]).optional(),
    }),
    req,
    res,
  );
  if (!body) return;
  if (!req.appConfig.googleClientId) {
    res.status(400).json({ error: "Google Sign-In is not configured." });
    return;
  }

  try {
    const payload = await verifyGoogleIdToken(body.credential, req.appConfig.googleClientId);
    const result = await upsertGoogleUser(req, payload, body.role ?? "driver");
    if (!result.user) {
      res.status(result.status ?? 401).json({ error: "Google verification failed." });
      return;
    }
    await issueSession(req, res, result.user);
    res.json({ user: toSessionUser(result.user) });
  } catch {
    res.status(401).json({ error: "Invalid Google ID token." });
  }
});

router.post("/auth/register", async (req, res) => {
  const data = parseBody(registerSchema, req, res);
  if (!data) return;

  const email = data.email ? data.email.toLowerCase() : null;
  const username = data.username ? data.username.toLowerCase() : null;
  let phone: string | null = null;
  if (data.phone) {
    phone = normalizeIndianPhone(data.phone) ?? data.phone;
  }

  const conflict = await req.db.findConflictingUser({ email, username, phone });
  if (conflict) {
    res.status(409).json({ error: "An account with those credentials already exists." });
    return;
  }

  const id = `usr-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const passwordHash = await hashPassword(data.password);
  const user: DbUserRow = {
    id,
    name: data.name,
    email,
    username,
    phone,
    password_hash: passwordHash,
    google_id: null,
    avatar_url: null,
    auth_provider: "local",
    role: data.role,
    verification_status: "unverified",
    suspended: 0,
    city: data.city ?? "Indore",
    created_at: new Date().toISOString(),
  };
  await req.db.insertUser(user);
  await issueSession(req, res, user);
  res.status(201).json({ user: toSessionUser(user) });
});

router.post(
  "/auth/login",
  async (req, res) => {
    const data = parseBody(loginSchema, req, res);
    if (!data) return;

    const rawId = (data.identifier || data.email || data.username || data.phone || "").trim();
    const ip = req.get("x-forwarded-for")?.split(",")[0]?.trim() || req.ip || "local";
    const rlKey = `login:${ip}:${rawId.toLowerCase()}`;

    const normalizedPhone = normalizeIndianPhone(rawId);
    const user =
      (await req.db.getUserByIdentifier(rawId)) ??
      (normalizedPhone ? await req.db.getUserByIdentifier(normalizedPhone) : null);

    if (!user || !(await verifyPassword(data.password, user.password_hash))) {
      const allowed = await req.db.checkAndRecordRateLimit(rlKey, 15 * 60_000, 10);
      if (!allowed) {
        res.status(429).json({ error: "Too many login attempts. Please wait 15 minutes." });
        return;
      }
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    if (user.suspended) {
      res.status(403).json({ error: "Account suspended." });
      return;
    }

    await issueSession(req, res, user);
    res.json({ user: toSessionUser(user) });
  },
);

router.post("/auth/change-password", requireAuth, async (req, res) => {
  const data = parseBody(changePasswordSchema, req, res);
  if (!data) return;

  const user = await req.db.getUserById(req.user!.id);
  if (!user || user.auth_provider !== "local") {
    res.status(400).json({ error: "Password changes apply only to local accounts." });
    return;
  }

  if (!(await verifyPassword(data.currentPassword, user.password_hash))) {
    res.status(401).json({ error: "Current password is incorrect." });
    return;
  }

  const newHash = await hashPassword(data.newPassword);
  await req.db.updateUser(user.id, { password_hash: newHash });
  res.json({ ok: true });
});

router.post("/auth/logout", requireAuth, async (req, res) => {
  if (req.sessionTokenHash) {
    await req.db.deleteSession(req.sessionTokenHash);
  }
  clearSessionCookie(res, resolveRequestOrigin(req));
  res.json({ ok: true });
});

export default router;
