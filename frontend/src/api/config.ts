export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export const MAP_STYLE_URL =
  import.meta.env.VITE_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty";

const flag = (v: string | undefined) => v === "true";

export const MOCK_FLAGS = {
  auth: flag(import.meta.env.VITE_MOCK_AUTH),
  chargers: flag(import.meta.env.VITE_MOCK_CHARGERS),
  vehicles: flag(import.meta.env.VITE_MOCK_VEHICLES),
  bookings: flag(import.meta.env.VITE_MOCK_BOOKINGS),
  notifications: flag(import.meta.env.VITE_MOCK_NOTIFICATIONS),
  impact: flag(import.meta.env.VITE_MOCK_IMPACT),
  spaces: flag(import.meta.env.VITE_MOCK_SPACES),
  hostApproval: flag(import.meta.env.VITE_MOCK_HOST_APPROVAL),
  payments: flag(import.meta.env.VITE_MOCK_PAYMENTS),
  reviews: flag(import.meta.env.VITE_MOCK_REVIEWS),
  inspections: flag(import.meta.env.VITE_MOCK_INSPECTIONS),
  adminExtras: flag(import.meta.env.VITE_MOCK_ADMIN_EXTRAS),
  verification: flag(import.meta.env.VITE_MOCK_VERIFICATION),
  disputes: flag(import.meta.env.VITE_MOCK_DISPUTES),
  assistant: flag(import.meta.env.VITE_MOCK_ASSISTANT),
  support: flag(import.meta.env.VITE_MOCK_SUPPORT),
  uploads: flag(import.meta.env.VITE_MOCK_UPLOADS),
  enquiries: flag(import.meta.env.VITE_MOCK_ENQUIRIES),
};
