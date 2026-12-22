import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../database/prisma.service";
import type { CreateCustomerInput, UpdateCustomerInput } from "@bizpilot/shared";

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(businessId: string, input: CreateCustomerInput) {
    return this.prisma.customer.create({ data: { ...input, businessId } });
  }

  async list(businessId: string, q?: string, pageText?: string, limitText?: string) {
    const page = Math.max(1, Number.parseInt(pageText ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(limitText ?? "20", 10) || 20));
    const where: Prisma.CustomerWhereInput = {
      businessId,
      ...(q?.trim()
        ? {
            OR: [
              { name: { contains: q.trim(), mode: "insensitive" } },
              { email: { contains: q.trim(), mode: "insensitive" } },
              { phone: { contains: q.trim() } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.customer.count({ where }),
    ]);

    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async getById(businessId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, businessId } });
    if (!customer) throw new NotFoundException("Customer not found.");
    return customer;
  }

  async update(businessId: string, id: string, input: UpdateCustomerInput) {
    const result = await this.prisma.customer.updateMany({
      where: { id, businessId },
      data: input,
    });
    if (result.count === 0) throw new NotFoundException("Customer not found.");
    return this.getById(businessId, id);
  }

  async remove(businessId: string, id: string): Promise<{ deleted: true }> {
    try {
      const result = await this.prisma.customer.deleteMany({ where: { id, businessId } });
      if (result.count === 0) throw new NotFoundException("Customer not found.");
      return { deleted: true };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ConflictException("This customer cannot be deleted because business records reference it.");
    }
  }
}