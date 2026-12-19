import { apiRequest } from "./client";
import type { Dispute } from "../types";

export async function listDisputes(): Promise<Dispute[]> {
  return apiRequest<Dispute[]>("/disputes");
}

export async function createDispute(payload: {
  booking_id: string;
  reason: string;
  description: string;
  inspection_id?: string | null;
  evidence_url?: string | null;
}): Promise<Dispute> {
  return apiRequest<Dispute>("/disputes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listAdminDisputes(): Promise<Dispute[]> {
  return apiRequest<Dispute[]>("/admin/disputes");
}

export async function resolveDispute(
  id: string,
  status: "under_review" | "resolved" | "dismissed",
  resolution_note: string,
): Promise<Dispute> {
  return apiRequest<Dispute>(`/admin/disputes/${encodeURIComponent(id)}/resolve`, {
    method: "POST",
    body: JSON.stringify({ status, resolution_note }),
  });
}
