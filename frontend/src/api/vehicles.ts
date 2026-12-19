import { apiRequest } from "./client";
import type { ConnectorType, Vehicle } from "../types";

export async function listVehicles(): Promise<Vehicle[]> {
  return apiRequest<Vehicle[]>("/vehicles");
}

export async function createVehicle(payload: {
  name: string;
  connector: ConnectorType;
  max_kw: number;
  registration_number?: string;
}): Promise<Vehicle> {
  return apiRequest<Vehicle>("/vehicles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateVehicle(
  id: string,
  patch: Partial<{
    name: string;
    connector: ConnectorType;
    max_kw: number;
    registration_number: string;
  }>,
): Promise<Vehicle> {
  return apiRequest<Vehicle>(`/vehicles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function deleteVehicle(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/vehicles/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
