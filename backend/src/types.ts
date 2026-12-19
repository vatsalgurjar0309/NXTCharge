export type Role = "driver" | "host" | "admin";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type SpaceType =
  | "home"
  | "mall"
  | "cafe_restaurant"
  | "hotel"
  | "office"
  | "parking_lot"
  | "society";
export type ConnectorType = "Type 2" | "CCS2" | "Bharat AC" | "CHAdeMO" | "3-pin";
export type SpaceStatus = "pending" | "approved" | "rejected" | "suspended";
export type BookingStatus =
  | "requested"
  | "approved"
  | "declined"
  | "checked_in"
  | "charging"
  | "completed"
  | "cancelled";
export type EnquiryStatus =
  | "submitted"
  | "under_assessment"
  | "partner_referred"
  | "ready_to_list"
  | "closed";

export interface SessionUser {
  id: string;
  role: Role;
  name: string;
  email: string | null;
  username: string | null;
  phone: string | null;
  avatar_url: string | null;
  auth_provider: "local" | "google";
  verified: boolean;
  verification_status: VerificationStatus;
  suspended: boolean;
  city: string;
  created_at: string;
}

export interface DayAvailability {
  enabled: boolean;
  open: string;
  close: string;
}

export interface AvailabilitySchedule {
  timezone: string;
  instantBook?: boolean;
  blackoutDates: string[];
  weekly: Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", DayAvailability>;
}

export interface AppConfig {
  port: number;
  appOrigin: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  supabaseStorageBucket: string;
  sessionPepper: string;
  localDbPath: string;
  googleClientId: string;
  googleClientSecret: string;
  googleRedirectUri: string;
  groqApiKey: string;
  groqModel: string;
  geminiApiKey: string;
  geminiModel: string;
  googleMapsApiKey: string;
}
