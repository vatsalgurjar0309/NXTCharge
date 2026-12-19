import { z } from "zod";
import { connectorEnum } from "./host";

export const vehicleFormSchema = z.object({
  name: z.string().trim().min(2, "Enter vehicle name").max(80),
  connector: connectorEnum,
  max_kw: z.number().min(0.5).max(350),
  registration_number: z.string().trim().max(24).optional(),
});

export const bookingFormSchema = z.object({
  charger_id: z.string().min(1),
  vehicle_id: z.string().min(1, "Select a vehicle"),
  start_at: z.string().min(1, "Select arrival time"),
  end_at: z.string().min(1, "Select departure time"),
  note: z.string().trim().max(400).optional(),
});
