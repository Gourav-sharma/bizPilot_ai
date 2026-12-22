import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { createQuotationSchema, documentStatusSchema } from "@bizpilot/shared";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId, CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { parseBody } from "../common/validation";
import { QuotationsService } from "./quotations.service";

@Controller("quotations")
@UseGuards(AccessTokenGuard, BusinessContextGuard, ScopesGuard)
export class QuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Post()
  @RequireScopes("quotations:write")
  create(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    return this.quotations.create(businessId, user.id, parseBody(createQuotationSchema, body));
  }

  @Get()
  @RequireScopes("quotations:read")
  list(
    @CurrentBusinessId() businessId: string,
    @Query("status") statusText?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const status = statusText ? parseBody(documentStatusSchema, statusText) : undefined;
    return this.quotations.list(businessId, status, page, limit);
  }

  @Get(":id")
  @RequireScopes("quotations:read")
  getById(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.quotations.getById(businessId, id);
  }

  @Post(":id/issue")
  @RequireScopes("quotations:write")
  issue(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.quotations.issue(businessId, user.id, id);
  }

  @Post(":id/void")
  @RequireScopes("quotations:write")
  void(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.quotations.void(businessId, user.id, id);
  }
}