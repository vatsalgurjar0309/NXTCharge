import { apiRequest } from "./client";
import type { SupportTicket } from "../types";

export async function submitSupportTicket(payload: {
  name: string;
  email: string;
  topic: "booking" | "host_listing" | "shield_ai" | "account" | "setup_enquiry" | "other";
  message: string;
}): Promise<SupportTicket> {
  return apiRequest<SupportTicket>("/support", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
