import { apiRequest } from "./client";
import type {
  AdminPlatformMetrics,
  AuditEntry,
  Booking,
  Payment,
  Role,
  SpaceDetail,
  SpaceStatus,
  SupportTicket,
  User,
} from "../types";

export async function getAdminMetrics(): Promise<AdminPlatformMetrics> {
  return apiRequest<AdminPlatformMetrics>("/admin/metrics");
}

export async function listAdminSpaces(status?: SpaceStatus): Promise<SpaceDetail[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest<SpaceDetail[]>(`/admin/spaces${qs}`);
}

export async function reviewAdminSpace(
  id: string,
  status: "approved" | "rejected" | "suspended",
  note?: string,
): Promise<SpaceDetail> {
  return apiRequest<SpaceDetail>(`/admin/spaces/${encodeURIComponent(id)}/review`, {
    method: "POST",
    body: JSON.stringify({ status, note }),
  });
}

export async function listAdminUsers(role?: Role): Promise<User[]> {
  const qs = role ? `?role=${encodeURIComponent(role)}` : "";
  return apiRequest<User[]>(`/admin/users${qs}`);
}

export async function setUserSuspension(
  id: string,
  suspended: boolean,
  note?: string,
): Promise<User> {
  return apiRequest<User>(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ suspended, note }),
  });
}

export async function listAdminBookings(): Promise<Booking[]> {
  return apiRequest<Booking[]>("/admin/bookings");
}

export async function listAdminPayments(): Promise<Payment[]> {
  return apiRequest<Payment[]>("/admin/payments");
}

export async function listAuditLogs(): Promise<AuditEntry[]> {
  return apiRequest<AuditEntry[]>("/admin/audit");
}

export async function listSupportTickets(): Promise<SupportTicket[]> {
  return apiRequest<SupportTicket[]>("/admin/support");
}
