import { Module } from "@nestjs/common";
import { PrismaModule } from "../database/prisma.module";
import { AccessTokenGuard } from "./access-token.guard";
import { BusinessContextGuard } from "./business-context.guard";
import { ScopesGuard } from "./scopes.guard";

@Module({
  imports: [PrismaModule],
  providers: [AccessTokenGuard, BusinessContextGuard, ScopesGuard],
  exports: [AccessTokenGuard, BusinessContextGuard, ScopesGuard],
})
export class AuthModule {}