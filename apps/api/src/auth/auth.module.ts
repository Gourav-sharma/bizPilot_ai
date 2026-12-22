import { Module } from "@nestjs/common";
import { PrismaModule } from "../database/prisma.module";
import { AccessTokenGuard } from "./access-token.guard";
import { BusinessContextGuard } from "./business-context.guard";

@Module({
  imports: [PrismaModule],
  providers: [AccessTokenGuard, BusinessContextGuard],
  exports: [AccessTokenGuard, BusinessContextGuard],
})
export class AuthModule {}