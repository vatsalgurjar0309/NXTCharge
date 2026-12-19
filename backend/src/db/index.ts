import type { AppConfig } from "../types.ts";
import { seedDemoData } from "./seedData.ts";
import { SqliteStore } from "./sqliteStore.ts";
import { SupabaseStore } from "./supabaseStore.ts";
import type { DbClient } from "./types.ts";

export type { DbClient } from "./types.ts";

export async function createDb(
  config: AppConfig,
  opts: { memory?: boolean; seed?: boolean } = {},
): Promise<DbClient> {
  const hasSupabaseCreds =
    !opts.memory && Boolean(config.supabaseUrl && config.supabaseServiceRoleKey);

  if (hasSupabaseCreds) {
    if (config.supabaseServiceRoleKey.startsWith("sb_publishable_")) {
      console.warn(
        "[db] WARNING: SUPABASE_SERVICE_ROLE_KEY is set to a publishable key (sb_publishable_...), which is blocked by Supabase Row-Level Security. Replace it in .env with your Secret / service_role key. Falling back to local SQLite so the app stays operational.",
      );
    } else {
      try {
        const sbDb = new SupabaseStore(
          config.supabaseUrl,
          config.supabaseServiceRoleKey,
          config.supabaseStorageBucket,
        );
        await sbDb.init();
        if (opts.seed !== false) {
          await seedDemoData(sbDb);
        }
        return sbDb;
      } catch (err) {
        console.warn(
          `[db] Supabase connection/seed failed (${err instanceof Error ? err.message : String(err)}). Falling back to local SQLite.`,
        );
      }
    }
  }

  const sqlite = new SqliteStore(opts.memory ? ":memory:" : config.localDbPath);
  await sqlite.init();
  if (opts.seed !== false) {
    await seedDemoData(sqlite);
  }
  return sqlite;
}
