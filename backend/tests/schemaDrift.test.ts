import { describe, expect, it } from "vitest";
import * as frontendHostSchemas from "../../frontend/src/schemas/host";
import * as backendHostSchemas from "../src/schemas/host";

const VALID_AVAILABILITY = {
  timezone: "Asia/Kolkata",
  instantBook: true,
  blackoutDates: ["2026-12-25", "2027-01-26"],
  weekly: {
    mon: { enabled: true, open: "06:00", close: "22:00" },
    tue: { enabled: true, open: "06:00", close: "22:00" },
    wed: { enabled: false, open: "09:00", close: "09:00" },
    thu: { enabled: true, open: "06:00", close: "22:00" },
    fri: { enabled: true, open: "06:00", close: "22:00" },
    sat: { enabled: true, open: "07:00", close: "21:00" },
    sun: { enabled: false, open: "08:00", close: "18:00" },
  },
};

describe("Frontend/Backend shared host schema parity", () => {
  it("keeps identical shape keys across copied host Zod schemas", () => {
    const names = [
      "spaceStep1Schema",
      "spaceStep2Schema",
      "spaceStep3Schema",
      "editSpaceSchema",
      "availabilitySchema",
    ] as const;

    for (const name of names) {
      const fKeys = Object.keys(frontendHostSchemas[name].shape).sort();
      const bKeys = Object.keys(backendHostSchemas[name].shape).sort();
      expect(bKeys).toEqual(fKeys);
    }

    const fDays = Object.keys(frontendHostSchemas.availabilitySchema.shape.weekly.shape).sort();
    const bDays = Object.keys(backendHostSchemas.availabilitySchema.shape.weekly.shape).sort();
    expect(bDays).toEqual(fDays);
  });

  it("matches validation pass/fail identically for bounds, India coords, and availability", () => {
    const step2Cases = [
      { city: "Indore", area: "Vijay Nagar", address: "42 Scheme 54, Indore", lat: 22.7533, lng: 75.8937 },
      { city: "Indore", area: "Vijay Nagar", address: "42 Scheme 54, Indore", lat: 4.5, lng: 75.8 },
      { city: "Indore", area: "Vijay Nagar", address: "42 Scheme 54, Indore", lat: 22.7, lng: 102.0 },
      { city: "Indore", area: "Vijay Nagar", address: "Short", lat: 22.7, lng: 75.8 },
    ];
    for (const c of step2Cases) {
      expect(backendHostSchemas.spaceStep2Schema.safeParse(c).success).toBe(
        frontendHostSchemas.spaceStep2Schema.safeParse(c).success,
      );
    }

    const step3Cases = [
      { connector: "Type 2", kw: 7.4, priceInr: 14, solar: true },
      { connector: "CCS2", kw: 0.4, priceInr: 14, solar: false },
      { connector: "CCS2", kw: 351, priceInr: 14, solar: false },
      { connector: "Type 2", kw: 7.4, priceInr: 0.5, solar: false },
      { connector: "Type 2", kw: 7.4, priceInr: 101, solar: false },
    ];
    for (const c of step3Cases) {
      expect(backendHostSchemas.spaceStep3Schema.safeParse(c).success).toBe(
        frontendHostSchemas.spaceStep3Schema.safeParse(c).success,
      );
    }

    const availCases = [
      VALID_AVAILABILITY,
      {
        ...VALID_AVAILABILITY,
        blackoutDates: ["25-12-2026"],
      },
      {
        ...VALID_AVAILABILITY,
        weekly: {
          ...VALID_AVAILABILITY.weekly,
          mon: { enabled: true, open: "22:00", close: "06:00" },
        },
      },
    ];
    for (const c of availCases) {
      expect(backendHostSchemas.availabilitySchema.safeParse(c).success).toBe(
        frontendHostSchemas.availabilitySchema.safeParse(c).success,
      );
    }
  });
});
