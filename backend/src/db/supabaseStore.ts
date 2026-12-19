import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DbChargerRow, DbSpaceRow } from "../lib/spaceSerializer.ts";
import type { BookingStatus, Role, SpaceStatus, VerificationStatus } from "../types.ts";
import {
  ensureStorageBucket,
  must,
  mustMaybe,
  normalizeInspectionRow,
  normalizeReviewRow,
  normalizeSpaceRow,
  parseJsonVal,
} from "./supabaseHelpers.ts";
import type {
  DbAuditRow,
  DbBookingRow,
  DbChargingSessionRow,
  DbClient,
  DbDisputeRow,
  DbFileRow,
  DbInspectionRow,
  DbNotificationRow,
  DbPaymentRow,
  DbReviewRow,
  DbSetupEnquiryRow,
  DbSupportTicketRow,
  DbUserRow,
  DbVehicleRow,
  DbVerificationRow,
} from "./types.ts";

export class SupabaseStore implements DbClient {
  readonly mode = "supabase" as const;
  private sb: SupabaseClient;
  private fallbackDir: string;

  constructor(
    supabaseUrl: string,
    serviceRoleKey: string,
    private bucket: string,
  ) {
    this.sb = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    this.fallbackDir = process.env.VERCEL
      ? "/tmp/nxtcharge-uploads"
      : path.resolve(process.cwd(), "data/uploads");
    fs.mkdirSync(this.fallbackDir, { recursive: true });
  }

  async init(): Promise<void> {
    const { error } = await this.sb.from("users").select("id").limit(1);
    if (error) {
      throw new Error(
        `Supabase schema check failed (${error.message}). Run backend/supabase/migrations/0001_init.sql in your Supabase SQL editor.`,
      );
    }
    await ensureStorageBucket(this.sb, this.bucket);
  }

  async close(): Promise<void> {}

  async countUsers(): Promise<number> {
    const { count, error } = await this.sb.from("users").select("id", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  async getUserById(id: string): Promise<DbUserRow | null> {
    return mustMaybe<DbUserRow>(await this.sb.from("users").select("*").eq("id", id).maybeSingle());
  }

  async getUserByIdentifier(identifier: string): Promise<DbUserRow | null> {
    const trimmed = identifier.trim();
    const lower = trimmed.toLowerCase();
    return mustMaybe<DbUserRow>(
      await this.sb
        .from("users")
        .select("*")
        .or(`email.ilike.${lower},username.ilike.${lower},phone.eq.${trimmed}`)
        .maybeSingle(),
    );
  }

  async getUserByGoogleId(googleId: string): Promise<DbUserRow | null> {
    return mustMaybe<DbUserRow>(
      await this.sb.from("users").select("*").eq("google_id", googleId).maybeSingle(),
    );
  }

  async findConflictingUser(fields: {
    email?: string | null;
    username?: string | null;
    phone?: string | null;
    excludeId?: string;
  }): Promise<DbUserRow | null> {
    const orParts: string[] = [];
    if (fields.email) orParts.push(`email.ilike.${fields.email.toLowerCase()}`);
    if (fields.username) orParts.push(`username.ilike.${fields.username.toLowerCase()}`);
    if (fields.phone) orParts.push(`phone.eq.${fields.phone}`);
    if (!orParts.length) return null;
    let q = this.sb.from("users").select("*").or(orParts.join(","));
    if (fields.excludeId) q = q.neq("id", fields.excludeId);
    return mustMaybe<DbUserRow>(await q.limit(1).maybeSingle());
  }

  async insertUser(user: DbUserRow): Promise<void> {
    must(await this.sb.from("users").insert(user));
  }

  async updateUser(id: string, patch: Partial<DbUserRow>): Promise<DbUserRow | null> {
    return mustMaybe<DbUserRow>(
      await this.sb.from("users").update(patch).eq("id", id).select("*").maybeSingle(),
    );
  }

  async deleteUser(id: string): Promise<void> {
    must(await this.sb.from("users").delete().eq("id", id));
  }

  async listUsers(role?: Role): Promise<DbUserRow[]> {
    let q = this.sb.from("users").select("*").order("created_at", { ascending: false });
    if (role) q = q.eq("role", role);
    return must<DbUserRow[]>(await q);
  }

  async createSession(tokenHash: string, userId: string, expiresAt: string): Promise<void> {
    must(await this.sb.from("sessions").insert({ token_hash: tokenHash, user_id: userId, expires_at: expiresAt }));
  }

  async getSession(tokenHash: string) {
    return mustMaybe<{ user_id: string; expires_at: string }>(
      await this.sb.from("sessions").select("user_id,expires_at").eq("token_hash", tokenHash).maybeSingle(),
    );
  }

  async deleteSession(tokenHash: string): Promise<void> {
    must(await this.sb.from("sessions").delete().eq("token_hash", tokenHash));
  }

  async deleteUserSessions(userId: string): Promise<void> {
    must(await this.sb.from("sessions").delete().eq("user_id", userId));
  }

  async saveOauthState(state: string, role: "driver" | "host", verifier: string, expiresAt: string) {
    must(await this.sb.from("oauth_states").insert({ state, role, verifier, expires_at: expiresAt }));
  }

  async consumeOauthState(state: string) {
    const row = mustMaybe<{ role: "driver" | "host"; verifier: string; expires_at: string }>(
      await this.sb.from("oauth_states").select("role,verifier,expires_at").eq("state", state).maybeSingle(),
    );
    if (row) await this.sb.from("oauth_states").delete().eq("state", state);
    return row;
  }

  async checkAndRecordRateLimit(key: string, windowMs: number, max: number): Promise<boolean> {
    const now = Date.now();
    const cutoff = now - windowMs;
    await this.sb.from("rate_limits").delete().eq("key", key).lt("ts", cutoff);
    const { count } = await this.sb
      .from("rate_limits")
      .select("key", { count: "exact", head: true })
      .eq("key", key)
      .gte("ts", cutoff);
    if ((count ?? 0) >= max) return false;
    await this.sb.from("rate_limits").insert({ key, ts: now });
    return true;
  }

  async listVehicles(userId: string): Promise<DbVehicleRow[]> {
    return must<DbVehicleRow[]>(
      await this.sb.from("vehicles").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    );
  }
  async getVehicleById(id: string): Promise<DbVehicleRow | null> {
    return mustMaybe<DbVehicleRow>(await this.sb.from("vehicles").select("*").eq("id", id).maybeSingle());
  }
  async insertVehicle(v: DbVehicleRow): Promise<void> {
    must(await this.sb.from("vehicles").insert(v));
  }
  async updateVehicle(id: string, patch: Partial<DbVehicleRow>): Promise<DbVehicleRow | null> {
    return mustMaybe<DbVehicleRow>(await this.sb.from("vehicles").update(patch).eq("id", id).select("*").maybeSingle());
  }
  async deleteVehicle(id: string): Promise<void> {
    must(await this.sb.from("vehicles").delete().eq("id", id));
  }

  async listSpaces(filter?: { hostId?: string; status?: SpaceStatus; approvedOnly?: boolean }): Promise<DbSpaceRow[]> {
    let q = this.sb.from("spaces").select("*").order("created_at", { ascending: false });
    if (filter?.hostId) q = q.eq("host_id", filter.hostId);
    if (filter?.status) q = q.eq("status", filter.status);
    if (filter?.approvedOnly) q = q.eq("status", "approved").eq("enabled", 1);
    const rows = must<Record<string, unknown>[]>(await q);
    return rows.map(normalizeSpaceRow);
  }

  async getSpaceById(id: string): Promise<DbSpaceRow | null> {
    const row = mustMaybe<Record<string, unknown>>(await this.sb.from("spaces").select("*").eq("id", id).maybeSingle());
    return row ? normalizeSpaceRow(row) : null;
  }

  async insertSpace(space: DbSpaceRow): Promise<void> {
    const row = {
      ...space,
      amenities: parseJsonVal(space.amenities, []),
      photos: parseJsonVal(space.photos, []),
      availability: parseJsonVal(space.availability, {}),
    };
    must(await this.sb.from("spaces").insert(row));
  }

  async updateSpace(id: string, patch: Partial<DbSpaceRow>): Promise<DbSpaceRow | null> {
    const body: Record<string, unknown> = { ...patch };
    if (patch.amenities !== undefined) body.amenities = parseJsonVal(patch.amenities, []);
    if (patch.photos !== undefined) body.photos = parseJsonVal(patch.photos, []);
    if (patch.availability !== undefined) body.availability = parseJsonVal(patch.availability, {});
    const row = mustMaybe<Record<string, unknown>>(
      await this.sb.from("spaces").update(body).eq("id", id).select("*").maybeSingle(),
    );
    return row ? normalizeSpaceRow(row) : null;
  }

  async listChargersBySpaceIds(spaceIds: string[]): Promise<DbChargerRow[]> {
    if (!spaceIds.length) return [];
    return must<DbChargerRow[]>(
      await this.sb.from("chargers").select("*").in("space_id", spaceIds).order("created_at", { ascending: true }),
    );
  }
  async getChargerById(id: string): Promise<DbChargerRow | null> {
    return mustMaybe<DbChargerRow>(await this.sb.from("chargers").select("*").eq("id", id).maybeSingle());
  }
  async insertCharger(charger: DbChargerRow): Promise<void> {
    must(await this.sb.from("chargers").insert(charger));
  }
  async updateCharger(id: string, patch: Partial<DbChargerRow>): Promise<DbChargerRow | null> {
    return mustMaybe<DbChargerRow>(await this.sb.from("chargers").update(patch).eq("id", id).select("*").maybeSingle());
  }

  async listEnquiries(hostId?: string): Promise<DbSetupEnquiryRow[]> {
    let q = this.sb.from("setup_enquiries").select("*").order("created_at", { ascending: false });
    if (hostId) q = q.eq("host_id", hostId);
    return must<DbSetupEnquiryRow[]>(await q);
  }
  async getEnquiryById(id: string): Promise<DbSetupEnquiryRow | null> {
    return mustMaybe<DbSetupEnquiryRow>(await this.sb.from("setup_enquiries").select("*").eq("id", id).maybeSingle());
  }
  async insertEnquiry(e: DbSetupEnquiryRow): Promise<void> {
    must(await this.sb.from("setup_enquiries").insert(e));
  }
  async updateEnquiry(id: string, patch: Partial<DbSetupEnquiryRow>): Promise<DbSetupEnquiryRow | null> {
    return mustMaybe<DbSetupEnquiryRow>(
      await this.sb.from("setup_enquiries").update(patch).eq("id", id).select("*").maybeSingle(),
    );
  }

  async listBookings(filter?: {
    driverId?: string;
    hostId?: string;
    chargerId?: string;
    status?: BookingStatus;
  }): Promise<DbBookingRow[]> {
    let spaceIds: string[] | null = null;
    if (filter?.hostId) {
      const hostSpaces = await this.listSpaces({ hostId: filter.hostId });
      spaceIds = hostSpaces.map((s) => s.id);
      if (!spaceIds.length) return [];
    }
    let q = this.sb.from("bookings").select("*").order("created_at", { ascending: false });
    if (filter?.driverId) q = q.eq("driver_id", filter.driverId);
    if (spaceIds) q = q.in("space_id", spaceIds);
    if (filter?.chargerId) q = q.eq("charger_id", filter.chargerId);
    if (filter?.status) q = q.eq("status", filter.status);
    return must<DbBookingRow[]>(await q);
  }
  async getBookingById(id: string): Promise<DbBookingRow | null> {
    return mustMaybe<DbBookingRow>(await this.sb.from("bookings").select("*").eq("id", id).maybeSingle());
  }
  async hasApprovedBookingForSpace(driverId: string, spaceId: string): Promise<boolean> {
    const { count } = await this.sb
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("driver_id", driverId)
      .eq("space_id", spaceId)
      .in("status", ["approved", "checked_in", "charging"]);
    return (count ?? 0) > 0;
  }
  async hasOverlappingBooking(chargerId: string, startAt: string, endAt: string): Promise<boolean> {
    const { count } = await this.sb
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("charger_id", chargerId)
      .in("status", ["requested", "approved", "checked_in", "charging"])
      .lt("start_at", endAt)
      .gt("end_at", startAt);
    return (count ?? 0) > 0;
  }
  async insertBooking(b: DbBookingRow): Promise<void> {
    must(await this.sb.from("bookings").insert(b));
  }
  async updateBooking(id: string, patch: Partial<DbBookingRow>): Promise<DbBookingRow | null> {
    return mustMaybe<DbBookingRow>(await this.sb.from("bookings").update(patch).eq("id", id).select("*").maybeSingle());
  }

  async getChargingSessionByBooking(bookingId: string): Promise<DbChargingSessionRow | null> {
    return mustMaybe<DbChargingSessionRow>(
      await this.sb.from("charging_sessions").select("*").eq("booking_id", bookingId).maybeSingle(),
    );
  }
  async upsertChargingSession(s: DbChargingSessionRow): Promise<void> {
    must(await this.sb.from("charging_sessions").upsert(s, { onConflict: "booking_id" }));
  }
  async listChargingSessions(): Promise<DbChargingSessionRow[]> {
    return must<DbChargingSessionRow[]>(await this.sb.from("charging_sessions").select("*"));
  }
  async insertMeterLog(log: {
    id: string;
    session_id: string;
    booking_id: string;
    recorded_by: string;
    reading_kwh: number;
    kind: "open" | "interval" | "close";
    recorded_at: string;
  }): Promise<void> {
    must(await this.sb.from("meter_log").insert(log));
  }

  async listPayments(filter?: { userId?: string; hostId?: string }): Promise<DbPaymentRow[]> {
    let q = this.sb.from("payments").select("*").order("created_at", { ascending: false });
    if (filter?.userId && filter?.hostId) q = q.or(`user_id.eq.${filter.userId},host_id.eq.${filter.hostId}`);
    else if (filter?.userId) q = q.eq("user_id", filter.userId);
    else if (filter?.hostId) q = q.eq("host_id", filter.hostId);
    return must<DbPaymentRow[]>(await q);
  }
  async getPaymentById(id: string): Promise<DbPaymentRow | null> {
    return mustMaybe<DbPaymentRow>(await this.sb.from("payments").select("*").eq("id", id).maybeSingle());
  }
  async getPaymentByBooking(bookingId: string): Promise<DbPaymentRow | null> {
    return mustMaybe<DbPaymentRow>(
      await this.sb.from("payments").select("*").eq("booking_id", bookingId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    );
  }
  async insertPayment(p: DbPaymentRow): Promise<void> {
    must(await this.sb.from("payments").insert(p));
  }
  async updatePayment(id: string, patch: Partial<DbPaymentRow>): Promise<DbPaymentRow | null> {
    return mustMaybe<DbPaymentRow>(await this.sb.from("payments").update(patch).eq("id", id).select("*").maybeSingle());
  }

  async listReviews(filter?: { spaceId?: string; chargerId?: string }): Promise<DbReviewRow[]> {
    let q = this.sb.from("reviews").select("*").order("created_at", { ascending: false });
    if (filter?.chargerId) q = q.eq("charger_id", filter.chargerId);
    else if (filter?.spaceId) q = q.eq("space_id", filter.spaceId);
    return must<Record<string, unknown>[]>(await q).map(normalizeReviewRow);
  }
  async getReviewById(id: string): Promise<DbReviewRow | null> {
    const r = mustMaybe<Record<string, unknown>>(await this.sb.from("reviews").select("*").eq("id", id).maybeSingle());
    return r ? normalizeReviewRow(r) : null;
  }
  async getReviewByBooking(bookingId: string): Promise<DbReviewRow | null> {
    const r = mustMaybe<Record<string, unknown>>(await this.sb.from("reviews").select("*").eq("booking_id", bookingId).maybeSingle());
    return r ? normalizeReviewRow(r) : null;
  }
  async insertReview(r: DbReviewRow): Promise<void> {
    must(await this.sb.from("reviews").insert({ ...r, tags: parseJsonVal(r.tags, []) }));
  }
  async updateReview(id: string, patch: Partial<DbReviewRow>): Promise<DbReviewRow | null> {
    const row = mustMaybe<Record<string, unknown>>(
      await this.sb.from("reviews").update(patch).eq("id", id).select("*").maybeSingle(),
    );
    return row ? normalizeReviewRow(row) : null;
  }

  async listInspections(filter?: {
    bookingId?: string;
    driverId?: string;
    hostId?: string;
    aiStatus?: string;
    adminDecision?: string;
  }): Promise<DbInspectionRow[]> {
    let q = this.sb.from("inspections").select("*").order("created_at", { ascending: false });
    if (filter?.bookingId) q = q.eq("booking_id", filter.bookingId);
    if (filter?.driverId && filter?.hostId) q = q.or(`driver_id.eq.${filter.driverId},host_id.eq.${filter.hostId}`);
    else if (filter?.driverId) q = q.eq("driver_id", filter.driverId);
    else if (filter?.hostId) q = q.eq("host_id", filter.hostId);
    if (filter?.aiStatus) q = q.eq("ai_status", filter.aiStatus);
    if (filter?.adminDecision) q = q.eq("admin_decision", filter.adminDecision);
    return must<Record<string, unknown>[]>(await q).map(normalizeInspectionRow);
  }
  async getInspectionById(id: string): Promise<DbInspectionRow | null> {
    const r = mustMaybe<Record<string, unknown>>(await this.sb.from("inspections").select("*").eq("id", id).maybeSingle());
    return r ? normalizeInspectionRow(r) : null;
  }
  async getInspectionByBooking(bookingId: string): Promise<DbInspectionRow | null> {
    const r = mustMaybe<Record<string, unknown>>(await this.sb.from("inspections").select("*").eq("booking_id", bookingId).maybeSingle());
    return r ? normalizeInspectionRow(r) : null;
  }
  async insertInspection(i: DbInspectionRow): Promise<void> {
    must(await this.sb.from("inspections").insert({ ...i, issues: parseJsonVal(i.issues, []) }));
  }
  async updateInspection(id: string, patch: Partial<DbInspectionRow>): Promise<DbInspectionRow | null> {
    const body: Record<string, unknown> = { ...patch };
    if (patch.issues !== undefined) body.issues = parseJsonVal(patch.issues, []);
    const r = mustMaybe<Record<string, unknown>>(
      await this.sb.from("inspections").update(body).eq("id", id).select("*").maybeSingle(),
    );
    return r ? normalizeInspectionRow(r) : null;
  }

  async listDisputes(filter?: { raisedById?: string; hostId?: string }): Promise<DbDisputeRow[]> {
    const rows = must<DbDisputeRow[]>(
      await this.sb.from("disputes").select("*").order("created_at", { ascending: false }),
    );
    if (!filter?.raisedById && !filter?.hostId) return rows;
    if (filter?.hostId) {
      const hostSpaces = await this.listSpaces({ hostId: filter.hostId });
      const spaceIds = new Set(hostSpaces.map((s) => s.id));
      const bookings = await this.listBookings();
      const hostBookingIds = new Set(bookings.filter((b) => spaceIds.has(b.space_id)).map((b) => b.id));
      return rows.filter((d) => d.raised_by_id === filter.raisedById || hostBookingIds.has(d.booking_id));
    }
    return rows.filter((d) => d.raised_by_id === filter.raisedById);
  }
  async getDisputeById(id: string): Promise<DbDisputeRow | null> {
    return mustMaybe<DbDisputeRow>(await this.sb.from("disputes").select("*").eq("id", id).maybeSingle());
  }
  async insertDispute(d: DbDisputeRow): Promise<void> {
    must(await this.sb.from("disputes").insert(d));
  }
  async updateDispute(id: string, patch: Partial<DbDisputeRow>): Promise<DbDisputeRow | null> {
    return mustMaybe<DbDisputeRow>(await this.sb.from("disputes").update(patch).eq("id", id).select("*").maybeSingle());
  }

  async listVerifications(filter?: { userId?: string; status?: VerificationStatus }): Promise<DbVerificationRow[]> {
    let q = this.sb.from("verification_requests").select("*").order("submitted_at", { ascending: false });
    if (filter?.userId) q = q.eq("user_id", filter.userId);
    if (filter?.status) q = q.eq("status", filter.status);
    return must<DbVerificationRow[]>(await q);
  }
  async getVerificationById(id: string): Promise<DbVerificationRow | null> {
    return mustMaybe<DbVerificationRow>(await this.sb.from("verification_requests").select("*").eq("id", id).maybeSingle());
  }
  async insertVerification(v: DbVerificationRow): Promise<void> {
    must(await this.sb.from("verification_requests").insert(v));
  }
  async updateVerification(id: string, patch: Partial<DbVerificationRow>): Promise<DbVerificationRow | null> {
    return mustMaybe<DbVerificationRow>(
      await this.sb.from("verification_requests").update(patch).eq("id", id).select("*").maybeSingle(),
    );
  }

  async listNotifications(userId: string): Promise<DbNotificationRow[]> {
    return must<DbNotificationRow[]>(
      await this.sb.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    );
  }
  async getNotificationById(id: string): Promise<DbNotificationRow | null> {
    return mustMaybe<DbNotificationRow>(await this.sb.from("notifications").select("*").eq("id", id).maybeSingle());
  }
  async insertNotification(n: DbNotificationRow): Promise<void> {
    must(await this.sb.from("notifications").insert(n));
  }
  async markNotificationRead(id: string): Promise<void> {
    must(await this.sb.from("notifications").update({ read: 1 }).eq("id", id));
  }

  async listAuditLogs(): Promise<DbAuditRow[]> {
    return must<DbAuditRow[]>(await this.sb.from("audit_log").select("*").order("created_at", { ascending: false }).limit(200));
  }
  async insertAuditLog(a: DbAuditRow): Promise<void> {
    must(await this.sb.from("audit_log").insert(a));
  }

  async listSupportTickets(): Promise<DbSupportTicketRow[]> {
    return must<DbSupportTicketRow[]>(
      await this.sb.from("support_tickets").select("*").order("created_at", { ascending: false }),
    );
  }
  async insertSupportTicket(t: DbSupportTicketRow): Promise<void> {
    must(await this.sb.from("support_tickets").insert(t));
  }

  async saveFile(meta: DbFileRow, bytes: Buffer): Promise<void> {
    const up = await this.sb.storage.from(this.bucket).upload(meta.storage_key, bytes, {
      contentType: meta.mime,
      upsert: true,
    });
    if (up.error) {
      console.warn(
        `[storage] Supabase bucket upload failed (${up.error.message}); saving locally for ${meta.id}.`,
      );
      fs.writeFileSync(path.join(this.fallbackDir, meta.id), bytes);
    }
    must(await this.sb.from("files").insert(meta));
  }

  async getFile(id: string): Promise<{ meta: DbFileRow; bytes: Buffer } | null> {
    const meta = mustMaybe<DbFileRow>(await this.sb.from("files").select("*").eq("id", id).maybeSingle());
    if (!meta) return null;
    const dl = await this.sb.storage.from(this.bucket).download(meta.storage_key);
    if (!dl.error && dl.data) {
      const ab = await dl.data.arrayBuffer();
      return { meta, bytes: Buffer.from(ab) };
    }
    const localPath = path.join(this.fallbackDir, meta.id);
    if (fs.existsSync(localPath)) {
      return { meta, bytes: fs.readFileSync(localPath) };
    }
    return null;
  }
}
