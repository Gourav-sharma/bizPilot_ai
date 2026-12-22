import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { BusinessesModule } from "./businesses/businesses.module";
import { CustomersModule } from "./customers/customers.module";
import { HealthController } from "./health.controller";
import { LeadsModule } from "./leads/leads.module";

@Module({
  imports: [AuthModule, BusinessesModule, CustomersModule, LeadsModule],
  controllers: [HealthController],
})
export class AppModule {}
