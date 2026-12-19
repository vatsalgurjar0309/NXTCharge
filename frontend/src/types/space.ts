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
export type EnquiryStatus =
  | "submitted"
  | "under_assessment"
  | "partner_referred"
  | "ready_to_list"
  | "closed";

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

export interface Charger {
  id: string;
  space_id: string;
  name: string;
  connector: ConnectorType;
  kw: number;
  price: number;
  price_paise: number;
  solar: boolean;
  open_hour: number;
  close_hour: number;
  status: SpaceStatus;
  enabled: boolean;
  created_at: string;
  instructions?: string;
}

export interface SpaceDetail {
  id: string;
  host_id: string;
  name: string;
  type: SpaceType;
  city: string;
  area: string;
  lat: number;
  lng: number;
  amenities: string[];
  photos: string[];
  availability: AvailabilitySchedule;
  status: SpaceStatus;
  review_note: string | null;
  enabled: boolean;
  instant_book: boolean;
  created_at: string;
  chargers: Charger[];
  address?: string;
  instructions?: string;
  pin_code?: string | null;
  contact_phone?: string | null;
}

export interface ChargerListItem {
  id: string;
  space_id: string;
  space_name: string;
  name: string;
  type: SpaceType;
  city: string;
  area: string;
  lat: number;
  lng: number;
  connector: ConnectorType;
  kw: number;
  price_paise: number;
  solar: boolean;
  instant_book: boolean;
  amenities: string[];
  photos: string[];
  open_hour: number;
  close_hour: number;
  status: SpaceStatus;
  enabled: boolean;
}

export interface SetupEnquiry {
  id: string;
  host_id: string;
  property_type: "independent_home" | "apartment_society" | "commercial_parking" | "office_campus";
  city: string;
  area: string;
  parking_type: string;
  sanctioned_load_kw: number;
  preferred_charger: "3.3kW AC" | "7.4kW Type 2" | "22kW Type 2" | "30kW+ DC";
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
