import { z } from "zod";

export const spaceTypeEnum = z.enum([
  "home",
  "mall",
  "cafe_restaurant",
  "hotel",
  "office",
  "parking_lot",
  "society",
]);

export const connectorEnum = z.enum([
  "Type 2",
  "CCS2",
  "Bharat AC",
  "CHAdeMO",
  "3-pin",
]);

const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Time must be HH:MM");

export const dayAvailabilitySchema = z
  .object({
    enabled: z.boolean(),
    open: timeStr,
    close: timeStr,
  })
  .refine((d) => !d.enabled || d.open < d.close, {
    message: "Close time must be after open time when enabled",
  });

export const availabilitySchema = z.object({
  timezone: z.string().trim().min(1),
  instantBook: z.boolean().optional(),
  blackoutDates: z.array(
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  ),
  weekly: z.object({
    mon: dayAvailabilitySchema,
    tue: dayAvailabilitySchema,
    wed: dayAvailabilitySchema,
    thu: dayAvailabilitySchema,
    fri: dayAvailabilitySchema,
    sat: dayAvailabilitySchema,
    sun: dayAvailabilitySchema,
  }),
});

export const spaceStep1Schema = z.object({
  name: z.string().trim().min(3).max(100),
  type: spaceTypeEnum,
  amenities: z.array(z.string().trim().min(1)).default([]),
  photos: z.array(z.string().min(1)).max(5).optional(),
});

export const spaceStep2Schema = z.object({
  city: z.string().trim().min(2).max(60),
  area: z.string().trim().min(2).max(100),
  address: z.string().trim().min(8).max(300),
  lat: z.number().min(5).max(38.5),
  lng: z.number().min(66).max(99),
  pin_code: z.string().trim().max(12).optional(),
  contact_phone: z.string().trim().max(20).optional(),
  instructions: z.string().trim().max(500).optional(),
});

export const spaceStep3Schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  connector: connectorEnum,
  kw: z.number().min(0.5).max(350),
  priceInr: z.number().min(1).max(100),
  solar: z.boolean(),
});

export const editSpaceSchema = z.object({
  name: z.string().trim().min(3).max(100).optional(),
  type: spaceTypeEnum.optional(),
  city: z.string().trim().min(2).max(60).optional(),
  area: z.string().trim().min(2).max(100).optional(),
  address: z.string().trim().min(8).max(300).optional(),
  lat: z.number().min(5).max(38.5).optional(),
  lng: z.number().min(66).max(99).optional(),
  pin_code: z.string().trim().max(12).optional(),
  contact_phone: z.string().trim().max(20).optional(),
  amenities: z.array(z.string()).optional(),
  photos: z.array(z.string().min(1)).max(5).optional(),
  instructions: z.string().trim().max(500).optional(),
  availability: availabilitySchema.optional(),
  enabled: z.boolean().optional(),
});

export const setupEnquiryFormSchema = z.object({
  property_type: z.enum([
    "independent_home",
    "apartment_society",
    "commercial_parking",
    "office_campus",
  ]),
  city: z.string().trim().min(2).max(60),
  area: z.string().trim().min(2).max(100),
  parking_type: z.string().trim().min(2).max(80),
  sanctioned_load_kw: z.number().min(1).max(500),
  preferred_charger: z.enum(["3.3kW AC", "7.4kW Type 2", "22kW Type 2", "30kW+ DC"]),
  permission_confirmed: z.boolean().refine((v) => v === true, {
    message: "Confirm property owner or housing-society permission",
  }),
  contact_phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/, "Enter valid 10–15 digit phone"),
  notes: z.string().trim().max(600).optional(),
});
