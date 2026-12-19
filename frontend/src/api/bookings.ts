import { apiRequest } from "./client";
import type { Booking, BookingStatus } from "../types";

export async function listDriverBookings(): Promise<Booking[]> {
  return apiRequest<Booking[]>("/bookings");
}

export async function createBooking(payload: {
  charger_id: string;
  vehicle_id: string;
  vehicle_name?: string;
  start_at: string;
  end_at: string;
  note?: string;
}): Promise<Booking> {
  return apiRequest<Booking>("/bookings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function cancelBooking(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/bookings/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function listHostBookings(status?: BookingStatus): Promise<Booking[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest<Booking[]>(`/host/bookings${qs}`);
}

export async function approveBooking(id: string, note?: string): Promise<Booking> {
  return apiRequest<Booking>(`/host/bookings/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

export async function declineBooking(id: string, reason: string): Promise<Booking> {
  return apiRequest<Booking>(`/host/bookings/${encodeURIComponent(id)}/decline`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function checkInBooking(id: string, access_code: string): Promise<Booking> {
  return apiRequest<Booking>(`/host/bookings/${encodeURIComponent(id)}/check-in`, {
    method: "POST",
    body: JSON.stringify({ access_code }),
  });
}

export async function startBookingSession(id: string, reading: number): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/host/bookings/${encodeURIComponent(id)}/start`, {
    method: "POST",
    body: JSON.stringify({ reading }),
  });
}

export async function finishBookingSession(id: string, reading: number): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/host/bookings/${encodeURIComponent(id)}/finish`, {
    method: "POST",
    body: JSON.stringify({ reading }),
  });
}
