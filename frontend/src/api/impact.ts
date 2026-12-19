import { apiRequest } from "./client";
import type { ImpactStats } from "../types";

export async function getImpactStats(): Promise<ImpactStats> {
  return apiRequest<ImpactStats>("/impact");
}
