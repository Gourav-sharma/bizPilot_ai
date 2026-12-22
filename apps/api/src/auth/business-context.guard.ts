import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { AuthenticatedRequest } from "./auth.types";

@Injectable()
export class BusinessContextGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.authUser;
    if (!user) throw new UnauthorizedException();

    const header = request.headers["x-business-id"];
    const requestedBusinessId = Array.isArray(header) ? header[0] : header;

    const memberships = await this.prisma.businessMember.findMany({
      where: {
        userId: user.id,
        ...(requestedBusinessId ? { businessId: requestedBusinessId } : {}),
      },
      select: { businessId: true, role: true },
      take: 2,
    });

    if (memberships.length === 0) {
      throw new ForbiddenException("You do not have access to the selected business.");
    }
    if (!requestedBusinessId && memberships.length > 1) {
      throw new ForbiddenException("Select a business using the X-Business-Id header.");
    }

    request.businessId = memberships[0]!.businessId;
    request.businessRole = memberships[0]!.role;
    return true;
  }
}