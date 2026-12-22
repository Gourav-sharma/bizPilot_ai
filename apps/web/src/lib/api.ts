export type Business = {
  id: string;
  name: string;
  currency: string;
  timezone: string;
  role: "OWNER" | "ADMIN" | "STAFF";
};

export type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  createdAt: string;
};

export type LeadStatus = "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "WON" | "LOST";

export type Lead = {
  id: string;
  title: string;
  source: string | null;
  status: LeadStatus;
  expectedValue: string | number | null;
  customerId: string | null;
  customer?: { id: string; name: string } | null;
  createdAt: string;
};

export type Paginated<T> = {
  items: T[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/v1").replace(/\/+$/, "");

export async function apiRequest<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {},
  businessId?: string,
): Promise<T> {
  const url = new URL(path.replace(/^\/+/, ""), `${API_BASE_URL}/`);
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (businessId) headers.set("X-Business-Id", businessId);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch(url, { ...options, headers });
  const body = await response.text();

  if (!response.ok) {
    let message = body || `Request failed (${response.status})`;
    try {
      const parsed = JSON.parse(body) as { message?: unknown };
      if (typeof parsed.message === "string") message = parsed.message;
      else if (Array.isArray(parsed.message)) message = parsed.message.join(", ");
    } catch {
      // Preserve a short response body when it is not JSON.
    }
    throw new Error(message.slice(0, 500));
  }

  return (body ? JSON.parse(body) : undefined) as T;
}


export type Quotation = {
  id: string;
  number: string;
  status: "DRAFT" | "ISSUED" | "VOID";
  subtotal: string | number;
  taxTotal: string | number;
  total: string | number;
  customerName: string;
  customerEmail: string | null;
  createdAt: string;
  issuedAt: string | null;
  customer?: { id: string; name: string } | null;
};

export type Invoice = {
  id: string;
  number: string;
  status: "DRAFT" | "ISSUED" | "VOID";
  subtotal: string | number;
  taxTotal: string | number;
  total: string | number;
  amountPaid: string | number;
  customerName: string;
  customerEmail: string | null;
  dueDate: string | null;
  issueDate: string | null;
  createdAt: string;
  customer?: { id: string; name: string } | null;
};

export type Payment = {
  id: string;
  amount: string | number;
  status: string;
  method: string | null;
  reference: string | null;
  receivedAt: string | null;
  createdAt: string;
  invoice: { id: string; number: string; total: string | number };
};

export type OutstandingInvoice = {
  id: string;
  number: string;
  customer: { id: string; name: string };
  issueDate: string | null;
  dueDate: string | null;
  total: string | number;
  amountPaid: string | number;
  balanceDue: string | number;
};

export type ReportSummary = {
  customers: number;
  leads: number;
  leadStatusCounts: Record<string, number>;
  quotations: number;
  issuedInvoices: number;
  invoicedAmount: string | number;
  paymentsReceived: string | number;
  outstandingAmount: string | number;
  overdueInvoiceCount: number;
};
