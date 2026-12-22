import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.email().optional(),
  phone: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(4000).optional(),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export const updateCustomerSchema = createCustomerSchema.partial();
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

export const leadStatusSchema = z.enum([
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "WON",
  "LOST",
]);
export const createLeadSchema = z.object({
  title: z.string().trim().min(1).max(160),
  customerId: z.string().uuid().optional(),
  source: z.string().trim().max(80).optional(),
  expectedValue: z.number().nonnegative().optional(),
});
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export const updateLeadSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  customerId: z.string().uuid().nullable().optional(),
  source: z.string().trim().max(80).nullable().optional(),
  status: leadStatusSchema.optional(),
  expectedValue: z.number().nonnegative().nullable().optional(),
});
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
