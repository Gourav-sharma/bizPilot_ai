import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { LeadStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../database/prisma.service";
import type { CreateLeadInput, UpdateLeadInput } from "@bizpilot/shared";

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertCustomerBelongsToBusiness(businessId: string, customerId?: string | null) {
    if (!customerId) return;
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, businessId },
      select: { id: true },
    });
    if (!customer) throw new BadRequestException("The selected customer does not belong to this business.");
  }

  async create(businessId: string, input: CreateLeadInput) {
    await this.assertCustomerBelongsToBusiness(businessId, input.customerId);
    return this.prisma.lead.create({
      data: {
        businessId,
        title: input.title,
        customerId: input.customerId ?? null,
        source: input.source ?? null,
        expectedValue: input.expectedValue === undefined
          ? null
          : new Prisma.Decimal(input.expectedValue),
      },
      include: { customer: true },
    });
  }

  async list(businessId: string, status?: string, pageText?: string, limitText?: string) {
    const page = Math.max(1, Number.parseInt(pageText ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitText ?? "20", 10) || 20));
    const where: Prisma.LeadWhereInput = {
      businessId,
      ...(status ? { status: status as LeadStatus } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        include: { customer: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.lead.count({ where }),
    ]);
    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async getById(businessId: string, id: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, businessId },
      include: { customer: true },
    });
    if (!lead) throw new NotFoundException("Lead not found.");
    return lead;
  }

  async update(businessId: string, id: string, input: UpdateLeadInput) {
    await this.assertCustomerBelongsToBusiness(businessId, input.customerId);
    const data: Prisma.LeadUncheckedUpdateManyInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.customerId !== undefined) data.customerId = input.customerId;
    if (input.source !== undefined) data.source = input.source;
    if (input.status !== undefined) data.status = input.status;
    if (input.expectedValue !== undefined) {
      data.expectedValue = input.expectedValue === null
        ? null
        : new Prisma.Decimal(input.expectedValue);
    }

    const result = await this.prisma.lead.updateMany({ where: { id, businessId }, data });
    if (result.count === 0) throw new NotFoundException("Lead not found.");
    return this.getById(businessId, id);
  }

  async remove(businessId: string, id: string): Promise<{ deleted: true }> {
    const result = await this.prisma.lead.deleteMany({ where: { id, businessId } });
    if (result.count === 0) throw new NotFoundException("Lead not found.");
    return { deleted: true };
  }
}