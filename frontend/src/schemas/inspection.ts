import { z } from "zod";

export const disputeFormSchema = z.object({
  booking_id: z.string().min(1, "Select a booking"),
  reason: z.string().trim().min(3, "Enter a reason").max(120),
  description: z.string().trim().min(8, "Describe the issue (8+ chars)").max(600),
});
