import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import express from "express";
import type { DbClient } from "./db/types.ts";
import { sessionMiddleware } from "./middleware/auth.ts";
import { createContextMiddleware } from "./middleware/context.ts";
import { csrfMiddleware } from "./middleware/csrf.ts";
import { errorHandler, notFoundHandler } from "./middleware/errors.ts";
import { rateLimitMiddleware } from "./middleware/rateLimit.ts";
import adminRoutes from "./routes/admin.ts";
import authRoutes from "./routes/auth.ts";
import bookingRoutes from "./routes/bookings.ts";
import communityRoutes from "./routes/community.ts";
import enquiryRoutes from "./routes/enquiries.ts";
import extrasRoutes from "./routes/extras.ts";
import geoRoutes from "./routes/geo.ts";
import healthRoutes from "./routes/health.ts";
import paymentRoutes from "./routes/payments.ts";
import spaceRoutes from "./routes/spaces.ts";
import vehicleRoutes from "./routes/vehicles.ts";
import type { AppConfig } from "./types.ts";

export function createApp(
  db: DbClient,
  config: AppConfig,
  opts: { serveStatic?: boolean } = {},
) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(createContextMiddleware(db, config));

  app.use(
    "/api",
    rateLimitMiddleware({ scope: "api", windowMs: 60_000, max: 600 }),
  );
  app.use("/api", csrfMiddleware);
  app.use("/api", sessionMiddleware);

  app.use("/api", healthRoutes);
  app.use("/api", authRoutes);
  app.use("/api", vehicleRoutes);
  app.use("/api", spaceRoutes);
  app.use("/api", enquiryRoutes);
  app.use("/api", bookingRoutes);
  app.use("/api", paymentRoutes);
  app.use("/api", communityRoutes);
  app.use("/api", adminRoutes);
  app.use("/api", geoRoutes);
  app.use("/api", extrasRoutes);

  app.use("/api", notFoundHandler);

  if (opts.serveStatic) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const distDir = path.resolve(__dirname, "../../frontend/dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/{*path}", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.use(errorHandler);
  return app;
}
