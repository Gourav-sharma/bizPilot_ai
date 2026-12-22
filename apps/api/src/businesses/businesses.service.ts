import { Injectable } from "@nestjs/common";
import { BusinessRole } from "@prisma/client";
import { PrismaService } from "../database/prisma.service";
import type { AuthenticatedUser } from "../auth/auth.types";

export interface CreateBusinessInput {
  name: string;
  currency?: string | undefined;
  timezone?: string | undefined;
}

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(user: AuthenticatedUser) {
    const memberships = await this.prisma.businessMember.findMany({
      where: { userId: user.id },
      include: { business: true },
      orderBy: { createdAt: "asc" },
    });

    return memberships.map(({ business, role }) => ({
      id: business.id,
      name: business.name,
      currency: business.currency,
      timezone: business.timezone,
      role,
    }));
  }

  async createForUser(user: AuthenticatedUser, input: CreateBusinessInput) {
    const business = await this.prisma.business.create({
      data: {
        name: input.name,
        currency: input.currency ?? "INR",
        timezone: input.timezone ?? "Asia/Kolkata",
        members: {
          create: {
            userId: user.id,
            role: BusinessRole.OWNER,
          },
        },
      },
      select: { id: true, name: true, currency: true, timezone: true },
    });

    return { ...business, role: BusinessRole.OWNER };
  }
}