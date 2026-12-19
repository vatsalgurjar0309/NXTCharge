import { apiRequest } from "./client";
import type { EnquiryStatus, SetupEnquiry } from "../types";

export async function listHostEnquiries(): Promise<SetupEnquiry[]> {
  return apiRequest<SetupEnquiry[]>("/host/enquiries");
}

export async function createSetupEnquiry(payload: {
  property_type: "independent_home" | "apartment_society" | "commercial_parking" | "office_campus";
  city: string;
  area: string;
  parking_type: string;
  sanctioned_load_kw: number;
  preferred_charger: "3.3kW AC" | "7.4kW Type 2" | "22kW Type 2" | "30kW+ DC";
  permission_confirmed: boolean;
  contact_phone: string;
  notes?: string;
}): Promise<SetupEnquiry> {
  return apiRequest<SetupEnquiry>("/host/enquiries", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listAdminEnquiries(): Promise<SetupEnquiry[]> {
  return apiRequest<SetupEnquiry[]>("/admin/enquiries");
}

export async function reviewSetupEnquiry(
  id: string,
  payload: {
    status: Exclude<EnquiryStatus, "submitted">;
    partner_name?: string;
    assessment_note: string;
  },
): Promise<SetupEnquiry> {
  return apiRequest<SetupEnquiry>(`/admin/enquiries/${encodeURIComponent(id)}/review`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
