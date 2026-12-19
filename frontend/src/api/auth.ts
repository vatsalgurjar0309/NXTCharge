import { apiRequest } from "./client";
import { API_BASE_URL } from "./config";
import type { User } from "../types";

export async function getMe(): Promise<User | null> {
  const res = await apiRequest<{ user: User | null }>("/me");
  return res.user;
}

export async function updateMe(patch: {
  name?: string;
  phone?: string;
  avatar_url?: string | null;
  role?: "driver" | "host";
  city?: string;
}): Promise<User> {
  const res = await apiRequest<{ user: User }>("/me", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return res.user;
}

export async function deleteMe(password?: string): Promise<void> {
  await apiRequest<{ ok: boolean }>("/me", {
    method: "DELETE",
    body: JSON.stringify({ password }),
  });
}

export async function getAuthProviders(): Promise<{
  google: boolean;
  googleClientId: string | null;
}> {
  return apiRequest("/auth/providers");
}

export function getGoogleAuthUrl(role: "driver" | "host"): string {
  return `${API_BASE_URL}/auth/google?role=${encodeURIComponent(role)}`;
}

export async function login(identifier: string, password: string): Promise<User> {
  const res = await apiRequest<{ user: User }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
  return res.user;
}

export async function register(input: {
  name: string;
  role: "driver" | "host";
  email?: string;
  username?: string;
  phone?: string;
  password: string;
  city?: string;
}): Promise<User> {
  const res = await apiRequest<{ user: User }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await apiRequest<{ ok: boolean }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function logout(): Promise<void> {
  await apiRequest<{ ok: boolean }>("/auth/logout", {
    method: "POST",
    body: JSON.stringify({}),
  });
}
