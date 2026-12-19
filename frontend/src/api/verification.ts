import { apiRequest } from "./client";
import type { VerificationRequest, VerificationStatus } from "../types";

export async function getMyVerification(): Promise<{
  status: VerificationStatus;
  latestRequest: VerificationRequest | null;
}> {
  return apiRequest("/verification/me");
}

export async function submitVerification(payload: {
  document_type:
    | "aadhaar_masked"
    | "pan"
    | "driving_license"
    | "electricity_bill"
    | "society_noc";
  document_last4: string;
  document_url: string;
}): Promise<VerificationRequest> {
  return apiRequest<VerificationRequest>("/verification", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listAdminVerifications(
  status?: VerificationStatus,
): Promise<VerificationRequest[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest<VerificationRequest[]>(`/admin/verifications${qs}`);
}

export async function reviewVerification(
  id: string,
  status: "verified" | "rejected",
  note?: string,
): Promise<VerificationRequest> {
  return apiRequest<VerificationRequest>(
    `/admin/verifications/${encodeURIComponent(id)}/review`,
    { method: "POST", body: JSON.stringify({ status, note }) },
  );
}
