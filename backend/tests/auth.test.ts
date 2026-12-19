import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestApp, type TestHarness } from "./testDb.ts";

const APP_ORIGIN = "http://localhost:5173";
const TEST_GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";
const TEST_GOOGLE_CLIENT_SECRET = "test-google-client-secret";

function extractCookie(res: Response, name: string): string | null {
  const header = res.headers.get("set-cookie");
  if (!header) return null;
  const match = header.match(new RegExp(`${name}=([^;]+)`));
  return match ? `${name}=${match[1]}` : null;
}

describe("Backend Auth API", () => {
  let harness: TestHarness;

  beforeEach(async () => {
    harness = await startTestApp();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await harness.close();
  });

  const apiPost = (
    path: string,
    body: unknown,
    cookie?: string | null,
    headers: Record<string, string> = {},
  ) =>
    harness.fetchApi(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: APP_ORIGIN,
        "X-NXTCharge": "1",
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
    });

  it("registers, fetches /api/me, logs out, and removes the session", async () => {
    const regRes = await apiPost("/api/auth/register", {
      name: "Aarav Sharma",
      role: "driver",
      email: "Aarav@Example.com",
      username: "AaravEV",
      phone: "9876543210",
      password: "StrongPassword123!",
    });
    expect(regRes.status).toBe(201);

    const regBody = (await regRes.json()) as {
      user: { id: string; email: string; username: string; phone: string; role: string };
    };
    expect(regBody.user.email).toBe("aarav@example.com");
    expect(regBody.user.username).toBe("aaravev");
    expect(regBody.user.phone).toBe("+919876543210");
    expect(regBody.user.role).toBe("driver");

    const cookie = extractCookie(regRes, "nxt_session")!;
    expect(cookie).toBeTruthy();

    const meRes = await harness.fetchApi("/api/me", { headers: { Cookie: cookie } });
    expect(((await meRes.json()) as { user: { id: string } | null }).user?.id).toBe(regBody.user.id);

    const logoutRes = await apiPost("/api/auth/logout", {}, cookie);
    expect(logoutRes.status).toBe(200);

    const meAfter = await harness.fetchApi("/api/me", { headers: { Cookie: cookie } });
    expect(await meAfter.json()).toEqual({ user: null });
  });

  it("logs in by email, username, and +91 phone, and rejects duplicate email", async () => {
    await apiPost("/api/auth/register", {
      name: "Meera Host",
      role: "host",
      email: "meera@example.com",
      username: "meera_host",
      phone: "+919811223344",
      password: "HostPassword99!",
    });

    for (const identifier of ["MEERA@example.com", "meera_host", "9811223344"]) {
      const ok = await apiPost("/api/auth/login", { identifier, password: "HostPassword99!" });
      expect(ok.status).toBe(200);
    }

    const dup = await apiPost("/api/auth/register", {
      name: "Dup",
      role: "driver",
      email: "MEERA@example.com",
      password: "PasswordTwo123!",
    });
    expect(dup.status).toBe(409);
  });

  it("enforces CSRF Origin and X-NXTCharge header checks and blocks admin registration", async () => {
    const badOrigin = await harness.fetchApi("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example.com",
        "X-NXTCharge": "1",
      },
      body: JSON.stringify({ identifier: "a@b.com", password: "Password1234" }),
    });
    expect(badOrigin.status).toBe(403);

    const noHeader = await harness.fetchApi("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: APP_ORIGIN },
      body: JSON.stringify({ identifier: "a@b.com", password: "Password1234" }),
    });
    expect(noHeader.status).toBe(403);

    const regAdmin = await apiPost("/api/auth/register", {
      name: "Fake Admin",
      role: "admin",
      email: "fakeadmin@example.com",
      password: "PasswordAdmin123!",
    });
    expect(regAdmin.status).toBe(400);
  });

  it("rejects suspended users, updates +91 phone, and changes password", async () => {
    const reg = await apiPost("/api/auth/register", {
      name: "Kiran Driver",
      role: "driver",
      email: "kiran@example.com",
      password: "OldPassword123!",
    });
    const cookie = extractCookie(reg, "nxt_session")!;

    const patch = await harness.fetchApi("/api/me", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: APP_ORIGIN,
        "X-NXTCharge": "1",
        Cookie: cookie,
      },
      body: JSON.stringify({ phone: "9822334455", role: "host" }),
    });
    expect(patch.status).toBe(200);
    const patchBody = (await patch.json()) as { user: { phone: string; role: string } };
    expect(patchBody.user.phone).toBe("+919822334455");
    expect(patchBody.user.role).toBe("host");

    const pw = await apiPost(
      "/api/auth/change-password",
      { currentPassword: "OldPassword123!", newPassword: "NewPassword999!" },
      cookie,
    );
    expect(pw.status).toBe(200);

    const userRow = await harness.db.getUserByIdentifier("kiran@example.com");
    await harness.db.updateUser(userRow!.id, { suspended: 1 });
    const blocked = await harness.fetchApi("/api/me", { headers: { Cookie: cookie } });
    expect(blocked.status).toBe(403);
  });

  it("verifies Google ID tokens against mocked JWKS and enforces login rate limits", async () => {
    await harness.close();
    harness = await startTestApp({
      googleClientId: TEST_GOOGLE_CLIENT_ID,
      googleClientSecret: TEST_GOOGLE_CLIENT_SECRET,
    });

    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-kid-1";
    jwk.alg = "RS256";
    jwk.use = "sig";

    const realFetch = globalThis.fetch.bind(globalThis);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url === "https://www.googleapis.com/oauth2/v3/certs") {
        return new Response(JSON.stringify({ keys: [jwk] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return realFetch(input, init);
    });

    const idToken = await new SignJWT({
      email: "googleuser@example.com",
      email_verified: true,
      name: "Google Driver",
    })
      .setProtectedHeader({ alg: "RS256", kid: "test-kid-1" })
      .setIssuer("https://accounts.google.com")
      .setAudience(TEST_GOOGLE_CLIENT_ID)
      .setSubject("google-sub-001")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    const tokenRes = await apiPost("/api/auth/google/token", {
      credential: idToken,
      role: "driver",
    });
    expect(tokenRes.status).toBe(200);

    for (let i = 0; i < 10; i++) {
      const r = await apiPost("/api/auth/login", {
        identifier: "ratelimit@example.com",
        password: "WrongPassword123!",
      });
      expect(r.status).toBe(401);
    }
    const blocked = await apiPost("/api/auth/login", {
      identifier: "ratelimit@example.com",
      password: "WrongPassword123!",
    });
    expect(blocked.status).toBe(429);
  });
});
