import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { parseBody } from "../common/validation";
import { BusinessesService } from "./businesses.service";

const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(160),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
});

@Controller("businesses")
@UseGuards(AccessTokenGuard, ScopesGuard)
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Get()
  @RequireScopes("business:read")
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.businesses.listForUser(user);
  }

  @Post()
  @RequireScopes("business:write")
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.businesses.createForUser(user, parseBody(createBusinessSchema, body));
  }
}