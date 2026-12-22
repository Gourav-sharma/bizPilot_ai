import { describe, expect, it } from "vitest";
import { calculateDocumentItems } from "./document-calculator.js";

describe("calculateDocumentItems", () => {
  it("calculates subtotal, tax and total using two-decimal rounding", () => {
    const result = calculateDocumentItems([
      { description: "Consulting", quantity: 2, unitPrice: 100, taxRate: 10 },
      { description: "Support", quantity: 1, unitPrice: 50, taxRate: 5 },
    ]);

    expect(result.subtotal.toFixed(2)).toBe("250.00");
    expect(result.taxTotal.toFixed(2)).toBe("22.50");
    expect(result.total.toFixed(2)).toBe("272.50");
    expect(result.items).toHaveLength(2);
  });

  it("preserves fractional quantities to three decimal places", () => {
    const result = calculateDocumentItems([
      { description: "Material", quantity: 1.125, unitPrice: 80, taxRate: 0 },
    ]);

    expect(result.subtotal.toFixed(2)).toBe("90.00");
    expect(result.total.toFixed(2)).toBe("90.00");
  });
});