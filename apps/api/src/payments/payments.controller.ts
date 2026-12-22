import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { recordPaymentSchema } from "@bizpilot/shared";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId, CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { parseBody } from "../common/validation";
import { PaymentsService } from "./payments.service";

@Controller("payments")
@UseGuards(AccessTokenGuard, BusinessContextGuard, ScopesGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  @RequireScopes("payments:write")
  record(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    return this.payments.record(businessId, user.id, parseBody(recordPaymentSchema, body));
  }

  @Get()
  @RequireScopes("payments:read")
  list(
    @CurrentBusinessId() businessId: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.payments.list(businessId, page, limit);
  }

  @Get("outstanding")
  @RequireScopes("payments:read")
  outstanding(@CurrentBusinessId() businessId: string) {
    return this.payments.outstanding(businessId);
  }
}