import { apiRequest } from "./client";
import type { Notification } from "../types";

export async function listNotifications(): Promise<Notification[]> {
  return apiRequest<Notification[]>("/notifications");
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}
