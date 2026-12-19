import type { ConnectorType } from "./space";

export type BookingStatus =
  | "requested"
  | "approved"
  | "declined"
  | "checked_in"
  | "charging"
  | "completed"
  | "cancelled";

export interface Booking {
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
  charger_name: string;
  space_name: string;
  city: string;
  area: string;
  connector: ConnectorType;
  kw: number;
  driver_name?: string;
  address?: string;
  instructions?: string;
  opening_reading?: number | null;
  closing_reading?: number | null;
  energy_kwh?: number | null;
  cost_paise?: number | null;
  source?: "simulated" | "metered";
}

export interface Payment {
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
  demo: true;
  reference: string;
  created_at: string;
  settled_at: string | null;
}
