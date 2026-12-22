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


export const documentStatusSchema = z.enum(["DRAFT", "ISSUED", "VOID"]);

export const documentItemSchema = z.object({
  description: z.string().trim().min(1).max(240),
  quantity: z.number().positive().max(1000000).refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7, "Quantity supports up to 3 decimal places."),
  unitPrice: z.number().nonnegative().max(1000000000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, "Unit price supports up to 2 decimal places."),
  taxRate: z.number().min(0).max(100).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, "Tax rate supports up to 2 decimal places.").optional(),
});
export type DocumentItemInput = z.infer<typeof documentItemSchema>;

export const createQuotationSchema = z.object({
  customerId: z.string().uuid(),
  items: z.array(documentItemSchema).min(1).max(100),
});
export type CreateQuotationInput = z.infer<typeof createQuotationSchema>;

export const createInvoiceSchema = z.object({
  customerId: z.string().uuid(),
  dueDate: z.iso.date().optional(),
  items: z.array(documentItemSchema).min(1).max(100),
});
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export const recordPaymentSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.number().positive().max(1000000000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, "Payment amount supports up to 2 decimal places."),
  method: z.string().trim().max(40).optional(),
  reference: z.string().trim().max(120).optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
