import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type { AppConfig } from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, "../../.env");
dotenv.config({ path: rootEnv });

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const inferredVercelOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "";
  const appOrigin =
    overrides.appOrigin ?? (process.env.APP_ORIGIN || inferredVercelOrigin || "http://localhost:5173");
  const defaultLocalDb = process.env.VERCEL
    ? "/tmp/nxtcharge-local.db"
    : path.resolve(__dirname, "..", "..", "./data/chargeghar-local.db");
  const resolvedLocalDb = process.env.LOCAL_DB_PATH
    ? path.resolve(__dirname, "..", "..", process.env.LOCAL_DB_PATH)
    : defaultLocalDb;
  return {
    port: overrides.port ?? Number(process.env.PORT || 3001),
    appOrigin,
    supabaseUrl: overrides.supabaseUrl ?? process.env.SUPABASE_URL ?? "",
    supabaseServiceRoleKey:
      overrides.supabaseServiceRoleKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    supabaseStorageBucket:
      overrides.supabaseStorageBucket ??
      process.env.SUPABASE_STORAGE_BUCKET ??
      "nxtcharge-files",
    sessionPepper:
      overrides.sessionPepper ??
      process.env.SESSION_PEPPER ??
      "dev-only-change-before-deploy-32chars",
    localDbPath: overrides.localDbPath ?? resolvedLocalDb,
    googleClientId: overrides.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: overrides.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? "",
    googleRedirectUri:
      overrides.googleRedirectUri ??
      process.env.GOOGLE_REDIRECT_URI ??
      `${appOrigin.replace(/\/$/, "")}/api/auth/google/callback`,
    groqApiKey: overrides.groqApiKey ?? process.env.GROQ_API_KEY ?? "",
    groqModel: overrides.groqModel ?? process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile",
    geminiApiKey: overrides.geminiApiKey ?? process.env.GEMINI_API_KEY ?? "",
    geminiModel: overrides.geminiModel ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
    googleMapsApiKey: overrides.googleMapsApiKey ?? process.env.GOOGLE_MAPS_API_KEY ?? "",
  };
}
