import { Injectable } from "@nestjs/common";
import { DocumentStatus, PaymentStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../database/prisma.service";

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(businessId: string) {
    const [customers, leads, leadGroups, quotations, invoices, payments] = await Promise.all([
      this.prisma.customer.count({ where: { businessId } }),
      this.prisma.lead.count({ where: { businessId } }),
      this.prisma.lead.groupBy({
        by: ["status"],
        where: { businessId },
        _count: { _all: true },
      }),
      this.prisma.quotation.count({ where: { businessId } }),
      this.prisma.invoice.findMany({
        where: { businessId, status: DocumentStatus.ISSUED },
        select: { total: true, amountPaid: true, dueDate: true },
      }),
      this.prisma.payment.aggregate({
        where: { businessId, status: PaymentStatus.COMPLETED },
        _sum: { amount: true },
      }),
    ]);

    const invoicedAmount = invoices.reduce(
      (total, invoice) => total.plus(invoice.total),
      new Prisma.Decimal(0),
    );
    const outstandingAmount = invoices.reduce(
      (total, invoice) => total.plus(invoice.total.minus(invoice.amountPaid)),
      new Prisma.Decimal(0),
    );
    const now = new Date();
    const overdueInvoices = invoices.filter(
      (invoice) =>
        invoice.dueDate !== null &&
        invoice.dueDate < now &&
        invoice.total.greaterThan(invoice.amountPaid),
    );

    return {
      customers,
      leads,
      leadStatusCounts: Object.fromEntries(
        leadGroups.map((group) => [group.status, group._count._all]),
      ),
      quotations,
      issuedInvoices: invoices.length,
      invoicedAmount,
      paymentsReceived: payments._sum.amount ?? new Prisma.Decimal(0),
      outstandingAmount,
      overdueInvoiceCount: overdueInvoices.length,
    };
  }
}