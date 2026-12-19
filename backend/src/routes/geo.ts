import { Router } from "express";
import { z } from "zod";
import type {} from "../middleware/context.ts";
import { parseQuery } from "../middleware/errors.ts";

const router = Router();

export interface GeoSuggestion {
  label: string;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
}

const LOCAL_INDIA_PLACES: GeoSuggestion[] = [
  { label: "Vijay Nagar, Indore, Madhya Pradesh", city: "Indore", area: "Vijay Nagar", address: "Scheme No 54, Vijay Nagar, Indore, Madhya Pradesh 452010", lat: 22.7533, lng: 75.8937 },
  { label: "Mangliya, Indore, Madhya Pradesh", city: "Indore", area: "Mangliya", address: "AB Road, Mangliya, Indore, Madhya Pradesh 453771", lat: 22.8012, lng: 75.9255 },
  { label: "New Palasia, Indore, Madhya Pradesh", city: "Indore", area: "Palasia", address: "New Palasia, Indore, Madhya Pradesh 452001", lat: 22.7244, lng: 75.8839 },
  { label: "Indiranagar, Bengaluru, Karnataka", city: "Bengaluru", area: "Indiranagar", address: "100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038", lat: 12.9784, lng: 77.6408 },
  { label: "Koramangala, Bengaluru, Karnataka", city: "Bengaluru", area: "Koramangala", address: "4th Block, Koramangala, Bengaluru, Karnataka 560034", lat: 12.9352, lng: 77.6245 },
  { label: "HSR Layout, Bengaluru, Karnataka", city: "Bengaluru", area: "HSR Layout", address: "27th Main Road, Sector 1, HSR Layout, Bengaluru, Karnataka 560102", lat: 12.9121, lng: 77.6446 },
  { label: "Bandra West, Mumbai, Maharashtra", city: "Mumbai", area: "Bandra West", address: "Hill Road, Bandra West, Mumbai, Maharashtra 400050", lat: 19.0607, lng: 72.8295 },
  { label: "Powai, Mumbai, Maharashtra", city: "Mumbai", area: "Powai", address: "Hiranandani Gardens, Powai, Mumbai, Maharashtra 400076", lat: 19.1197, lng: 72.9051 },
  { label: "Vasant Kunj, New Delhi, Delhi", city: "Delhi", area: "Vasant Kunj", address: "Sector C, Vasant Kunj, New Delhi 110070", lat: 28.5293, lng: 77.1538 },
  { label: "Koregaon Park, Pune, Maharashtra", city: "Pune", area: "Koregaon Park", address: "Lane 7, Koregaon Park, Pune, Maharashtra 411001", lat: 18.5362, lng: 73.894 },
  { label: "Jubilee Hills, Hyderabad, Telangana", city: "Hyderabad", area: "Jubilee Hills", address: "Road No 36, Jubilee Hills, Hyderabad, Telangana 500033", lat: 17.4319, lng: 78.4095 },
  { label: "Adyar, Chennai, Tamil Nadu", city: "Chennai", area: "Adyar", address: "Gandhi Nagar, Adyar, Chennai, Tamil Nadu 600020", lat: 13.0067, lng: 80.2565 },
];

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state_district?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  road?: string;
  state?: string;
}

function mapNominatim(item: {
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}): GeoSuggestion {
  const a = item.address || {};
  const city = a.city || a.town || a.state_district || a.county || a.state || "Indore";
  const area = a.neighbourhood || a.suburb || a.quarter || a.village || a.road || city;
  return {
    label: item.display_name,
    city,
    area,
    address: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
  };
}

router.get("/geo/search", async (req, res) => {
  const q = parseQuery(z.object({ q: z.string().trim().min(2).max(160) }), req, res);
  if (!q) return;

  const googleKey = req.appConfig.googleMapsApiKey;
  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q.q)}&components=country:IN&key=${encodeURIComponent(googleKey)}`;
      const gRes = await fetch(url);
      if (gRes.ok) {
        const gJson = (await gRes.json()) as {
          results?: Array<{
            formatted_address: string;
            geometry: { location: { lat: number; lng: number } };
            address_components: Array<{ long_name: string; types: string[] }>;
          }>;
        };
        if (gJson.results?.length) {
          const suggestions: GeoSuggestion[] = gJson.results.slice(0, 6).map((r) => {
            const findComp = (t: string) =>
              r.address_components.find((c) => c.types.includes(t))?.long_name;
            const city = findComp("locality") || findComp("administrative_area_level_2") || "Indore";
            const area = findComp("sublocality_level_1") || findComp("neighborhood") || city;
            return {
              label: r.formatted_address,
              city,
              area,
              address: r.formatted_address,
              lat: r.geometry.location.lat,
              lng: r.geometry.location.lng,
            };
          });
          res.json({ provider: "google", suggestions });
          return;
        }
      }
    } catch {
      // Fall through to Nominatim / local fallback
    }
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=6&q=${encodeURIComponent(q.q)}`;
    const nRes = await fetch(nomUrl, {
      headers: { "User-Agent": "ChargeGhar/1.0 (residential-ev-platform)" },
    });
    if (nRes.ok) {
      const rows = (await nRes.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
        address?: NominatimAddress;
      }>;
      if (rows.length > 0) {
        res.json({ provider: "nominatim", suggestions: rows.map(mapNominatim) });
        return;
      }
    }
  } catch {
    // Offline fallback below
  }

  const lower = q.q.toLowerCase();
  const local = LOCAL_INDIA_PLACES.filter((p) =>
    `${p.label} ${p.address}`.toLowerCase().includes(lower),
  );
  res.json({ provider: "local", suggestions: local.slice(0, 6) });
});

router.get("/geo/reverse", async (req, res) => {
  const q = parseQuery(
    z.object({
      lat: z.coerce.number().min(5).max(38.5),
      lng: z.coerce.number().min(66).max(99),
    }),
    req,
    res,
  );
  if (!q) return;

  const googleKey = req.appConfig.googleMapsApiKey;
  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${q.lat},${q.lng}&key=${encodeURIComponent(googleKey)}`;
      const gRes = await fetch(url);
      if (gRes.ok) {
        const gJson = (await gRes.json()) as {
          results?: Array<{
            formatted_address: string;
            address_components: Array<{ long_name: string; types: string[] }>;
          }>;
        };
        const first = gJson.results?.[0];
        if (first) {
          const findComp = (t: string) =>
            first.address_components.find((c) => c.types.includes(t))?.long_name;
          const city = findComp("locality") || findComp("administrative_area_level_2") || "Indore";
          const area = findComp("sublocality_level_1") || findComp("neighborhood") || city;
          res.json({
            provider: "google",
            city,
            area,
            address: first.formatted_address,
            lat: q.lat,
            lng: q.lng,
          });
          return;
        }
      }
    } catch {
      // Fall through to Nominatim / local fallback
    }
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${q.lat}&lon=${q.lng}`;
    const nRes = await fetch(nomUrl, {
      headers: { "User-Agent": "ChargeGhar/1.0 (residential-ev-platform)" },
    });
    if (nRes.ok) {
      const row = (await nRes.json()) as {
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: NominatimAddress;
      };
      if (row.display_name) {
        const mapped = mapNominatim({
          display_name: row.display_name,
          lat: String(q.lat),
          lon: String(q.lng),
          address: row.address,
        });
        res.json({ provider: "nominatim", ...mapped });
        return;
      }
    }
  } catch {
    // Offline fallback below
  }

  let nearest = LOCAL_INDIA_PLACES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const p of LOCAL_INDIA_PLACES) {
    const d = Math.hypot(p.lat - q.lat, p.lng - q.lng);
    if (d < bestDist) {
      bestDist = d;
      nearest = p;
    }
  }
  res.json({
    provider: "local",
    city: nearest.city,
    area: nearest.area,
    address: `Near ${nearest.area}, ${nearest.city} (${q.lat.toFixed(4)}, ${q.lng.toFixed(4)})`,
    lat: q.lat,
    lng: q.lng,
  });
});

export default router;
