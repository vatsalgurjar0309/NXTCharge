import type { VerificationStatus } from "./user";

export interface Review {
  id: string;
  booking_id: string;
  charger_id: string;
  space_id: string;
  user_id: string;
  rating: number;
  comment: string;
  tags: string[];
  host_reply: string | null;
  host_replied_at: string | null;
  created_at: string;
}

export interface Inspection {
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
  issues: string[];
  admin_decision: "pending" | "approved" | "rejected" | "escalated";
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Dispute {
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

export interface VerificationRequest {
  id: string;
  user_id: string;
  document_type:
    | "aadhaar_masked"
    | "pan"
    | "driving_license"
    | "electricity_bill"
    | "society_noc";
  last4: string;
  document_url: string;
  status: VerificationStatus;
  reviewer_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string | null;
  message: string;
  read: number;
  link: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  actor_id: string | null;
  action: string;
  target_id: string;
  details: string | null;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  name: string;
  email: string;
  topic: "booking" | "host_listing" | "shield_ai" | "account" | "setup_enquiry" | "other";
  message: string;
  status: string;
  created_at: string;
}

export interface ImpactStats {
  completedSessions: number;
  totalKwh: number;
  meteredKwh: number;
  simulatedKwh: number;
  activeHubs: number;
  solarShareNote: string;
  sdgAlignment: Array<{ code: string; title: string; status: string }>;
}

export interface AdminPlatformMetrics {
  totalUsers: number;
  totalDrivers: number;
  totalHosts: number;
  totalSpaces: number;
  approvedSpaces: number;
  pendingSpaces: number;
  totalBookings: number;
  completedBookings: number;
  openDisputes: number;
  pendingInspections: number;
  totalEnquiries: number;
  pendingEnquiries: number;
  meteredKwh: number;
  demoGmvPaise: number;
  demoPlatformFeePaise: number;
}
