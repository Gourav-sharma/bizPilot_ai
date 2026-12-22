import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { createInvoiceSchema, documentStatusSchema } from "@bizpilot/shared";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId, CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { parseBody } from "../common/validation";
import { InvoicesService } from "./invoices.service";

@Controller("invoices")
@UseGuards(AccessTokenGuard, BusinessContextGuard, ScopesGuard)
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Post()
  @RequireScopes("invoices:write")
  create(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    return this.invoices.create(businessId, user.id, parseBody(createInvoiceSchema, body));
  }

  @Get()
  @RequireScopes("invoices:read")
  list(
    @CurrentBusinessId() businessId: string,
    @Query("status") statusText?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const status = statusText ? parseBody(documentStatusSchema, statusText) : undefined;
    return this.invoices.list(businessId, status, page, limit);
  }

  @Get(":id")
  @RequireScopes("invoices:read")
  getById(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.invoices.getById(businessId, id);
  }

  @Post(":id/issue")
  @RequireScopes("invoices:write")
  issue(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.invoices.issue(businessId, user.id, id);
  }

  @Post(":id/void")
  @RequireScopes("invoices:write")
  void(
    @CurrentBusinessId() businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.invoices.void(businessId, user.id, id);
  }
}