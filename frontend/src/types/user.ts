export type Role = "driver" | "host" | "admin";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";

export interface User {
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

export interface Vehicle {
  id: string;
  user_id: string;
  name: string;
  connector: "Type 2" | "CCS2" | "Bharat AC" | "CHAdeMO" | "3-pin";
  max_kw: number;
  registration_number: string | null;
  created_at: string;
}
