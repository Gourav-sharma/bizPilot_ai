import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { BusinessesModule } from "./businesses/businesses.module";
import { CustomersModule } from "./customers/customers.module";
import { HealthController } from "./health.controller";
import { LeadsModule } from "./leads/leads.module";
import { InvoicesModule } from "./invoices/invoices.module";
import { PaymentsModule } from "./payments/payments.module";
import { QuotationsModule } from "./quotations/quotations.module";
import { ReportsModule } from "./reports/reports.module";

@Module({
  imports: [AuthModule, BusinessesModule, CustomersModule, LeadsModule, QuotationsModule, InvoicesModule, PaymentsModule, ReportsModule],
  controllers: [HealthController],
})
export class AppModule {}
