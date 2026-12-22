import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { DocumentKind, DocumentStatus, Prisma } from "@prisma/client";
import type { CreateInvoiceInput } from "@bizpilot/shared";
import { PrismaService } from "../database/prisma.service";
import { allocateDocumentNumber, calculateDocumentItems } from "../financial/document-calculator";

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(businessId: string, actorUserId: string, input: CreateInvoiceInput) {
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({
        where: { id: input.customerId, businessId },
        select: { id: true, name: true, email: true },
      });
      if (!customer) throw new BadRequestException("The selected customer does not belong to this business.");

      const number = await allocateDocumentNumber(tx, businessId, DocumentKind.INVOICE);
      const totals = calculateDocumentItems(input.items);
      const invoice = await tx.invoice.create({
        data: {
          businessId,
          customerId: customer.id,
          number,
          status: DocumentStatus.DRAFT,
          issueDate: null,
          dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
          subtotal: totals.subtotal,
          taxTotal: totals.taxTotal,
          total: totals.total,
          amountPaid: new Prisma.Decimal(0),
          customerName: customer.name,
          customerEmail: customer.email,
          items: { create: totals.items },
        },
        include: { items: true, customer: { select: { id: true, name: true } } },
      });

      await tx.auditLog.create({
        data: {
          businessId,
          actorUserId,
          action: "invoice.created",
          entityType: "Invoice",
          entityId: invoice.id,
          metadata: { number, total: totals.total.toString() },
        },
      });
      return invoice;
    });
  }

  async list(businessId: string, status?: DocumentStatus, pageText?: string, limitText?: string) {
    const page = Math.max(1, Number.parseInt(pageText ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitText ?? "20", 10) || 20));
    const where: Prisma.InvoiceWhereInput = {
      businessId,
      ...(status ? { status } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async getById(businessId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, businessId },
      include: {
        items: true,
        payments: { orderBy: { createdAt: "desc" } },
        customer: { select: { id: true, name: true, email: true } },
      },
    });
    if (!invoice) throw new NotFoundException("Invoice not found.");
    return {
      ...invoice,
      balanceDue: invoice.total.minus(invoice.amountPaid),
    };
  }

  async issue(businessId: string, actorUserId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findFirst({
        where: { id, businessId },
        select: { id: true, status: true, number: true, total: true },
      });
      if (!existing) throw new NotFoundException("Invoice not found.");
      if (existing.status !== DocumentStatus.DRAFT) {
        throw new ConflictException("Only draft invoices can be issued.");
      }

      const update = await tx.invoice.updateMany({
        where: { id, businessId, status: DocumentStatus.DRAFT },
        data: { status: DocumentStatus.ISSUED, issueDate: new Date() },
      });
      if (update.count !== 1) throw new ConflictException("Invoice status changed. Refresh and try again.");

      await tx.auditLog.create({
        data: {
          businessId,
          actorUserId,
          action: "invoice.issued",
          entityType: "Invoice",
          entityId: id,
          metadata: { number: existing.number, total: existing.total.toString() },
        },
      });
      return tx.invoice.findFirst({
        where: { id, businessId },
        include: { items: true, customer: { select: { id: true, name: true, email: true } } },
      });
    });
  }

  async void(businessId: string, actorUserId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findFirst({
        where: { id, businessId },
        select: { id: true, status: true, number: true, amountPaid: true },
      });
      if (!existing) throw new NotFoundException("Invoice not found.");
      if (existing.status === DocumentStatus.VOID) {
        throw new ConflictException("Invoice is already void.");
      }
      if (existing.amountPaid.greaterThan(0)) {
        throw new ConflictException("An invoice with recorded payments cannot be voided. Record a refund or reversal instead.");
      }

      const update = await tx.invoice.updateMany({
        where: { id, businessId, status: existing.status, amountPaid: 0 },
        data: { status: DocumentStatus.VOID },
      });
      if (update.count !== 1) throw new ConflictException("Invoice changed. Refresh and try again.");

      await tx.auditLog.create({
        data: {
          businessId,
          actorUserId,
          action: "invoice.voided",
          entityType: "Invoice",
          entityId: id,
          metadata: { number: existing.number },
        },
      });
      return tx.invoice.findFirst({
        where: { id, businessId },
        include: { items: true, customer: { select: { id: true, name: true, email: true } } },
      });
    });
  }
}