import type { AvailabilitySchedule, ConnectorType, SessionUser, SpaceStatus, SpaceType } from "../types.ts";

export interface DbSpaceRow {
  id: string;
  host_id: string;
  name: string;
  type: SpaceType;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  pin_code?: string | null;
  contact_phone?: string | null;
  amenities: string;
  photos?: string;
  instructions: string;
  availability: string;
  status: SpaceStatus;
  review_note: string | null;
  enabled: number;
  instant_book: number;
  created_at: string;
}

export interface DbChargerRow {
  id: string;
  space_id: string;
  name: string;
  connector: ConnectorType;
  kw: number;
  price_paise: number;
  solar: number;
  open_hour: number;
  close_hour: number;
  instructions?: string | null;
  status: SpaceStatus;
  enabled: number;
  created_at: string;
}

export interface SerializedCharger {
  id: string;
  space_id: string;
  name: string;
  connector: ConnectorType;
  kw: number;
  price: number;
  price_paise: number;
  solar: boolean;
  open_hour: number;
  close_hour: number;
  status: SpaceStatus;
  enabled: boolean;
  created_at: string;
  instructions?: string;
}

export interface SerializedSpace {
  id: string;
  host_id: string;
  name: string;
  type: SpaceType;
  city: string;
  area: string;
  lat: number;
  lng: number;
  amenities: string[];
  photos: string[];
  availability: AvailabilitySchedule;
  status: SpaceStatus;
  review_note: string | null;
  enabled: boolean;
  instant_book: boolean;
  created_at: string;
  chargers: SerializedCharger[];
  address?: string;
  instructions?: string;
  pin_code?: string | null;
  contact_phone?: string | null;
}

function deterministicHomeOffset(id: string): { dLat: number; dLng: number } {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const latSign = (hash & 1) === 0 ? 1 : -1;
  const lngSign = (hash & 2) === 0 ? 1 : -1;
  return {
    dLat: latSign * 0.01,
    dLng: lngSign * 0.01,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Serializes a Space + nested Chargers while enforcing address/coordinate privacy.
 * Public views omit address/instructions and coarsen coordinates to 2 decimals.
 */
export function serializeSpace(
  space: DbSpaceRow,
  chargers: DbChargerRow[],
  opts: { viewer: SessionUser | null; hasApprovedBooking?: boolean },
): SerializedSpace {
  const viewer = opts.viewer;
  const canSeePrivate =
    viewer?.role === "admin" ||
    viewer?.id === space.host_id ||
    Boolean(opts.hasApprovedBooking);

  const baseLat = round2(space.lat);
  const baseLng = round2(space.lng);
  let publicLat = baseLat;
  let publicLng = baseLng;
  if (!canSeePrivate && space.type === "home") {
    const off = deterministicHomeOffset(space.id);
    publicLat = round2(baseLat + off.dLat);
    publicLng = round2(baseLng + off.dLng);
  }

  const parsedAvail = safeJson<AvailabilitySchedule>(space.availability, {
    timezone: "Asia/Kolkata",
    instantBook: Boolean(space.instant_book),
    blackoutDates: [],
    weekly: {
      mon: { enabled: true, open: "06:00", close: "22:00" },
      tue: { enabled: true, open: "06:00", close: "22:00" },
      wed: { enabled: true, open: "06:00", close: "22:00" },
      thu: { enabled: true, open: "06:00", close: "22:00" },
      fri: { enabled: true, open: "06:00", close: "22:00" },
      sat: { enabled: true, open: "06:00", close: "22:00" },
      sun: { enabled: true, open: "06:00", close: "22:00" },
    },
  });

  const serializedChargers: SerializedCharger[] = chargers.map((c) => {
    const item: SerializedCharger = {
      id: c.id,
      space_id: c.space_id,
      name: c.name,
      connector: c.connector,
      kw: c.kw,
      price: c.price_paise,
      price_paise: c.price_paise,
      solar: Boolean(c.solar),
      open_hour: c.open_hour,
      close_hour: c.close_hour,
      status: c.status,
      enabled: Boolean(c.enabled),
      created_at: c.created_at,
    };
    if (canSeePrivate && c.instructions) {
      item.instructions = c.instructions;
    }
    return item;
  });

  const result: SerializedSpace = {
    id: space.id,
    host_id: space.host_id,
    name: space.name,
    type: space.type,
    city: space.city,
    area: space.area,
    lat: canSeePrivate ? space.lat : publicLat,
    lng: canSeePrivate ? space.lng : publicLng,
    amenities: safeJson<string[]>(space.amenities, []),
    photos: safeJson<string[]>(space.photos, []),
    availability: parsedAvail,
    status: space.status,
    review_note: space.review_note,
    enabled: Boolean(space.enabled),
    instant_book: Boolean(space.instant_book),
    created_at: space.created_at,
    chargers: serializedChargers,
  };

  if (canSeePrivate) {
    result.address = space.address;
    result.instructions = space.instructions;
    result.pin_code = space.pin_code ?? null;
    result.contact_phone = space.contact_phone ?? null;
  }

  return result;
}
