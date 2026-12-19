import type { SpaceType } from "../types";

export function formatInrFromPaise(paise: number): string {
  const inr = paise / 100;
  return `₹${inr.toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

/** Converts an `YYYY-MM-DDTHH:mm` IST datetime-local string to ISO UTC. */
export function istInputToUtcIso(localStr: string): string {
  if (!localStr) return "";
  const normalized = localStr.length === 16 ? `${localStr}:00` : localStr;
  const d = new Date(`${normalized}+05:30`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

export function utcToIstInput(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

export const SPACE_TYPE_LABELS: Record<SpaceType, string> = {
  home: "Home / Villa",
  mall: "Mall & Retail",
  cafe_restaurant: "Café & Restaurant",
  hotel: "Hotel & Stay",
  office: "Office Campus",
  parking_lot: "Parking Hub",
  society: "Apartment Society",
};
