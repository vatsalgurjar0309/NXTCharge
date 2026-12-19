import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestApp, type TestHarness } from "./testDb.ts";

interface HealthResponse {
  ok: boolean;
  service: string;
  time: string;
  db: string;
}

describe("GET /api/health", () => {
  let harness: TestHarness;

  beforeAll(async () => {
    harness = await startTestApp();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("returns 200 with DB status, security headers, and request id", async () => {
    const res = await harness.fetchApi("/api/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("x-request-id")).toBeTruthy();

    const body = (await res.json()) as HealthResponse;
    expect(body.ok).toBe(true);
    expect(body.service).toBe("nxtcharge-api");
    expect(body.db).toBe("ok");
    expect(() => new Date(body.time).toISOString()).not.toThrow();
  });

  it("returns geo search suggestions and reverse-geocoded location", async () => {
    const searchRes = await harness.fetchApi("/api/geo/search?q=Indore");
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as { suggestions: Array<{ city: string }> };
    expect(searchBody.suggestions.length).toBeGreaterThan(0);

    const revRes = await harness.fetchApi("/api/geo/reverse?lat=22.7533&lng=75.8937");
    expect(revRes.status).toBe(200);
    const revBody = (await revRes.json()) as { city: string; address: string };
    expect(revBody.city).toBeTruthy();
    expect(revBody.address).toBeTruthy();
  });
});
