import { z } from "zod";

export const rejectSpaceSchema = z.object({
  note: z.string().trim().min(5, "Rejection reason must be at least 5 characters.").max(300),
});

export const adminCaseDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected", "escalated"]),
  note: z.string().trim().min(5, "Decision note is required (5+ chars).").max(400),
});
