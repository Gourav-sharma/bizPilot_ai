import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { DocumentStatus, PaymentStatus, Prisma } from "@prisma/client";
import type { RecordPaymentInput } from "@bizpilot/shared";
import { PrismaService } from "../database/prisma.service";

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(businessId: string, actorUserId: string, input: RecordPaymentInput) {
    const amount = new Prisma.Decimal(input.amount.toString()).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    if (amount.lessThanOrEqualTo(0)) {
      throw new BadRequestException("Payment amount must be at least 0.01.");
    }
    const idempotencyKey = input.idempotencyKey ?? randomUUID();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingPayment = await tx.payment.findUnique({
          where: { idempotencyKey },
        });
        if (existingPayment) {
          if (
            existingPayment.businessId === businessId &&
            existingPayment.invoiceId === input.invoiceId &&
            existingPayment.amount.equals(amount)
          ) {
            return existingPayment;
          }
          throw new ConflictException("This idempotency key was already used for a different payment.");
        }

        const invoice = await tx.invoice.findFirst({
          where: { id: input.invoiceId, businessId },
          select: { id: true, status: true, total: true, amountPaid: true, number: true },
        });
        if (!invoice) throw new NotFoundException("Invoice not found.");
        if (invoice.status !== DocumentStatus.ISSUED) {
          throw new ConflictException("Payments can only be recorded against issued invoices.");
        }

        const remaining = invoice.total.minus(invoice.amountPaid);
        if (amount.greaterThan(remaining)) {
          throw new BadRequestException("Payment amount exceeds the outstanding invoice balance.");
        }

        // Conditional increment makes the remaining-balance check safe under concurrent payments.
        const updated = await tx.invoice.updateMany({
          where: {
            id: invoice.id,
            businessId,
            status: DocumentStatus.ISSUED,
            amountPaid: { lte: invoice.total.minus(amount) },
          },
          data: { amountPaid: { increment: amount } },
        });
        if (updated.count !== 1) {
          throw new ConflictException("Invoice balance changed. Refresh and retry with a new payment reference.");
        }

        const payment = await tx.payment.create({
          data: {
            businessId,
            invoiceId: invoice.id,
            amount,
            status: PaymentStatus.COMPLETED,
            method: input.method ?? null,
            reference: input.reference ?? null,
            idempotencyKey,
            receivedAt: new Date(),
          },
          include: { invoice: { select: { id: true, number: true, total: true } } },
        });

        await tx.auditLog.create({
          data: {
            businessId,
            actorUserId,
            action: "payment.recorded",
            entityType: "Payment",
            entityId: payment.id,
            metadata: {
              invoiceNumber: invoice.number,
              amount: amount.toString(),
              method: input.method ?? null,
            },
          },
        });

        return payment;
      });
    } catch (error) {
      if (input.idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await this.prisma.payment.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: { invoice: { select: { id: true, number: true, total: true } } },
        });
        if (
          existing &&
          existing.businessId === businessId &&
          existing.invoiceId === input.invoiceId &&
          existing.amount.equals(amount)
        ) {
          return existing;
        }
      }
      throw error;
    }
  }

  async list(businessId: string, pageText?: string, limitText?: string) {
    const page = Math.max(1, Number.parseInt(pageText ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitText ?? "20", 10) || 20));
    const where: Prisma.PaymentWhereInput = { businessId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: { invoice: { select: { id: true, number: true, total: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async outstanding(businessId: string) {
    const invoices = await this.prisma.invoice.findMany({
      where: { businessId, status: DocumentStatus.ISSUED },
      include: { customer: { select: { id: true, name: true } } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
    const items = invoices
      .filter((invoice) => invoice.total.greaterThan(invoice.amountPaid))
      .map((invoice) => ({
        id: invoice.id,
        number: invoice.number,
        customer: invoice.customer,
        issueDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        total: invoice.total,
        amountPaid: invoice.amountPaid,
        balanceDue: invoice.total.minus(invoice.amountPaid),
      }));
    const totalOutstanding = items.reduce(
      (total, invoice) => total.plus(invoice.balanceDue),
      new Prisma.Decimal(0),
    );
    return { items, totalOutstanding, count: items.length };
  }
}