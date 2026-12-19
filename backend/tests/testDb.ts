import http from "node:http";
import type { Express } from "express";
import { createApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";
import { SqliteStore } from "../src/db/sqliteStore.ts";
import type { AppConfig } from "../src/types.ts";

export interface TestHarness {
  db: SqliteStore;
  config: AppConfig;
  baseUrl: string;
  fetchApi: (path: string, init?: RequestInit) => Promise<Response>;
  close: () => Promise<void>;
}

export async function startTestApp(overrides: Partial<AppConfig> = {}): Promise<TestHarness> {
  const db = new SqliteStore(":memory:");
  await db.init();
  const config = loadConfig({
    appOrigin: "http://localhost:5173",
    sessionPepper: "test-pepper-secret",
    ...overrides,
  });
  const app: Express = createApp(db, config);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Failed to bind test server");
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    db,
    config,
    baseUrl,
    fetchApi: (path, init) => fetch(`${baseUrl}${path}`, { redirect: "manual", ...init }),
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.close();
    },
  };
}
