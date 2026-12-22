import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { createCustomerSchema, updateCustomerSchema } from "@bizpilot/shared";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId } from "../auth/current-user.decorator";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { parseBody } from "../common/validation";
import { CustomersService } from "./customers.service";

@Controller("customers")
@UseGuards(AccessTokenGuard, BusinessContextGuard, ScopesGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post()
  @RequireScopes("customers:write")
  create(@CurrentBusinessId() businessId: string, @Body() body: unknown) {
    return this.customers.create(businessId, parseBody(createCustomerSchema, body));
  }

  @Get()
  @RequireScopes("customers:read")
  list(
    @CurrentBusinessId() businessId: string,
    @Query("q") q?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.customers.list(businessId, q, page, limit);
  }

  @Get(":id")
  @RequireScopes("customers:read")
  getById(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.customers.getById(businessId, id);
  }

  @Patch(":id")
  @RequireScopes("customers:write")
  update(
    @CurrentBusinessId() businessId: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.customers.update(businessId, id, parseBody(updateCustomerSchema, body));
  }

  @Delete(":id")
  @RequireScopes("customers:write")
  remove(@CurrentBusinessId() businessId: string, @Param("id") id: string) {
    return this.customers.remove(businessId, id);
  }
}