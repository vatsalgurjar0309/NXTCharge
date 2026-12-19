import { apiRequest } from "./client";
import type { Payment } from "../types";

export async function listPayments(): Promise<Payment[]> {
  return apiRequest<Payment[]>("/payments");
}

export async function getBookingPayment(bookingId: string): Promise<Payment | null> {
  return apiRequest<Payment | null>(`/payments/booking/${encodeURIComponent(bookingId)}`);
}

export async function createDemoPaymentIntent(payload: {
  booking_id: string;
  amount_paise: number;
  method: "upi" | "card" | "netbanking" | "wallet";
  upi_id?: string;
}): Promise<Payment> {
  return apiRequest<Payment>("/payments/demo/intent", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function confirmDemoPayment(
  id: string,
  payload: { upi_id?: string; simulate_failure?: boolean } = {},
): Promise<Payment> {
  return apiRequest<Payment>(`/payments/demo/${encodeURIComponent(id)}/confirm`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function refundDemoPayment(id: string, reason?: string): Promise<Payment> {
  return apiRequest<Payment>(`/payments/demo/${encodeURIComponent(id)}/refund`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
