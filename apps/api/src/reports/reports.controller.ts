import { Controller, Get, UseGuards } from "@nestjs/common";
import { AccessTokenGuard } from "../auth/access-token.guard";
import { BusinessContextGuard } from "../auth/business-context.guard";
import { CurrentBusinessId } from "../auth/current-user.decorator";
import { RequireScopes } from "../auth/require-scopes.decorator";
import { ScopesGuard } from "../auth/scopes.guard";
import { ReportsService } from "./reports.service";

@Controller("reports")
@UseGuards(AccessTokenGuard, BusinessContextGuard, ScopesGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get("summary")
  @RequireScopes("reports:read")
  summary(@CurrentBusinessId() businessId: string) {
    return this.reports.summary(businessId);
  }
}