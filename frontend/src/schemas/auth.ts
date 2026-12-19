import { z } from "zod";

export const loginFormSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email, username, or phone."),
  password: z.string().min(10, "Password must be at least 10 characters."),
});

export const registerFormSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Enter a valid mobile number.")
    .optional()
    .or(z.literal("")),
  password: z.string().min(10, "Password must be at least 10 characters.").max(128),
});
