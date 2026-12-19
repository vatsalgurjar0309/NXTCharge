import { z } from "zod";

export const supportFormSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  email: z.string().trim().email("Enter a valid email"),
  topic: z.enum(["booking", "host_listing", "shield_ai", "account", "setup_enquiry", "other"]),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(1000),
});
