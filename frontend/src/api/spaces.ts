import { apiRequest } from "./client";
import type {
  AvailabilitySchedule,
  ChargerListItem,
  ConnectorType,
  SpaceDetail,
  SpaceType,
} from "../types";

export interface SpaceFilters {
  city?: string;
  type?: SpaceType | "";
  connector?: ConnectorType | "";
  solarOnly?: boolean;
  maxPricePaise?: number;
  query?: string;
  instantBookOnly?: boolean;
}

export async function listPublicSpaces(filters: SpaceFilters = {}): Promise<SpaceDetail[]> {
  const params = new URLSearchParams();
  if (filters.city) params.set("city", filters.city);
  if (filters.type) params.set("type", filters.type);
  if (filters.connector) params.set("connector", filters.connector);
  if (filters.solarOnly) params.set("solarOnly", "true");
  if (filters.maxPricePaise) params.set("maxPricePaise", String(filters.maxPricePaise));
  if (filters.query) params.set("query", filters.query);
  if (filters.instantBookOnly) params.set("instantBookOnly", "true");
  const qs = params.toString();
  return apiRequest<SpaceDetail[]>(`/spaces${qs ? `?${qs}` : ""}`);
}

export function flattenSpacesToChargers(spaces: SpaceDetail[]): ChargerListItem[] {
  const items: ChargerListItem[] = [];
  for (const s of spaces) {
    for (const c of s.chargers) {
      items.push({
        id: c.id,
        space_id: s.id,
        space_name: s.name,
        name: c.name,
        type: s.type,
        city: s.city,
        area: s.area,
        lat: s.lat,
        lng: s.lng,
        connector: c.connector,
        kw: c.kw,
        price_paise: c.price_paise,
        solar: c.solar,
        instant_book: s.instant_book,
        amenities: s.amenities,
        photos: s.photos,
        open_hour: c.open_hour,
        close_hour: c.close_hour,
        status: c.status,
        enabled: c.enabled,
      });
    }
  }
  return items;
}

export async function getPublicSpace(id: string): Promise<SpaceDetail> {
  return apiRequest<SpaceDetail>(`/spaces/${encodeURIComponent(id)}`);
}

export async function getSpaceSlots(
  spaceId: string,
  chargerId?: string,
): Promise<Array<{ start_at: string; end_at: string }>> {
  const qs = chargerId ? `?chargerId=${encodeURIComponent(chargerId)}` : "";
  return apiRequest(`/spaces/${encodeURIComponent(spaceId)}/slots${qs}`);
}

export async function listHostSpaces(): Promise<SpaceDetail[]> {
  return apiRequest<SpaceDetail[]>("/host/spaces");
}

export async function createHostSpace(payload: {
  name: string;
  type: SpaceType;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  pin_code?: string;
  contact_phone?: string;
  amenities: string[];
  photos?: string[];
  instructions?: string;
  availability: AvailabilitySchedule;
}): Promise<SpaceDetail> {
  return apiRequest<SpaceDetail>("/host/spaces", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateHostSpace(
  id: string,
  patch: Partial<SpaceDetail> & { enabled?: boolean },
): Promise<SpaceDetail> {
  return apiRequest<SpaceDetail>(`/host/spaces/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function updateSpaceAvailability(
  id: string,
  availability: AvailabilitySchedule,
): Promise<SpaceDetail> {
  return apiRequest<SpaceDetail>(`/host/spaces/${encodeURIComponent(id)}/availability`, {
    method: "PUT",
    body: JSON.stringify(availability),
  });
}

export async function addChargerToSpace(
  spaceId: string,
  payload: {
    name: string;
    connector: ConnectorType;
    kw: number;
    price: number;
    solar: boolean;
    open_hour: number;
    close_hour: number;
    instructions?: string;
  },
): Promise<{ id: string }> {
  return apiRequest<{ id: string }>(
    `/host/spaces/${encodeURIComponent(spaceId)}/chargers`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export async function toggleCharger(
  spaceId: string,
  chargerId: string,
  enabled: boolean,
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/host/spaces/${encodeURIComponent(spaceId)}/chargers/${encodeURIComponent(chargerId)}`,
    { method: "PATCH", body: JSON.stringify({ enabled }) },
  );
}
