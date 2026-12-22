import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { createLeadSchema, leadStatusSchema, updateLeadSchema } from "@bizpilot/shared";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId } from "../auth/current-user.decorator";
import { parseBody } from "../common/validation";
import { LeadsService } from "./leads.service";

@Controller("leads")
@UseGuards(AccessTokenGuard, BusinessContextGuard)
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post()
  create(@CurrentBusinessId() businessId: string, @Body() body: unknown) {
    return this.leads.create(businessId, parseBody(createLeadSchema, body));
  }

  @Get()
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
  getById(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.leads.getById(businessId, id);
  }

  @Patch(":id")
  update(
    @CurrentBusinessId() businessId: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.leads.update(businessId, id, parseBody(updateLeadSchema, body));
  }

  @Delete(":id")
  remove(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.leads.remove(businessId, id);
  }
}