import { apiRequest } from "./client";
import type { Inspection } from "../types";

export async function listInspections(filters?: {
  bookingId?: string;
  aiStatus?: "clear" | "flagged" | "uncertain";
  adminDecision?: "pending" | "approved" | "rejected" | "escalated";
}): Promise<Inspection[]> {
  const params = new URLSearchParams();
  if (filters?.bookingId) params.set("bookingId", filters.bookingId);
  if (filters?.aiStatus) params.set("aiStatus", filters.aiStatus);
  if (filters?.adminDecision) params.set("adminDecision", filters.adminDecision);
  const qs = params.toString();
  return apiRequest<Inspection[]>(`/inspections${qs ? `?${qs}` : ""}`);
}

export async function submitInspection(payload: {
  booking_id: string;
  charger_id: string;
  beforeImageUrl?: string;
  afterImageUrl?: string | null;
  fileName?: string;
}): Promise<Inspection> {
  return apiRequest<Inspection>("/inspections", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function decideInspection(
  id: string,
  decision: "approved" | "rejected" | "escalated",
  note: string,
): Promise<Inspection> {
  return apiRequest<Inspection>(`/admin/inspections/${encodeURIComponent(id)}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, note }),
  });
}
