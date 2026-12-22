import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { DocumentKind, DocumentStatus, Prisma } from "@prisma/client";
import type { CreateQuotationInput } from "@bizpilot/shared";
import { PrismaService } from "../database/prisma.service";
import { allocateDocumentNumber, calculateDocumentItems } from "../financial/document-calculator";

@Injectable()
export class QuotationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(businessId: string, actorUserId: string, input: CreateQuotationInput) {
    return this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({
        where: { id: input.customerId, businessId },
        select: { id: true, name: true, email: true },
      });
      if (!customer) throw new BadRequestException("The selected customer does not belong to this business.");

      const number = await allocateDocumentNumber(tx, businessId, DocumentKind.QUOTATION);
      const totals = calculateDocumentItems(input.items);
      const quotation = await tx.quotation.create({
        data: {
          businessId,
          customerId: customer.id,
          number,
          status: DocumentStatus.DRAFT,
          subtotal: totals.subtotal,
          taxTotal: totals.taxTotal,
          total: totals.total,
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
          action: "quotation.created",
          entityType: "Quotation",
          entityId: quotation.id,
          metadata: { number, total: totals.total.toString() },
        },
      });
      return quotation;
    });
  }

  async list(businessId: string, status?: DocumentStatus, pageText?: string, limitText?: string) {
    const page = Math.max(1, Number.parseInt(pageText ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitText ?? "20", 10) || 20));
    const where: Prisma.QuotationWhereInput = {
      businessId,
      ...(status ? { status } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.quotation.findMany({
        where,
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.quotation.count({ where }),
    ]);
    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async getById(businessId: string, id: string) {
    const quotation = await this.prisma.quotation.findFirst({
      where: { id, businessId },
      include: { items: true, customer: { select: { id: true, name: true, email: true } } },
    });
    if (!quotation) throw new NotFoundException("Quotation not found.");
    return quotation;
  }

  async issue(businessId: string, actorUserId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.quotation.findFirst({
        where: { id, businessId },
        select: { id: true, status: true, number: true, total: true },
      });
      if (!existing) throw new NotFoundException("Quotation not found.");
      if (existing.status !== DocumentStatus.DRAFT) {
        throw new ConflictException("Only draft quotations can be issued.");
      }

      const update = await tx.quotation.updateMany({
        where: { id, businessId, status: DocumentStatus.DRAFT },
        data: { status: DocumentStatus.ISSUED, issuedAt: new Date() },
      });
      if (update.count !== 1) throw new ConflictException("Quotation status changed. Refresh and try again.");

      await tx.auditLog.create({
        data: {
          businessId,
          actorUserId,
          action: "quotation.issued",
          entityType: "Quotation",
          entityId: id,
          metadata: { number: existing.number, total: existing.total.toString() },
        },
      });
      return tx.quotation.findFirst({
        where: { id, businessId },
        include: { items: true, customer: { select: { id: true, name: true, email: true } } },
      });
    });
  }

  async void(businessId: string, actorUserId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.quotation.findFirst({
        where: { id, businessId },
        select: { id: true, status: true, number: true },
      });
      if (!existing) throw new NotFoundException("Quotation not found.");
      if (existing.status === DocumentStatus.VOID) {
        throw new ConflictException("Quotation is already void.");
      }

      const update = await tx.quotation.updateMany({
        where: { id, businessId, status: existing.status },
        data: { status: DocumentStatus.VOID },
      });
      if (update.count !== 1) throw new ConflictException("Quotation status changed. Refresh and try again.");

      await tx.auditLog.create({
        data: {
          businessId,
          actorUserId,
          action: "quotation.voided",
          entityType: "Quotation",
          entityId: id,
          metadata: { number: existing.number },
        },
      });
      return tx.quotation.findFirst({
        where: { id, businessId },
        include: { items: true, customer: { select: { id: true, name: true, email: true } } },
      });
    });
  }
}