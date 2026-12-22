import { Prisma } from "@prisma/client";
import type { DocumentItemInput } from "@bizpilot/shared";

export type CalculatedDocumentItem = {
  description: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  taxRate: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
};

export function calculateDocumentItems(items: DocumentItemInput[]) {
  const calculatedItems: CalculatedDocumentItem[] = items.map((item) => {
    const quantity = new Prisma.Decimal(item.quantity.toString());
    const unitPrice = new Prisma.Decimal(item.unitPrice.toString());
    const taxRate = new Prisma.Decimal((item.taxRate ?? 0).toString());
    const base = quantity.mul(unitPrice).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const tax = base.mul(taxRate).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    return {
      description: item.description,
      quantity,
      unitPrice,
      taxRate,
      lineTotal: base.plus(tax).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
    };
  });

  const subtotal = calculatedItems.reduce(
    (total, item) =>
      total.plus(item.quantity.mul(item.unitPrice).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)),
    new Prisma.Decimal(0),
  );
  const total = calculatedItems.reduce(
    (sum, item) => sum.plus(item.lineTotal),
    new Prisma.Decimal(0),
  );
  const taxTotal = total.minus(subtotal).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  return {
    items: calculatedItems,
    subtotal: subtotal.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
    taxTotal,
    total: total.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
  };
}

export async function allocateDocumentNumber(
  tx: Prisma.TransactionClient,
  businessId: string,
  kind: "QUOTATION" | "INVOICE",
): Promise<string> {
  const counter = await tx.documentCounter.upsert({
    where: { businessId_kind: { businessId, kind } },
    create: { businessId, kind, nextValue: 2 },
    update: { nextValue: { increment: 1 } },
    select: { nextValue: true },
  });

  const allocated = counter.nextValue - 1;
  const prefix = kind === "QUOTATION" ? "QTN" : "INV";
  return `${prefix}-${String(allocated).padStart(6, "0")}`;
}