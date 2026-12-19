import { apiRequest } from "./client";

export interface CityCoord {
  city: string;
  state: string;
  lat: number;
  lng: number;
}

export interface AddressSuggestion {
  label: string;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
}

export const INDIA_CENTER = { lat: 21.1458, lng: 79.0882, zoom: 4.3 };

export const INDIAN_CITIES: CityCoord[] = [
  { city: "Indore", state: "Madhya Pradesh", lat: 22.7196, lng: 75.8577 },
  { city: "Bengaluru", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { city: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { city: "Delhi", state: "Delhi NCR", lat: 28.6139, lng: 77.209 },
  { city: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567 },
  { city: "Hyderabad", state: "Telangana", lat: 17.385, lng: 78.4867 },
  { city: "Chennai", state: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
  { city: "Ahmedabad", state: "Gujarat", lat: 23.0225, lng: 72.5714 },
  { city: "Jaipur", state: "Rajasthan", lat: 26.9124, lng: 75.7873 },
  { city: "Kochi", state: "Kerala", lat: 9.9312, lng: 76.2673 },
  { city: "Chandigarh", state: "Chandigarh", lat: 30.7333, lng: 76.7794 },
  { city: "Bhopal", state: "Madhya Pradesh", lat: 23.2599, lng: 77.4126 },
];

export function findCityCoord(cityName: string): CityCoord | undefined {
  const lower = cityName.trim().toLowerCase();
  return INDIAN_CITIES.find((c) => c.city.toLowerCase() === lower);
}

export async function searchAddressSuggestions(
  query: string,
): Promise<{ provider: string; suggestions: AddressSuggestion[] }> {
  return apiRequest(`/geo/search?q=${encodeURIComponent(query)}`);
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number,
): Promise<{ provider: string; city: string; area: string; address: string; lat: number; lng: number }> {
  return apiRequest(`/geo/reverse?lat=${lat}&lng=${lng}`);
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
