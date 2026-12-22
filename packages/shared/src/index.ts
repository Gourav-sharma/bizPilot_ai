import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.email().optional(),
  phone: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(4000).optional(),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const createLeadSchema = z.object({
  title: z.string().trim().min(1).max(160),
  customerId: z.string().uuid().optional(),
  source: z.string().trim().max(80).optional(),
  expectedValue: z.number().nonnegative().optional(),
});
export type CreateLeadInput = z.infer<typeof createLeadSchema>;