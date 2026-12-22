import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { createLeadSchema, leadStatusSchema, updateLeadSchema } from "@bizpilot/shared";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId } from "../auth/current-user.decorator";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { parseBody } from "../common/validation";
import { LeadsService } from "./leads.service";

@Controller("leads")
@UseGuards(AccessTokenGuard, BusinessContextGuard, ScopesGuard)
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post()
  @RequireScopes("leads:write")
  create(@CurrentBusinessId() businessId: string, @Body() body: unknown) {
    return this.leads.create(businessId, parseBody(createLeadSchema, body));
  }

  @Get()
  @RequireScopes("leads:read")
  list(
    @CurrentBusinessId() businessId: string,
    @Query("status") statusText?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    const status = statusText ? parseBody(leadStatusSchema, statusText) : undefined;
    return this.leads.list(businessId, status, page, limit);
  }

  @Get(":id")
  @RequireScopes("leads:read")
  getById(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.leads.getById(businessId, id);
  }

  @Patch(":id")
  @RequireScopes("leads:write")
  update(
    @CurrentBusinessId() businessId: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.leads.update(businessId, id, parseBody(updateLeadSchema, body));
  }

  @Delete(":id")
  @RequireScopes("leads:write")
  remove(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.leads.remove(businessId, id);
  }
}