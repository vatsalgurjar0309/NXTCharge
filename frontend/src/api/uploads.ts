import { apiRequest } from "./client";

export type UploadPurpose =
  | "inspection_before"
  | "inspection_after"
  | "dispute_evidence"
  | "kyc_demo"
  | "space_photo"
  | "avatar";

export async function uploadImage(
  file: File,
  purpose: UploadPurpose,
): Promise<{ id: string; url: string }> {
  const form = new FormData();
  form.append("file", file);
  form.append("purpose", purpose);
  return apiRequest<{ id: string; url: string }>("/uploads", {
    method: "POST",
    body: form,
  });
}
