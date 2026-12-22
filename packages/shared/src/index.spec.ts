import { describe, expect, it } from "vitest";
import {
  createCustomerSchema,
  createLeadSchema,
  leadStatusSchema,
  updateLeadSchema,
  documentItemSchema,
  recordPaymentSchema,
} from "./index.js";

describe("shared request schemas", () => {
  it("accepts a valid customer", () => {
    expect(createCustomerSchema.safeParse({ name: "Acme Stores" }).success).toBe(true);
  });

  it("rejects an empty customer name", () => {
    expect(createCustomerSchema.safeParse({ name: " " }).success).toBe(false);
  });

  it("accepts a lead with a non-negative expected value", () => {
    expect(createLeadSchema.safeParse({ title: "Website redesign", expectedValue: 12000 }).success).toBe(true);
  });

  it("rejects an unsupported lead status", () => {
    expect(leadStatusSchema.safeParse("ARCHIVED").success).toBe(false);
  });

  it("allows clearing an optional customer relationship on lead update", () => {
    expect(updateLeadSchema.safeParse({ customerId: null }).success).toBe(true);
  });

  it("rejects document unit prices with more than two decimals", () => {
    expect(documentItemSchema.safeParse({ description: "Consulting", quantity: 1, unitPrice: 99.999 }).success).toBe(false);
  });

  it("rejects payment amounts with more than two decimals", () => {
    expect(recordPaymentSchema.safeParse({ invoiceId: "00000000-0000-4000-8000-000000000001", amount: 25.555 }).success).toBe(false);
  });
});