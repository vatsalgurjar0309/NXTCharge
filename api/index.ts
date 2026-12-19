import type { IncomingMessage, ServerResponse } from "node:http";
import type { Express } from "express";
import { createApp } from "../backend/src/app.ts";
import { loadConfig } from "../backend/src/config.ts";
import { createDb } from "../backend/src/db/index.ts";

let appPromise: Promise<Express> | null = null;

function getApp(): Promise<Express> {
  if (!appPromise) {
    appPromise = (async () => {
      const config = loadConfig();
      const db = await createDb(config);
      return createApp(db, config, { serveStatic: false });
    })().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getApp();
  return app(req as Parameters<Express>[0], res as Parameters<Express>[1]);
}
