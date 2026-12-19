import { z } from "zod";
import { connectorEnum, spaceTypeEnum } from "./host.ts";

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    role: z.enum(["driver", "host"]),
    email: z.string().trim().email().optional(),
    username: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_.-]{3,30}$/)
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9]{10,15}$/)
      .optional(),
    password: z.string().min(10).max(128),
    city: z.string().trim().min(2).max(60).optional(),
  })
  .refine((d) => Boolean(d.email || d.username || d.phone), {
    message: "Provide at least an email, username, or phone number.",
  });

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).optional(),
    email: z.string().trim().optional(),
    username: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(10).max(128),
  })
  .refine((d) => Boolean(d.identifier || d.email || d.username || d.phone), {
    message: "Identifier is required.",
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/)
    .optional(),
  avatar_url: z.string().min(1).nullable().optional(),
  role: z.enum(["driver", "host"]).optional(),
  city: z.string().trim().min(2).max(60).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10).max(128),
});

export const vehicleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  connector: connectorEnum,
  max_kw: z.number().min(0.5).max(350),
  registration_number: z.string().trim().max(24).optional(),
});

export const spaceFilterSchema = z.object({
  city: z.string().optional(),
  type: spaceTypeEnum.optional(),
  connector: connectorEnum.optional(),
  solarOnly: z.coerce.boolean().optional(),
  maxPricePaise: z.coerce.number().int().positive().optional(),
  query: z.string().optional(),
  instantBookOnly: z.coerce.boolean().optional(),
});

export const bookingStatusEnum = z.enum([
  "requested",
  "approved",
  "declined",
  "checked_in",
  "charging",
  "completed",
  "cancelled",
]);

export const createBookingSchema = z.object({
  charger_id: z.string().min(1),
  vehicle_id: z.string().min(1),
  vehicle_name: z.string().optional(),
  start_at: z.string().datetime(),
  end_at: z.string().datetime(),
  note: z.string().trim().max(400).optional(),
});

export const demoPaymentIntentSchema = z
  .object({
    booking_id: z.string().min(1),
    amount_paise: z.number().int().positive(),
    method: z.enum(["upi", "card", "netbanking", "wallet"]),
    upi_id: z.string().trim().optional(),
  })
  .refine((d) => d.method !== "upi" || Boolean(d.upi_id?.includes("@")), {
    message: "Valid UPI ID is required for UPI payments",
  });

export const createReviewSchema = z.object({
  booking_id: z.string().min(1),
  charger_id: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(400),
  tags: z.array(z.string()).optional(),
});

export const createInspectionSchema = z.object({
  booking_id: z.string().min(1),
  charger_id: z.string().min(1),
  beforeImageUrl: z.string().min(1).optional(),
  afterImageUrl: z.string().min(1).nullable().optional(),
  fileName: z.string().optional(),
});

export const createDisputeSchema = z.object({
  booking_id: z.string().min(1),
  reason: z.string().trim().min(3).max(120),
  description: z.string().trim().min(8).max(600),
  inspection_id: z.string().nullable().optional(),
  evidence_url: z.string().nullable().optional(),
});

export const createVerificationSchema = z.object({
  document_type: z.enum([
    "aadhaar_masked",
    "pan",
    "driving_license",
    "electricity_bill",
    "society_noc",
  ]),
  document_last4: z.string().regex(/^\d{4}$/),
  document_url: z.string().min(1),
});

export const assistantSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(500),
      }),
    )
    .min(1)
    .max(20),
  userRole: z.enum(["guest", "driver", "host", "admin"]),
  currentPath: z.string().max(200),
});

export const supportTicketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  topic: z.enum(["booking", "host_listing", "shield_ai", "account", "setup_enquiry", "other"]),
  message: z.string().trim().min(10).max(1000),
});
