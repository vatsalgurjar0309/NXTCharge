import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hashPassword } from "../src/lib/password.ts";

const config = z
  .object({
    ADMIN_EMAIL: z.string().trim().email().transform((s) => s.toLowerCase()),
    ADMIN_PASSWORD: z.string().min(14, "ADMIN_PASSWORD must be at least 14 characters.").max(128),
    ADMIN_NAME: z.string().trim().min(2).default("Network administrator"),
  })
  .parse(process.env);

function sqlStr(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

const id = `usr-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
const passwordHash = await hashPassword(config.ADMIN_PASSWORD);
const nowUtc = new Date().toISOString();

const sql = [
  "INSERT INTO users (id, name, email, password_hash, auth_provider, role, verification_status, suspended, created_at)",
  `VALUES (${sqlStr(id)}, ${sqlStr(config.ADMIN_NAME)}, ${sqlStr(config.ADMIN_EMAIL)}, ${sqlStr(passwordHash)}, 'local', 'admin', 'verified', 0, ${sqlStr(nowUtc)})`,
  "ON CONFLICT(email) DO NOTHING;",
].join("\n");

console.log("-- Run this SQL in your Supabase SQL Editor (or local SQLite admin script):");
console.log(sql);
