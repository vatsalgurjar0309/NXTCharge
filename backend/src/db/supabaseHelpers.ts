import type { SupabaseClient } from "@supabase/supabase-js";
import type { DbSpaceRow } from "../lib/spaceSerializer.ts";
import type { DbInspectionRow, DbReviewRow } from "./types.ts";

export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase error: ${res.error.message}`);
  return res.data as T;
}

export function mustMaybe<T>(res: { data: T | null; error: { message: string } | null }): T | null {
  if (res.error) throw new Error(`Supabase error: ${res.error.message}`);
  return res.data;
}

export function toJsonString(v: unknown, fallback = "[]"): string {
  if (typeof v === "string") return v;
  if (v === undefined || v === null) return fallback;
  return JSON.stringify(v);
}

export function parseJsonVal<T>(v: unknown, fallback: T): T {
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return (v as T) ?? fallback;
}

export function normalizeSpaceRow(raw: Record<string, unknown>): DbSpaceRow {
  return {
    ...(raw as unknown as DbSpaceRow),
    amenities: toJsonString(raw.amenities, "[]"),
    photos: toJsonString(raw.photos, "[]"),
    availability: toJsonString(raw.availability, "{}"),
  };
}

export function normalizeReviewRow(raw: Record<string, unknown>): DbReviewRow {
  return {
    ...(raw as unknown as DbReviewRow),
    tags: toJsonString(raw.tags, "[]"),
  };
}

export function normalizeInspectionRow(raw: Record<string, unknown>): DbInspectionRow {
  return {
    ...(raw as unknown as DbInspectionRow),
    issues: toJsonString(raw.issues, "[]"),
  };
}

export async function ensureStorageBucket(client: SupabaseClient, bucket: string): Promise<boolean> {
  const { data } = await client.storage.getBucket(bucket);
  if (data) return true;
  const created = await client.storage.createBucket(bucket, {
    public: false,
    fileSizeLimit: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  });
  if (created.error) {
    console.warn(
      `[storage] Could not auto-create Supabase bucket "${bucket}" (${created.error.message}). Local file fallback remains active.`,
    );
    return false;
  }
  return true;
}
