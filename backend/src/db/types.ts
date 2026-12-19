import type { DbChargerRow, DbSpaceRow } from "../lib/spaceSerializer.ts";
import type {
  BookingStatus,
  EnquiryStatus,
  Role,
  SessionUser,
  SpaceStatus,
  VerificationStatus,
} from "../types.ts";

export interface DbUserRow {
  id: string;
  name: string;
  email: string | null;
  username: string | null;
  phone: string | null;
  password_hash: string | null;
  google_id: string | null;
  avatar_url: string | null;
  auth_provider: "local" | "google";
  role: Role;
  verification_status: VerificationStatus;
  suspended: number;
  city: string;
  created_at: string;
}

export interface DbVehicleRow {
  id: string;
  user_id: string;
  name: string;
  connector: string;
  max_kw: number;
  registration_number: string | null;
  created_at: string;
}

export interface DbBookingRow {
  id: string;
  driver_id: string;
  charger_id: string;
  space_id: string;
  vehicle_id: string;
  vehicle_name: string | null;
  status: BookingStatus;
  access_code: string | null;
  host_note: string | null;
  driver_note: string | null;
  decline_reason: string | null;
  rate_paise_per_kwh: number;
  start_at: string;
  end_at: string;
  created_at: string;
  updated_at: string;
}

export interface DbChargingSessionRow {
  id: string;
  booking_id: string;
  charger_id: string;
  opening_reading: number;
  closing_reading: number | null;
  energy_kwh: number;
  cost_paise: number;
  source: "simulated" | "metered";
  started_at: string;
  ended_at: string | null;
}

export interface DbPaymentRow {
  id: string;
  booking_id: string;
  user_id: string;
  host_id: string;
  amount_paise: number;
  platform_fee_paise: number;
  host_payout_paise: number;
  currency: string;
  method: "upi" | "card" | "netbanking" | "wallet";
  upi_id: string | null;
  status: "pending" | "authorized" | "captured" | "refunded" | "failed";
  demo: number;
  reference: string;
  created_at: string;
  settled_at: string | null;
}

export interface DbReviewRow {
  id: string;
  booking_id: string;
  charger_id: string;
  space_id: string;
  user_id: string;
  rating: number;
  comment: string;
  tags: string;
  host_reply: string | null;
  host_replied_at: string | null;
  created_at: string;
}

export interface DbInspectionRow {
  id: string;
  booking_id: string;
  charger_id: string;
  driver_id: string;
  host_id: string;
  before_image_url: string | null;
  after_image_url: string | null;
  ai_status: "clear" | "flagged" | "uncertain";
  confidence: number;
  summary: string;
  issues: string;
  admin_decision: "pending" | "approved" | "rejected" | "escalated";
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbDisputeRow {
  id: string;
  booking_id: string;
  charger_id: string;
  raised_by_id: string;
  reason: string;
  description: string;
  status: "open" | "under_review" | "resolved" | "dismissed";
  inspection_id: string | null;
  evidence_url: string | null;
  resolution_note: string | null;
  resolved_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface DbVerificationRow {
  id: string;
  user_id: string;
  document_type: string;
  last4: string;
  document_url: string;
  status: VerificationStatus;
  reviewer_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface DbSetupEnquiryRow {
  id: string;
  host_id: string;
  property_type: "independent_home" | "apartment_society" | "commercial_parking" | "office_campus";
  city: string;
  area: string;
  parking_type: string;
  sanctioned_load_kw: number;
  preferred_charger: string;
  permission_confirmed: number;
  contact_phone: string;
  notes: string;
  status: EnquiryStatus;
  partner_name: string | null;
  assessment_note: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbFileRow {
  id: string;
  owner_id: string;
  purpose: string;
  storage_key: string;
  mime: string;
  size: number;
  created_at: string;
}

export interface DbNotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string | null;
  message: string;
  read: number;
  link: string | null;
  created_at: string;
}

export interface DbAuditRow {
  id: string;
  actor_id: string | null;
  action: string;
  target_id: string;
  details: string | null;
  created_at: string;
}

export interface DbSupportTicketRow {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: string;
  created_at: string;
}

export interface DbClient {
  readonly mode: "supabase" | "sqlite";
  init(): Promise<void>;
  close(): Promise<void>;

  // Users & Sessions
  countUsers(): Promise<number>;
  getUserById(id: string): Promise<DbUserRow | null>;
  getUserByIdentifier(identifier: string): Promise<DbUserRow | null>;
  getUserByGoogleId(googleId: string): Promise<DbUserRow | null>;
  findConflictingUser(fields: {
    email?: string | null;
    username?: string | null;
    phone?: string | null;
    excludeId?: string;
  }): Promise<DbUserRow | null>;
  insertUser(user: DbUserRow): Promise<void>;
  updateUser(id: string, patch: Partial<DbUserRow>): Promise<DbUserRow | null>;
  deleteUser(id: string): Promise<void>;
  listUsers(role?: Role): Promise<DbUserRow[]>;

  createSession(tokenHash: string, userId: string, expiresAt: string): Promise<void>;
  getSession(tokenHash: string): Promise<{ user_id: string; expires_at: string } | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteUserSessions(userId: string): Promise<void>;

  saveOauthState(state: string, role: "driver" | "host", verifier: string, expiresAt: string): Promise<void>;
  consumeOauthState(state: string): Promise<{ role: "driver" | "host"; verifier: string; expires_at: string } | null>;

  // Rate limits
  checkAndRecordRateLimit(key: string, windowMs: number, max: number): Promise<boolean>;

  // Vehicles
  listVehicles(userId: string): Promise<DbVehicleRow[]>;
  getVehicleById(id: string): Promise<DbVehicleRow | null>;
  insertVehicle(v: DbVehicleRow): Promise<void>;
  updateVehicle(id: string, patch: Partial<DbVehicleRow>): Promise<DbVehicleRow | null>;
  deleteVehicle(id: string): Promise<void>;

  // Spaces & Chargers
  listSpaces(filter?: { hostId?: string; status?: SpaceStatus; approvedOnly?: boolean }): Promise<DbSpaceRow[]>;
  getSpaceById(id: string): Promise<DbSpaceRow | null>;
  insertSpace(space: DbSpaceRow): Promise<void>;
  updateSpace(id: string, patch: Partial<DbSpaceRow>): Promise<DbSpaceRow | null>;
  listChargersBySpaceIds(spaceIds: string[]): Promise<DbChargerRow[]>;
  getChargerById(id: string): Promise<DbChargerRow | null>;
  insertCharger(charger: DbChargerRow): Promise<void>;
  updateCharger(id: string, patch: Partial<DbChargerRow>): Promise<DbChargerRow | null>;

  // Setup Enquiries (ChargeGhar Path 2)
  listEnquiries(hostId?: string): Promise<DbSetupEnquiryRow[]>;
  getEnquiryById(id: string): Promise<DbSetupEnquiryRow | null>;
  insertEnquiry(e: DbSetupEnquiryRow): Promise<void>;
  updateEnquiry(id: string, patch: Partial<DbSetupEnquiryRow>): Promise<DbSetupEnquiryRow | null>;

  // Bookings & Sessions
  listBookings(filter?: {
    driverId?: string;
    hostId?: string;
    chargerId?: string;
    status?: BookingStatus;
  }): Promise<DbBookingRow[]>;
  getBookingById(id: string): Promise<DbBookingRow | null>;
  hasApprovedBookingForSpace(driverId: string, spaceId: string): Promise<boolean>;
  hasOverlappingBooking(chargerId: string, startAt: string, endAt: string): Promise<boolean>;
  insertBooking(b: DbBookingRow): Promise<void>;
  updateBooking(id: string, patch: Partial<DbBookingRow>): Promise<DbBookingRow | null>;
  getChargingSessionByBooking(bookingId: string): Promise<DbChargingSessionRow | null>;
  upsertChargingSession(s: DbChargingSessionRow): Promise<void>;
  listChargingSessions(): Promise<DbChargingSessionRow[]>;
  insertMeterLog(log: {
    id: string;
    session_id: string;
    booking_id: string;
    recorded_by: string;
    reading_kwh: number;
    kind: "open" | "interval" | "close";
    recorded_at: string;
  }): Promise<void>;

  // Payments
  listPayments(filter?: { userId?: string; hostId?: string }): Promise<DbPaymentRow[]>;
  getPaymentById(id: string): Promise<DbPaymentRow | null>;
  getPaymentByBooking(bookingId: string): Promise<DbPaymentRow | null>;
  insertPayment(p: DbPaymentRow): Promise<void>;
  updatePayment(id: string, patch: Partial<DbPaymentRow>): Promise<DbPaymentRow | null>;

  // Reviews
  listReviews(filter?: { spaceId?: string; chargerId?: string }): Promise<DbReviewRow[]>;
  getReviewById(id: string): Promise<DbReviewRow | null>;
  getReviewByBooking(bookingId: string): Promise<DbReviewRow | null>;
  insertReview(r: DbReviewRow): Promise<void>;
  updateReview(id: string, patch: Partial<DbReviewRow>): Promise<DbReviewRow | null>;

  // Shield AI Inspections
  listInspections(filter?: {
    bookingId?: string;
    driverId?: string;
    hostId?: string;
    aiStatus?: string;
    adminDecision?: string;
  }): Promise<DbInspectionRow[]>;
  getInspectionById(id: string): Promise<DbInspectionRow | null>;
  getInspectionByBooking(bookingId: string): Promise<DbInspectionRow | null>;
  insertInspection(i: DbInspectionRow): Promise<void>;
  updateInspection(id: string, patch: Partial<DbInspectionRow>): Promise<DbInspectionRow | null>;

  // Disputes
  listDisputes(filter?: { raisedById?: string; hostId?: string }): Promise<DbDisputeRow[]>;
  getDisputeById(id: string): Promise<DbDisputeRow | null>;
  insertDispute(d: DbDisputeRow): Promise<void>;
  updateDispute(id: string, patch: Partial<DbDisputeRow>): Promise<DbDisputeRow | null>;

  // Verifications
  listVerifications(filter?: { userId?: string; status?: VerificationStatus }): Promise<DbVerificationRow[]>;
  getVerificationById(id: string): Promise<DbVerificationRow | null>;
  insertVerification(v: DbVerificationRow): Promise<void>;
  updateVerification(id: string, patch: Partial<DbVerificationRow>): Promise<DbVerificationRow | null>;

  // Notifications, Audit, Support, Files
  listNotifications(userId: string): Promise<DbNotificationRow[]>;
  getNotificationById(id: string): Promise<DbNotificationRow | null>;
  insertNotification(n: DbNotificationRow): Promise<void>;
  markNotificationRead(id: string): Promise<void>;

  listAuditLogs(): Promise<DbAuditRow[]>;
  insertAuditLog(a: DbAuditRow): Promise<void>;

  listSupportTickets(): Promise<DbSupportTicketRow[]>;
  insertSupportTicket(t: DbSupportTicketRow): Promise<void>;

  saveFile(meta: DbFileRow, bytes: Buffer): Promise<void>;
  getFile(id: string): Promise<{ meta: DbFileRow; bytes: Buffer } | null>;
}

export function toSessionUser(row: DbUserRow): SessionUser {
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    email: row.email,
    username: row.username,
    phone: row.phone,
    avatar_url: row.avatar_url,
    auth_provider: row.auth_provider,
    verified: row.verification_status === "verified",
    verification_status: row.verification_status,
    suspended: Boolean(row.suspended),
    city: row.city,
    created_at: row.created_at,
  };
}
