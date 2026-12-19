import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { DbChargerRow, DbSpaceRow } from "../lib/spaceSerializer.ts";
import type { BookingStatus, Role, SpaceStatus, VerificationStatus } from "../types.ts";
import { SQLITE_SCHEMA_STATEMENTS } from "./sqliteSchema.ts";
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

export class SqliteStore implements DbClient {
  readonly mode = "sqlite" as const;
  private db: DatabaseSync;
  private uploadDir: string;

  constructor(private dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.uploadDir =
      dbPath === ":memory:"
        ? path.resolve(process.cwd(), "data/test-uploads")
        : path.join(path.dirname(dbPath), "uploads");
    fs.mkdirSync(this.uploadDir, { recursive: true });
    this.db = new DatabaseSync(dbPath);
  }

  async init(): Promise<void> {
    for (const sql of SQLITE_SCHEMA_STATEMENTS) {
      this.db.exec(sql);
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }

  private one<T>(sql: string, ...params: SQLInputValue[]): T | null {
    const row = this.db.prepare(sql).get(...params);
    return (row as T | undefined) ?? null;
  }

  private all<T>(sql: string, ...params: SQLInputValue[]): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }

  private insertRow(table: string, obj: object): void {
    const entries = Object.entries(obj).filter(([, v]) => v !== undefined);
    const cols = entries.map(([k]) => k).join(", ");
    const placeholders = entries.map(() => "?").join(", ");
    const vals = entries.map(([, v]) => v as SQLInputValue);
    this.db.prepare(`INSERT INTO ${table} (${cols}) VALUES (${placeholders})`).run(...vals);
  }

  private updateRow<T>(table: string, id: string, patch: object): T | null {
    const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return this.one<T>(`SELECT * FROM ${table} WHERE id = ?`, id);
    const sets = entries.map(([k]) => `${k} = ?`).join(", ");
    const vals = entries.map(([, v]) => v as SQLInputValue);
    this.db.prepare(`UPDATE ${table} SET ${sets} WHERE id = ?`).run(...vals, id);
    return this.one<T>(`SELECT * FROM ${table} WHERE id = ?`, id);
  }

  async countUsers(): Promise<number> {
    const row = this.one<{ c: number }>("SELECT COUNT(*) AS c FROM users");
    return row?.c ?? 0;
  }

  async getUserById(id: string): Promise<DbUserRow | null> {
    return this.one<DbUserRow>("SELECT * FROM users WHERE id = ?", id);
  }

  async getUserByIdentifier(identifier: string): Promise<DbUserRow | null> {
    const lower = identifier.trim().toLowerCase();
    return this.one<DbUserRow>(
      "SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ? OR phone = ?",
      lower,
      lower,
      identifier.trim(),
    );
  }

  async getUserByGoogleId(googleId: string): Promise<DbUserRow | null> {
    return this.one<DbUserRow>("SELECT * FROM users WHERE google_id = ?", googleId);
  }

  async findConflictingUser(fields: {
    email?: string | null;
    username?: string | null;
    phone?: string | null;
    excludeId?: string;
  }): Promise<DbUserRow | null> {
    const checks: string[] = [];
    const params: SQLInputValue[] = [];
    if (fields.email) {
      checks.push("lower(email) = ?");
      params.push(fields.email.toLowerCase());
    }
    if (fields.username) {
      checks.push("lower(username) = ?");
      params.push(fields.username.toLowerCase());
    }
    if (fields.phone) {
      checks.push("phone = ?");
      params.push(fields.phone);
    }
    if (checks.length === 0) return null;
    const ex = fields.excludeId ? " AND id != ?" : "";
    if (fields.excludeId) params.push(fields.excludeId);
    return this.one<DbUserRow>(`SELECT * FROM users WHERE (${checks.join(" OR ")})${ex}`, ...params);
  }

  async insertUser(user: DbUserRow): Promise<void> {
    this.insertRow("users", user);
  }

  async updateUser(id: string, patch: Partial<DbUserRow>): Promise<DbUserRow | null> {
    return this.updateRow<DbUserRow>("users", id, patch);
  }

  async deleteUser(id: string): Promise<void> {
    this.db.prepare("DELETE FROM users WHERE id = ?").run(id);
  }

  async listUsers(role?: Role): Promise<DbUserRow[]> {
    return role
      ? this.all<DbUserRow>("SELECT * FROM users WHERE role = ? ORDER BY created_at DESC", role)
      : this.all<DbUserRow>("SELECT * FROM users ORDER BY created_at DESC");
  }

  async createSession(tokenHash: string, userId: string, expiresAt: string): Promise<void> {
    this.db
      .prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(tokenHash, userId, expiresAt, new Date().toISOString());
  }

  async getSession(tokenHash: string) {
    return this.one<{ user_id: string; expires_at: string }>(
      "SELECT user_id, expires_at FROM sessions WHERE token_hash = ?",
      tokenHash,
    );
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    this.db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  }

  async saveOauthState(state: string, role: "driver" | "host", verifier: string, expiresAt: string) {
    this.db
      .prepare("INSERT INTO oauth_states (state, role, verifier, expires_at) VALUES (?, ?, ?, ?)")
      .run(state, role, verifier, expiresAt);
  }

  async consumeOauthState(state: string) {
    const row = this.one<{ role: "driver" | "host"; verifier: string; expires_at: string }>(
      "SELECT role, verifier, expires_at FROM oauth_states WHERE state = ?",
      state,
    );
    if (row) this.db.prepare("DELETE FROM oauth_states WHERE state = ?").run(state);
    return row;
  }

  async checkAndRecordRateLimit(key: string, windowMs: number, max: number): Promise<boolean> {
    const now = Date.now();
    const cutoff = now - windowMs;
    this.db.prepare("DELETE FROM rate_limits WHERE key = ? AND ts < ?").run(key, cutoff);
    const countRow = this.one<{ c: number }>(
      "SELECT COUNT(*) AS c FROM rate_limits WHERE key = ? AND ts >= ?",
      key,
      cutoff,
    );
    if ((countRow?.c ?? 0) >= max) return false;
    this.db.prepare("INSERT INTO rate_limits (key, ts) VALUES (?, ?)").run(key, now);
    return true;
  }

  async listVehicles(userId: string): Promise<DbVehicleRow[]> {
    return this.all<DbVehicleRow>("SELECT * FROM vehicles WHERE user_id = ? ORDER BY created_at DESC", userId);
  }
  async getVehicleById(id: string): Promise<DbVehicleRow | null> {
    return this.one<DbVehicleRow>("SELECT * FROM vehicles WHERE id = ?", id);
  }
  async insertVehicle(v: DbVehicleRow): Promise<void> {
    this.insertRow("vehicles", v);
  }
  async updateVehicle(id: string, patch: Partial<DbVehicleRow>): Promise<DbVehicleRow | null> {
    return this.updateRow<DbVehicleRow>("vehicles", id, patch);
  }
  async deleteVehicle(id: string): Promise<void> {
    this.db.prepare("DELETE FROM vehicles WHERE id = ?").run(id);
  }

  async listSpaces(filter?: { hostId?: string; status?: SpaceStatus; approvedOnly?: boolean }): Promise<DbSpaceRow[]> {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];
    if (filter?.hostId) {
      clauses.push("host_id = ?");
      params.push(filter.hostId);
    }
    if (filter?.status) {
      clauses.push("status = ?");
      params.push(filter.status);
    }
    if (filter?.approvedOnly) {
      clauses.push("status = 'approved' AND enabled = 1");
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    return this.all<DbSpaceRow>(`SELECT * FROM spaces ${where} ORDER BY created_at DESC`, ...params);
  }

  async getSpaceById(id: string): Promise<DbSpaceRow | null> {
    return this.one<DbSpaceRow>("SELECT * FROM spaces WHERE id = ?", id);
  }
  async insertSpace(space: DbSpaceRow): Promise<void> {
    this.insertRow("spaces", space);
  }
  async updateSpace(id: string, patch: Partial<DbSpaceRow>): Promise<DbSpaceRow | null> {
    return this.updateRow<DbSpaceRow>("spaces", id, patch);
  }

  async listChargersBySpaceIds(spaceIds: string[]): Promise<DbChargerRow[]> {
    if (spaceIds.length === 0) return [];
    const q = spaceIds.map(() => "?").join(", ");
    return this.all<DbChargerRow>(`SELECT * FROM chargers WHERE space_id IN (${q}) ORDER BY created_at ASC`, ...spaceIds);
  }
  async getChargerById(id: string): Promise<DbChargerRow | null> {
    return this.one<DbChargerRow>("SELECT * FROM chargers WHERE id = ?", id);
  }
  async insertCharger(charger: DbChargerRow): Promise<void> {
    this.insertRow("chargers", charger);
  }
  async updateCharger(id: string, patch: Partial<DbChargerRow>): Promise<DbChargerRow | null> {
    return this.updateRow<DbChargerRow>("chargers", id, patch);
  }

  async listEnquiries(hostId?: string): Promise<DbSetupEnquiryRow[]> {
    return hostId
      ? this.all<DbSetupEnquiryRow>("SELECT * FROM setup_enquiries WHERE host_id = ? ORDER BY created_at DESC", hostId)
      : this.all<DbSetupEnquiryRow>("SELECT * FROM setup_enquiries ORDER BY created_at DESC");
  }
  async getEnquiryById(id: string): Promise<DbSetupEnquiryRow | null> {
    return this.one<DbSetupEnquiryRow>("SELECT * FROM setup_enquiries WHERE id = ?", id);
  }
  async insertEnquiry(e: DbSetupEnquiryRow): Promise<void> {
    this.insertRow("setup_enquiries", e);
  }
  async updateEnquiry(id: string, patch: Partial<DbSetupEnquiryRow>): Promise<DbSetupEnquiryRow | null> {
    return this.updateRow<DbSetupEnquiryRow>("setup_enquiries", id, patch);
  }

  async listBookings(filter?: {
    driverId?: string;
    hostId?: string;
    chargerId?: string;
    status?: BookingStatus;
  }): Promise<DbBookingRow[]> {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];
    if (filter?.driverId) {
      clauses.push("b.driver_id = ?");
      params.push(filter.driverId);
    }
    if (filter?.hostId) {
      clauses.push("s.host_id = ?");
      params.push(filter.hostId);
    }
    if (filter?.chargerId) {
      clauses.push("b.charger_id = ?");
      params.push(filter.chargerId);
    }
    if (filter?.status) {
      clauses.push("b.status = ?");
      params.push(filter.status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    return this.all<DbBookingRow>(
      `SELECT b.* FROM bookings b JOIN spaces s ON b.space_id = s.id ${where} ORDER BY b.created_at DESC`,
      ...params,
    );
  }

  async getBookingById(id: string): Promise<DbBookingRow | null> {
    return this.one<DbBookingRow>("SELECT * FROM bookings WHERE id = ?", id);
  }

  async hasApprovedBookingForSpace(driverId: string, spaceId: string): Promise<boolean> {
    const row = this.one<{ c: number }>(
      "SELECT COUNT(*) AS c FROM bookings WHERE driver_id = ? AND space_id = ? AND status IN ('approved','checked_in','charging')",
      driverId,
      spaceId,
    );
    return (row?.c ?? 0) > 0;
  }

  async hasOverlappingBooking(chargerId: string, startAt: string, endAt: string): Promise<boolean> {
    const row = this.one<{ c: number }>(
      "SELECT COUNT(*) AS c FROM bookings WHERE charger_id = ? AND status IN ('requested','approved','checked_in','charging') AND start_at < ? AND end_at > ?",
      chargerId,
      endAt,
      startAt,
    );
    return (row?.c ?? 0) > 0;
  }

  async insertBooking(b: DbBookingRow): Promise<void> {
    this.insertRow("bookings", b);
  }
  async updateBooking(id: string, patch: Partial<DbBookingRow>): Promise<DbBookingRow | null> {
    return this.updateRow<DbBookingRow>("bookings", id, patch);
  }

  async getChargingSessionByBooking(bookingId: string): Promise<DbChargingSessionRow | null> {
    return this.one<DbChargingSessionRow>("SELECT * FROM charging_sessions WHERE booking_id = ?", bookingId);
  }
  async upsertChargingSession(s: DbChargingSessionRow): Promise<void> {
    const existing = await this.getChargingSessionByBooking(s.booking_id);
    if (existing) this.updateRow("charging_sessions", existing.id, s);
    else this.insertRow("charging_sessions", s);
  }
  async listChargingSessions(): Promise<DbChargingSessionRow[]> {
    return this.all<DbChargingSessionRow>("SELECT * FROM charging_sessions ORDER BY started_at DESC");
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
    this.insertRow("meter_log", log);
  }

  async listPayments(filter?: { userId?: string; hostId?: string }): Promise<DbPaymentRow[]> {
    if (filter?.userId && filter?.hostId) {
      return this.all<DbPaymentRow>(
        "SELECT * FROM payments WHERE user_id = ? OR host_id = ? ORDER BY created_at DESC",
        filter.userId,
        filter.hostId,
      );
    }
    if (filter?.userId) {
      return this.all<DbPaymentRow>("SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC", filter.userId);
    }
    if (filter?.hostId) {
      return this.all<DbPaymentRow>("SELECT * FROM payments WHERE host_id = ? ORDER BY created_at DESC", filter.hostId);
    }
    return this.all<DbPaymentRow>("SELECT * FROM payments ORDER BY created_at DESC");
  }
  async getPaymentById(id: string): Promise<DbPaymentRow | null> {
    return this.one<DbPaymentRow>("SELECT * FROM payments WHERE id = ?", id);
  }
  async getPaymentByBooking(bookingId: string): Promise<DbPaymentRow | null> {
    return this.one<DbPaymentRow>("SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC LIMIT 1", bookingId);
  }
  async insertPayment(p: DbPaymentRow): Promise<void> {
    this.insertRow("payments", p);
  }
  async updatePayment(id: string, patch: Partial<DbPaymentRow>): Promise<DbPaymentRow | null> {
    return this.updateRow<DbPaymentRow>("payments", id, patch);
  }

  async listReviews(filter?: { spaceId?: string; chargerId?: string }): Promise<DbReviewRow[]> {
    if (filter?.chargerId) {
      return this.all<DbReviewRow>("SELECT * FROM reviews WHERE charger_id = ? ORDER BY created_at DESC", filter.chargerId);
    }
    if (filter?.spaceId) {
      return this.all<DbReviewRow>("SELECT * FROM reviews WHERE space_id = ? ORDER BY created_at DESC", filter.spaceId);
    }
    return this.all<DbReviewRow>("SELECT * FROM reviews ORDER BY created_at DESC");
  }
  async getReviewById(id: string): Promise<DbReviewRow | null> {
    return this.one<DbReviewRow>("SELECT * FROM reviews WHERE id = ?", id);
  }
  async getReviewByBooking(bookingId: string): Promise<DbReviewRow | null> {
    return this.one<DbReviewRow>("SELECT * FROM reviews WHERE booking_id = ?", bookingId);
  }
  async insertReview(r: DbReviewRow): Promise<void> {
    this.insertRow("reviews", r);
  }
  async updateReview(id: string, patch: Partial<DbReviewRow>): Promise<DbReviewRow | null> {
    return this.updateRow<DbReviewRow>("reviews", id, patch);
  }

  async listInspections(filter?: {
    bookingId?: string;
    driverId?: string;
    hostId?: string;
    aiStatus?: string;
    adminDecision?: string;
  }): Promise<DbInspectionRow[]> {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];
    if (filter?.bookingId) { clauses.push("booking_id = ?"); params.push(filter.bookingId); }
    if (filter?.driverId && filter?.hostId) {
      clauses.push("(driver_id = ? OR host_id = ?)");
      params.push(filter.driverId, filter.hostId);
    } else if (filter?.driverId) {
      clauses.push("driver_id = ?"); params.push(filter.driverId);
    } else if (filter?.hostId) {
      clauses.push("host_id = ?"); params.push(filter.hostId);
    }
    if (filter?.aiStatus) { clauses.push("ai_status = ?"); params.push(filter.aiStatus); }
    if (filter?.adminDecision) { clauses.push("admin_decision = ?"); params.push(filter.adminDecision); }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    return this.all<DbInspectionRow>(`SELECT * FROM inspections ${where} ORDER BY created_at DESC`, ...params);
  }
  async getInspectionById(id: string): Promise<DbInspectionRow | null> {
    return this.one<DbInspectionRow>("SELECT * FROM inspections WHERE id = ?", id);
  }
  async getInspectionByBooking(bookingId: string): Promise<DbInspectionRow | null> {
    return this.one<DbInspectionRow>("SELECT * FROM inspections WHERE booking_id = ?", bookingId);
  }
  async insertInspection(i: DbInspectionRow): Promise<void> {
    this.insertRow("inspections", i);
  }
  async updateInspection(id: string, patch: Partial<DbInspectionRow>): Promise<DbInspectionRow | null> {
    return this.updateRow<DbInspectionRow>("inspections", id, patch);
  }

  async listDisputes(filter?: { raisedById?: string; hostId?: string }): Promise<DbDisputeRow[]> {
    if (filter?.hostId) {
      return this.all<DbDisputeRow>(
        "SELECT d.* FROM disputes d JOIN spaces s ON s.id = (SELECT space_id FROM bookings WHERE id = d.booking_id) WHERE d.raised_by_id = ? OR s.host_id = ? ORDER BY d.created_at DESC",
        filter.raisedById ?? filter.hostId,
        filter.hostId,
      );
    }
    if (filter?.raisedById) {
      return this.all<DbDisputeRow>("SELECT * FROM disputes WHERE raised_by_id = ? ORDER BY created_at DESC", filter.raisedById);
    }
    return this.all<DbDisputeRow>("SELECT * FROM disputes ORDER BY created_at DESC");
  }
  async getDisputeById(id: string): Promise<DbDisputeRow | null> {
    return this.one<DbDisputeRow>("SELECT * FROM disputes WHERE id = ?", id);
  }
  async insertDispute(d: DbDisputeRow): Promise<void> {
    this.insertRow("disputes", d);
  }
  async updateDispute(id: string, patch: Partial<DbDisputeRow>): Promise<DbDisputeRow | null> {
    return this.updateRow<DbDisputeRow>("disputes", id, patch);
  }

  async listVerifications(filter?: { userId?: string; status?: VerificationStatus }): Promise<DbVerificationRow[]> {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];
    if (filter?.userId) { clauses.push("user_id = ?"); params.push(filter.userId); }
    if (filter?.status) { clauses.push("status = ?"); params.push(filter.status); }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    return this.all<DbVerificationRow>(`SELECT * FROM verification_requests ${where} ORDER BY submitted_at DESC`, ...params);
  }
  async getVerificationById(id: string): Promise<DbVerificationRow | null> {
    return this.one<DbVerificationRow>("SELECT * FROM verification_requests WHERE id = ?", id);
  }
  async insertVerification(v: DbVerificationRow): Promise<void> {
    this.insertRow("verification_requests", v);
  }
  async updateVerification(id: string, patch: Partial<DbVerificationRow>): Promise<DbVerificationRow | null> {
    return this.updateRow<DbVerificationRow>("verification_requests", id, patch);
  }

  async listNotifications(userId: string): Promise<DbNotificationRow[]> {
    return this.all<DbNotificationRow>("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC", userId);
  }
  async getNotificationById(id: string): Promise<DbNotificationRow | null> {
    return this.one<DbNotificationRow>("SELECT * FROM notifications WHERE id = ?", id);
  }
  async insertNotification(n: DbNotificationRow): Promise<void> {
    this.insertRow("notifications", n);
  }
  async markNotificationRead(id: string): Promise<void> {
    this.db.prepare("UPDATE notifications SET read = 1 WHERE id = ?").run(id);
  }

  async listAuditLogs(): Promise<DbAuditRow[]> {
    return this.all<DbAuditRow>("SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 200");
  }
  async insertAuditLog(a: DbAuditRow): Promise<void> {
    this.insertRow("audit_log", a);
  }

  async listSupportTickets(): Promise<DbSupportTicketRow[]> {
    return this.all<DbSupportTicketRow>("SELECT * FROM support_tickets ORDER BY created_at DESC");
  }
  async insertSupportTicket(t: DbSupportTicketRow): Promise<void> {
    this.insertRow("support_tickets", t);
  }

  async saveFile(meta: DbFileRow, bytes: Buffer): Promise<void> {
    const dest = path.join(this.uploadDir, meta.id);
    fs.writeFileSync(dest, bytes);
    this.insertRow("files", meta);
  }
  async getFile(id: string): Promise<{ meta: DbFileRow; bytes: Buffer } | null> {
    const meta = this.one<DbFileRow>("SELECT * FROM files WHERE id = ?", id);
    if (!meta) return null;
    const p = path.join(this.uploadDir, meta.id);
    if (!fs.existsSync(p)) return null;
    return { meta, bytes: fs.readFileSync(p) };
  }
}
