import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { User } from "oidc-client-ts";
import DemoDashboard from "./DemoDashboard";
import { oidcConfigured, oidcUserManager } from "./auth/oidc";
import {
  apiRequest,
  type Business,
  type Customer,
  type Lead,
  type LeadStatus,
  type Paginated,
  type Quotation,
  type Invoice,
  type Payment,
  type OutstandingInvoice,
  type ReportSummary,
} from "./lib/api";

type View = "overview" | "customers" | "leads" | "quotations" | "invoices" | "payments" | "reports";

const leadStatuses: LeadStatus[] = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"];

function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";
}

function dateLabel(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function currencyLabel(value: string | number | null, currency: string): string {
  if (value === null || value === undefined) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(Number(value));
  } catch {
    return String(value);
  }
}

function AuthenticatedDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessesLoaded, setBusinessesLoaded] = useState(false);
  const [activeBusinessId, setActiveBusinessId] = useState("");
  const [view, setView] = useState<View>("overview");
  const [pageLoading, setPageLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [toast, setToast] = useState("");
  const [refreshCounter, setRefreshCounter] = useState(0);

  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [outstandingInvoices, setOutstandingInvoices] = useState<OutstandingInvoice[]>([]);
  const [totalOutstanding, setTotalOutstanding] = useState<string | number>(0);
  const [reportSummary, setReportSummary] = useState<ReportSummary | null>(null);
  const [leadStatusFilter, setLeadStatusFilter] = useState("ALL");
  const [customerTotal, setCustomerTotal] = useState(0);
  const [leadTotal, setLeadTotal] = useState(0);

  const [showWorkspaceForm, setShowWorkspaceForm] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [customerForm, setCustomerForm] = useState({ name: "", email: "", phone: "", notes: "" });
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [leadForm, setLeadForm] = useState({ title: "", customerId: "", source: "", expectedValue: "" });
  const [showQuotationForm, setShowQuotationForm] = useState(false);
  const [quotationForm, setQuotationForm] = useState({ customerId: "", description: "", quantity: "1", unitPrice: "", taxRate: "0" });
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({ customerId: "", dueDate: "", description: "", quantity: "1", unitPrice: "", taxRate: "0" });
  const [paymentTarget, setPaymentTarget] = useState<OutstandingInvoice | null>(null);
  const [paymentForm, setPaymentForm] = useState({ amount: "", method: "UPI", reference: "", idempotencyKey: "" });
  const [businessName, setBusinessName] = useState("");
  const [businessCurrency, setBusinessCurrency] = useState("INR");
  const [creating, setCreating] = useState(false);

  const accessToken = user?.access_token;
  const activeBusiness = useMemo(
    () => businesses.find((business) => business.id === activeBusinessId),
    [businesses, activeBusinessId],
  );
  const displayName =
    (user?.profile?.name as string | undefined) ||
    (user?.profile?.preferred_username as string | undefined) ||
    (user?.profile?.email as string | undefined) ||
    "Your account";
  const email = (user?.profile?.email as string | undefined) ?? "";

  useEffect(() => {
    let cancelled = false;
    async function loadSession() {
      if (!oidcUserManager) {
        setSessionReady(true);
        return;
      }
      try {
        const isCallback = window.location.pathname === "/auth/callback";
        const currentUser = isCallback
          ? await oidcUserManager.signinRedirectCallback()
          : await oidcUserManager.getUser();
        if (isCallback) window.history.replaceState({}, document.title, "/");
        if (!cancelled) setUser(currentUser && !currentUser.expired ? currentUser : null);
      } catch (error) {
        if (!cancelled) setAuthError(error instanceof Error ? error.message : "Sign-in could not be completed.");
      } finally {
        if (!cancelled) setSessionReady(true);
      }
    }
    void loadSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const manager = oidcUserManager;
    if (!manager) return;
    const onLoaded = (nextUser: User) => setUser(nextUser);
    const onUnloaded = () => setUser(null);
    manager.events.addUserLoaded(onLoaded);
    manager.events.addUserUnloaded(onUnloaded);
    return () => {
      manager.events.removeUserLoaded(onLoaded);
      manager.events.removeUserUnloaded(onUnloaded);
    };
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setBusinesses([]);
      setBusinessesLoaded(false);
      setActiveBusinessId("");
      return;
    }
    let cancelled = false;
    async function loadBusinesses() {
      try {
        setApiError("");
        const result = await apiRequest<Business[]>("/businesses", accessToken!);
        if (cancelled) return;
        setBusinesses(result);
        setActiveBusinessId((current) =>
          result.some((business) => business.id === current) ? current : result[0]?.id ?? "",
        );
      } catch (error) {
        if (!cancelled) setApiError(error instanceof Error ? error.message : "Unable to load business workspaces.");
      } finally {
        if (!cancelled) setBusinessesLoaded(true);
      }
    }
    void loadBusinesses();
    return () => {
      cancelled = true;
    };
  }, [accessToken, refreshCounter]);

  useEffect(() => {
    if (!accessToken || !activeBusinessId) return;
    let cancelled = false;

    async function loadPageData() {
      setPageLoading(true);
      setApiError("");
      try {
        if (view === "overview") {
          const [customerPage, leadPage] = await Promise.all([
            apiRequest<Paginated<Customer>>("/customers?limit=1", accessToken!, {}, activeBusinessId),
            apiRequest<Paginated<Lead>>("/leads?limit=100", accessToken!, {}, activeBusinessId),
          ]);
          if (!cancelled) {
            setCustomerTotal(customerPage.pagination.total);
            setLeadTotal(leadPage.pagination.total);
            setLeads(leadPage.items);
          }
        } else if (view === "customers" || view === "leads") {
          const params = new URLSearchParams({ page: "1", limit: "100" });
          if (view === "customers" && customerSearch.trim()) params.set("q", customerSearch.trim());
          if (view === "leads" && leadStatusFilter !== "ALL") params.set("status", leadStatusFilter);

          const [customerPage, leadPage] = await Promise.all([
            view === "customers"
              ? apiRequest<Paginated<Customer>>(`/customers?${params.toString()}`, accessToken!, {}, activeBusinessId)
              : apiRequest<Paginated<Customer>>("/customers?limit=100", accessToken!, {}, activeBusinessId),
            view === "leads"
              ? apiRequest<Paginated<Lead>>(`/leads?${params.toString()}`, accessToken!, {}, activeBusinessId)
              : apiRequest<Paginated<Lead>>("/leads?limit=100", accessToken!, {}, activeBusinessId),
          ]);
          if (!cancelled) {
            setCustomers(customerPage.items);
            setCustomerTotal(customerPage.pagination.total);
            setLeads(leadPage.items);
            setLeadTotal(leadPage.pagination.total);
          }
        } else if (view === "quotations") {
          const [quotationPage, customerPage] = await Promise.all([
            apiRequest<Paginated<Quotation>>("/quotations?limit=100", accessToken!, {}, activeBusinessId),
            apiRequest<Paginated<Customer>>("/customers?limit=100", accessToken!, {}, activeBusinessId),
          ]);
          if (!cancelled) {
            setQuotations(quotationPage.items);
            setCustomers(customerPage.items);
          }
        } else if (view === "invoices") {
          const [invoicePage, customerPage] = await Promise.all([
            apiRequest<Paginated<Invoice>>("/invoices?limit=100", accessToken!, {}, activeBusinessId),
            apiRequest<Paginated<Customer>>("/customers?limit=100", accessToken!, {}, activeBusinessId),
          ]);
          if (!cancelled) {
            setInvoices(invoicePage.items);
            setCustomers(customerPage.items);
          }
        } else if (view === "payments") {
          const [paymentPage, outstanding] = await Promise.all([
            apiRequest<Paginated<Payment>>("/payments?limit=100", accessToken!, {}, activeBusinessId),
            apiRequest<{ items: OutstandingInvoice[]; totalOutstanding: string | number; count: number }>(
              "/payments/outstanding",
              accessToken!,
              {},
              activeBusinessId,
            ),
          ]);
          if (!cancelled) {
            setPayments(paymentPage.items);
            setOutstandingInvoices(outstanding.items);
            setTotalOutstanding(outstanding.totalOutstanding);
          }
        } else if (view === "reports") {
          const summary = await apiRequest<ReportSummary>("/reports/summary", accessToken!, {}, activeBusinessId);
          if (!cancelled) setReportSummary(summary);
        }
      } catch (error) {
        if (!cancelled) setApiError(error instanceof Error ? error.message : "Unable to load business data.");
      } finally {
        if (!cancelled) setPageLoading(false);
      }
    }

    void loadPageData();
    return () => {
      cancelled = true;
    };
  }, [accessToken, activeBusinessId, view, customerSearch, leadStatusFilter, refreshCounter]);

  useEffect(() => {
    if (!toast) return;
    const handle = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(handle);
  }, [toast]);

  async function signIn() {
    if (!oidcUserManager) return;
    setAuthError("");
    try {
      await oidcUserManager.signinRedirect();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Unable to start sign-in.");
    }
  }

  async function signOut() {
    if (!oidcUserManager) return;
    try {
      await oidcUserManager.signoutRedirect();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Unable to sign out.");
    }
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken) return;
    setCreating(true);
    setApiError("");
    try {
      const created = await apiRequest<Business>(
        "/businesses",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({ name: businessName, currency: businessCurrency }),
        },
      );
      setBusinesses((current) => [...current, created]);
      setBusinessesLoaded(true);
      setActiveBusinessId(created.id);
      setBusinessName("");
      setShowWorkspaceForm(false);
      setToast("Workspace created.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to create workspace.");
    } finally {
      setCreating(false);
    }
  }

  async function createCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !activeBusinessId) return;
    setCreating(true);
    setApiError("");
    try {
      await apiRequest<Customer>(
        "/customers",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            name: customerForm.name,
            email: customerForm.email || undefined,
            phone: customerForm.phone || undefined,
            notes: customerForm.notes || undefined,
          }),
        },
        activeBusinessId,
      );
      setCustomerForm({ name: "", email: "", phone: "", notes: "" });
      setShowCustomerForm(false);
      setRefreshCounter((value) => value + 1);
      setToast("Customer saved.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to create customer.");
    } finally {
      setCreating(false);
    }
  }

  async function createLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !activeBusinessId) return;
    setCreating(true);
    setApiError("");
    try {
      await apiRequest<Lead>(
        "/leads",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            title: leadForm.title,
            customerId: leadForm.customerId || undefined,
            source: leadForm.source || undefined,
            expectedValue: leadForm.expectedValue ? Number(leadForm.expectedValue) : undefined,
          }),
        },
        activeBusinessId,
      );
      setLeadForm({ title: "", customerId: "", source: "", expectedValue: "" });
      setShowLeadForm(false);
      setRefreshCounter((value) => value + 1);
      setToast("Lead created.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to create lead.");
    } finally {
      setCreating(false);
    }
  }

  async function updateLeadStatus(id: string, status: LeadStatus) {
    if (!accessToken || !activeBusinessId) return;
    setApiError("");
    try {
      await apiRequest<Lead>(
        `/leads/${encodeURIComponent(id)}`,
        accessToken,
        { method: "PATCH", body: JSON.stringify({ status }) },
        activeBusinessId,
      );
      setRefreshCounter((value) => value + 1);
      setToast("Lead status updated.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to update lead.");
    }
  }


  async function createQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !activeBusinessId) return;
    setCreating(true);
    setApiError("");
    try {
      await apiRequest<Quotation>(
        "/quotations",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            customerId: quotationForm.customerId,
            items: [{
              description: quotationForm.description,
              quantity: Number(quotationForm.quantity),
              unitPrice: Number(quotationForm.unitPrice),
              taxRate: Number(quotationForm.taxRate || "0"),
            }],
          }),
        },
        activeBusinessId,
      );
      setShowQuotationForm(false);
      setQuotationForm({ customerId: "", description: "", quantity: "1", unitPrice: "", taxRate: "0" });
      setRefreshCounter((value) => value + 1);
      setToast("Draft quotation created.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to create quotation.");
    } finally {
      setCreating(false);
    }
  }

  async function issueQuotation(quotation: Quotation) {
    if (!accessToken || !activeBusinessId) return;
    const confirmed = window.confirm(`Issue quotation ${quotation.number} for ${quotation.customerName}?`);
    if (!confirmed) return;
    setApiError("");
    try {
      await apiRequest<Quotation>(
        `/quotations/${encodeURIComponent(quotation.id)}/issue`,
        accessToken,
        { method: "POST" },
        activeBusinessId,
      );
      setRefreshCounter((value) => value + 1);
      setToast(`Quotation ${quotation.number} issued.`);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to issue quotation.");
    }
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !activeBusinessId) return;
    setCreating(true);
    setApiError("");
    try {
      await apiRequest<Invoice>(
        "/invoices",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            customerId: invoiceForm.customerId,
            dueDate: invoiceForm.dueDate || undefined,
            items: [{
              description: invoiceForm.description,
              quantity: Number(invoiceForm.quantity),
              unitPrice: Number(invoiceForm.unitPrice),
              taxRate: Number(invoiceForm.taxRate || "0"),
            }],
          }),
        },
        activeBusinessId,
      );
      setShowInvoiceForm(false);
      setInvoiceForm({ customerId: "", dueDate: "", description: "", quantity: "1", unitPrice: "", taxRate: "0" });
      setRefreshCounter((value) => value + 1);
      setToast("Draft invoice created.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to create invoice.");
    } finally {
      setCreating(false);
    }
  }

  async function issueInvoice(invoice: Invoice) {
    if (!accessToken || !activeBusinessId) return;
    const confirmed = window.confirm(`Issue invoice ${invoice.number} for ${invoice.customerName}? This will finalize the invoice number and issue date.`);
    if (!confirmed) return;
    setApiError("");
    try {
      await apiRequest<Invoice>(
        `/invoices/${encodeURIComponent(invoice.id)}/issue`,
        accessToken,
        { method: "POST" },
        activeBusinessId,
      );
      setRefreshCounter((value) => value + 1);
      setToast(`Invoice ${invoice.number} issued.`);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to issue invoice.");
    }
  }

  function openPaymentForm(invoice: OutstandingInvoice) {
    setPaymentTarget(invoice);
    setPaymentForm({
      amount: Number(invoice.balanceDue).toFixed(2),
      method: "UPI",
      reference: "",
      idempotencyKey: globalThis.crypto.randomUUID(),
    });
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !activeBusinessId || !paymentTarget) return;
    const amount = Number(paymentForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setApiError("Enter a valid payment amount.");
      return;
    }
    const confirmed = window.confirm(
      `Record ${currencyLabel(amount, activeBusiness?.currency ?? "INR")} against invoice ${paymentTarget.number}?`,
    );
    if (!confirmed) return;
    setCreating(true);
    setApiError("");
    try {
      await apiRequest<Payment>(
        "/payments",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            invoiceId: paymentTarget.id,
            amount,
            method: paymentForm.method,
            reference: paymentForm.reference || undefined,
            idempotencyKey: paymentForm.idempotencyKey,
          }),
        },
        activeBusinessId,
      );
      setPaymentTarget(null);
      setPaymentForm({ amount: "", method: "UPI", reference: "", idempotencyKey: "" });
      setRefreshCounter((value) => value + 1);
      setToast("Payment recorded.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to record payment.");
    } finally {
      setCreating(false);
    }
  }

  if (!sessionReady) {
    return <div className="boot-screen"><div className="brand-mark">B</div><span>Loading BizPilot AI…</span></div>;
  }

  if (!user || user.expired || !accessToken) {
    return (
      <div className="auth-screen">
        <div className="auth-left">
          <div className="brand-lockup"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div>
          <div className="auth-message">
            <p className="eyebrow">SMALL BUSINESS, CLEARER CONTROL</p>
            <h1>Run the work.<br /><span>See the whole picture.</span></h1>
            <p>Keep customers, sales leads and everyday business activity organized in one workspace, with AI tools alongside your dashboard.</p>
            <div className="auth-benefits">
              <span><i>✓</i> Customer and lead tracking</span>
              <span><i>✓</i> Quotations, invoices and payment workflows</span>
              <span><i>✓</i> Business insights from plain-language questions</span>
            </div>
          </div>
          <small>© {new Date().getFullYear()} BizPilot AI</small>
        </div>
        <div className="auth-right">
          <div className="login-card">
            <div className="login-icon">↗</div>
            <h2>Welcome to BizPilot AI</h2>
            <p>Sign in securely to access your business workspace.</p>
            {!oidcConfigured ? (
              <div className="setup-warning">
                <strong>Sign-in is not configured yet</strong>
                <span>Set the OIDC authority, client ID and resource URL in the web environment. See <code>docs/LOCAL_SETUP.md</code>.</span>
              </div>
            ) : (
              <button className="primary-button full-button" onClick={() => void signIn()}>Sign in securely <span>→</span></button>
            )}
            {authError && <div className="error-banner">{authError}</div>}
            <div className="login-security"><span>⌑</span> Your sign-in is handled by your configured identity provider.</div>
          </div>
        </div>
      </div>
    );
  }

  if (accessToken && !businessesLoaded) {
    return <div className="boot-screen"><div className="spinner" /><span>Loading your workspaces…</span></div>;
  }

  if (businessesLoaded && businesses.length === 0 && apiError) {
    return <div className="onboarding-screen"><div className="brand-lockup"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div><div className="onboarding-card"><p className="eyebrow">WORKSPACE CONNECTION</p><h1>We couldn't load your businesses</h1><p>{apiError}</p><button className="primary-button full-button" onClick={() => { setApiError(""); setRefreshCounter((value) => value + 1); }}>Retry connection</button></div><button className="text-button onboarding-signout" onClick={() => void signOut()}>Sign out</button></div>;
  }

  if (businessesLoaded && businesses.length === 0 && !pageLoading) {
    return (
      <div className="onboarding-screen">
        <div className="brand-lockup"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div>
        <div className="onboarding-card">
          <p className="eyebrow">FIRST STEP</p>
          <h1>Create your business workspace</h1>
          <p>Your customers and sales activity will be organized here. You can add more workspaces later.</p>
          <form onSubmit={(event) => void createWorkspace(event)}>
            <label>Business name<input required value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="e.g. Sharma Traders" /></label>
            <label>Currency<select value={businessCurrency} onChange={(event) => setBusinessCurrency(event.target.value)}><option value="INR">INR · Indian Rupee</option><option value="USD">USD · US Dollar</option><option value="GBP">GBP · Pound Sterling</option><option value="AED">AED · UAE Dirham</option></select></label>
            <button className="primary-button full-button" disabled={creating}>{creating ? "Creating…" : "Create workspace"}</button>
          </form>
          {apiError && <div className="error-banner">{apiError}</div>}
        </div>
        <button className="text-button onboarding-signout" onClick={() => void signOut()}>Sign out</button>
      </div>
    );
  }

  const navItems: Array<{ id: View; label: string; icon: string; section?: string }> = [
    { id: "overview", label: "Overview", icon: "⌂" },
    { id: "customers", label: "Customers", icon: "◎", section: "RELATIONSHIPS" },
    { id: "leads", label: "Sales leads", icon: "↗" },
    { id: "quotations", label: "Quotations", icon: "▤", section: "OPERATIONS" },
    { id: "invoices", label: "Invoices", icon: "▧" },
    { id: "payments", label: "Payments", icon: "₹" },
    { id: "reports", label: "Reports", icon: "◷", section: "INSIGHTS" },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-badge"><div className="workspace-avatar">{initials(activeBusiness?.name ?? "Business")}</div><div className="workspace-copy"><strong>{activeBusiness?.name ?? "Business"}</strong><small>{activeBusiness?.role ?? "Member"}</small></div><span className="workspace-chevron">⌄</span></div>
        <nav className="side-nav">
          {navItems.map((item) => (
            <div key={item.id}>
              {item.section && <div className="nav-section">{item.section}</div>}
              <button className={`nav-link ${view === item.id ? "active" : ""}`} onClick={() => setView(item.id)}>
                <span className="nav-icon">{item.icon}</span>{item.label}
                
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-ai"><div className="ai-spark">✦</div><strong>Ask BizPilot AI</strong><span>Use your business data in ChatGPT.</span><small>Connect ChatGPT after your public MCP endpoint is deployed.</small></div>
          <div className="sidebar-user"><div className="user-avatar">{initials(displayName)}</div><div className="user-copy"><strong>{displayName}</strong><small>{email || "Signed in"}</small></div><button className="icon-button" title="Sign out" onClick={() => void signOut()}>↪</button></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="mobile-brand"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div>
          <div className="breadcrumbs">Workspace <span>/</span> <strong>{navItems.find((item) => item.id === view)?.label ?? "Overview"}</strong></div>
          <div className="topbar-actions">
            <select className="business-select" aria-label="Active business" value={activeBusinessId} onChange={(event) => setActiveBusinessId(event.target.value)}>
              {businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}
            </select>
            <button className="new-workspace-button" onClick={() => { setBusinessName(""); setShowWorkspaceForm(true); }}>+ <span>Workspace</span></button>
            <div className="user-avatar top-avatar">{initials(displayName)}</div>
          </div>
        </header>

        <div className="content-area">
          {apiError && <div className="error-banner page-error"><span>{apiError}</span><button onClick={() => setApiError("")}>×</button></div>}
          {view === "overview" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">BUSINESS OVERVIEW</p><h1>Good to see you, {displayName.split(" ")[0]}.</h1><p>Here’s what’s happening in {activeBusiness?.name ?? "your business"} today.</p></div>
                <button className="outline-button" onClick={() => setRefreshCounter((value) => value + 1)}>↻ Refresh</button>
              </div>
              <div className="metric-grid">
                <MetricCard title="Total customers" value={customerTotal.toLocaleString()} helper="In this workspace" icon="◎" />
                <MetricCard title="Sales leads" value={leadTotal.toLocaleString()} helper="Across all lead stages" icon="↗" />
                <MetricCard title="Qualified leads" value={leads.filter((lead) => lead.status === "QUALIFIED").length.toLocaleString()} helper="First 100 recent leads" icon="◇" />
                <MetricCard title="Won leads" value={leads.filter((lead) => lead.status === "WON").length.toLocaleString()} helper="First 100 recent leads" icon="✓" />
              </div>
              <div className="overview-grid">
                <section className="surface-card">
                  <div className="card-heading"><div><h2>Sales pipeline</h2><p>Recent leads grouped by status</p></div><button className="text-button" onClick={() => setView("leads")}>View leads →</button></div>
                  <div className="pipeline-list">
                    {leadStatuses.map((status) => {
                      const count = leads.filter((lead) => lead.status === status).length;
                      const total = Math.max(1, leads.length);
                      return <div className="pipeline-row" key={status}><span>{statusLabel(status)}</span><div className="pipeline-track"><div className={`pipeline-fill status-${status.toLowerCase()}`} style={{ width: `${(count / total) * 100}%` }} /></div><strong>{count}</strong></div>;
                    })}
                  </div>
                  {leads.length === 0 && <EmptyState title="No leads yet" text="Create your first lead to start tracking opportunities." />}
                </section>
                <section className="surface-card">
                  <div className="card-heading"><div><h2>Quick actions</h2><p>Common tasks for your workspace</p></div></div>
                  <div className="quick-actions">
                    <button onClick={() => { setView("customers"); setShowCustomerForm(true); }}><span className="quick-icon violet">＋</span><span><strong>Add a customer</strong><small>Save a new customer record</small></span><b>→</b></button>
                    <button onClick={() => { setView("leads"); setShowLeadForm(true); }}><span className="quick-icon mint">↗</span><span><strong>Create a sales lead</strong><small>Track a new opportunity</small></span><b>→</b></button>
                    <button onClick={() => setView("reports")}><span className="quick-icon amber">▥</span><span><strong>View reports</strong><small>Understand business activity</small></span><b>→</b></button>
                  </div>
                </section>
              </div>
              <section className="surface-card recent-leads">
                <div className="card-heading"><div><h2>Recent sales leads</h2><p>Your latest opportunities</p></div><button className="text-button" onClick={() => setView("leads")}>All leads →</button></div>
                {leads.length > 0 ? <LeadTable leads={leads.slice(0, 5)} currency={activeBusiness?.currency ?? "INR"} onStatusChange={updateLeadStatus} compact /> : <EmptyState title="Your pipeline is ready" text="New opportunities will appear here when you add leads." />}
              </section>
            </>
          )}

          {view === "customers" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">RELATIONSHIPS</p><h1>Customers</h1><p>Keep customer details organized and easy to find.</p></div>
                <button className="primary-button" onClick={() => setShowCustomerForm(true)}>＋ Add customer</button>
              </div>
              <section className="surface-card data-card">
                <div className="data-toolbar"><div><h2>All customers <span className="count-pill">{customerTotal}</span></h2><p>Search by name, email or phone.</p></div><div className="search-field"><span>⌕</span><input aria-label="Search customers" placeholder="Search customers…" value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} /></div></div>
                {pageLoading ? <LoadingState /> : customers.length > 0 ? (
                  <div className="table-scroll"><table><thead><tr><th>Customer</th><th>Contact</th><th>Added</th><th>Notes</th></tr></thead><tbody>
                    {customers.map((customer) => <tr key={customer.id}><td><div className="person-cell"><div className="person-avatar">{initials(customer.name)}</div><strong>{customer.name}</strong></div></td><td><div className="contact-cell">{customer.email || "—"}<small>{customer.phone || ""}</small></div></td><td>{dateLabel(customer.createdAt)}</td><td className="notes-cell">{customer.notes || "—"}</td></tr>)}
                  </tbody></table></div>
                ) : <EmptyState title="No customers found" text={customerSearch ? "Try another search term or add this customer." : "Add your first customer to start building your customer list."} />}
              </section>
            </>
          )}

          {view === "leads" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">SALES PIPELINE</p><h1>Sales leads</h1><p>Track opportunities from first contact to conversion.</p></div>
                <button className="primary-button" onClick={() => setShowLeadForm(true)}>＋ Create lead</button>
              </div>
              <section className="surface-card data-card">
                <div className="data-toolbar"><div><h2>All leads <span className="count-pill">{leadTotal}</span></h2><p>Update lead status as opportunities move forward.</p></div><select className="filter-select" value={leadStatusFilter} onChange={(event) => setLeadStatusFilter(event.target.value)}><option value="ALL">All statuses</option>{leadStatuses.map((status) => <option value={status} key={status}>{statusLabel(status)}</option>)}</select></div>
                {pageLoading ? <LoadingState /> : leads.length > 0 ? <LeadTable leads={leads} currency={activeBusiness?.currency ?? "INR"} onStatusChange={updateLeadStatus} /> : <EmptyState title="No leads in this view" text="Create a lead or change the selected status filter." />}
              </section>
            </>
          )}

          {view === "quotations" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">SALES DOCUMENTS</p><h1>Quotations</h1><p>Prepare customer proposals and issue them when approved.</p></div>
                <button className="primary-button" onClick={() => setShowQuotationForm(true)}>＋ Create quotation</button>
              </div>
              <section className="surface-card data-card">
                <div className="data-toolbar"><div><h2>All quotations <span className="count-pill">{quotations.length}</span></h2><p>Draft and issued quotations for this workspace.</p></div><button className="outline-button" onClick={() => setRefreshCounter((value) => value + 1)}>↻ Refresh</button></div>
                {pageLoading ? <LoadingState /> : quotations.length ? <div className="table-scroll"><table><thead><tr><th>Quotation</th><th>Customer</th><th>Created</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>
                  {quotations.map((quotation) => <tr key={quotation.id}><td><strong className="lead-title">{quotation.number}</strong><small className="table-subtitle">Created {dateLabel(quotation.createdAt)}</small></td><td>{quotation.customer?.name ?? quotation.customerName}</td><td>{dateLabel(quotation.createdAt)}</td><td>{currencyLabel(quotation.total, activeBusiness?.currency ?? "INR")}</td><td><span className={`status-chip status-${quotation.status.toLowerCase()}`}>{statusLabel(quotation.status)}</span></td><td>{quotation.status === "DRAFT" ? <button className="text-button" onClick={() => void issueQuotation(quotation)}>Issue quotation</button> : "—"}</td></tr>)}
                </tbody></table></div> : <EmptyState title="No quotations yet" text="Create a draft quotation for one of your customers." />}
              </section>
            </>
          )}

          {view === "invoices" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">BILLING</p><h1>Invoices</h1><p>Create draft invoices, issue them, and track collected amounts.</p></div>
                <button className="primary-button" onClick={() => setShowInvoiceForm(true)}>＋ Create invoice</button>
              </div>
              <section className="surface-card data-card">
                <div className="data-toolbar"><div><h2>All invoices <span className="count-pill">{invoices.length}</span></h2><p>Invoice totals and payment status for this workspace.</p></div><button className="outline-button" onClick={() => setRefreshCounter((value) => value + 1)}>↻ Refresh</button></div>
                {pageLoading ? <LoadingState /> : invoices.length ? <div className="table-scroll"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Due date</th><th>Total</th><th>Paid</th><th>Status</th><th>Action</th></tr></thead><tbody>
                  {invoices.map((invoice) => <tr key={invoice.id}><td><strong className="lead-title">{invoice.number}</strong></td><td>{invoice.customer?.name ?? invoice.customerName}</td><td>{invoice.dueDate ? dateLabel(invoice.dueDate) : "—"}</td><td>{currencyLabel(invoice.total, activeBusiness?.currency ?? "INR")}</td><td>{currencyLabel(invoice.amountPaid, activeBusiness?.currency ?? "INR")}</td><td><span className={`status-chip status-${invoice.status.toLowerCase()}`}>{statusLabel(invoice.status)}</span></td><td>{invoice.status === "DRAFT" ? <button className="text-button" onClick={() => void issueInvoice(invoice)}>Issue invoice</button> : invoice.status === "ISSUED" ? <button className="text-button" onClick={() => setView("payments")}>Payments →</button> : "—"}</td></tr>)}
                </tbody></table></div> : <EmptyState title="No invoices yet" text="Create a draft invoice for a customer and issue it when ready." />}
              </section>
            </>
          )}

          {view === "payments" && (
            <>
              <div className="page-heading">
                <div><p className="eyebrow">CASH FLOW</p><h1>Payments</h1><p>Record money received and keep outstanding balances visible.</p></div>
                <button className="outline-button" onClick={() => setRefreshCounter((value) => value + 1)}>↻ Refresh</button>
              </div>
              <div className="metric-grid">
                <MetricCard title="Outstanding balance" value={currencyLabel(totalOutstanding, activeBusiness?.currency ?? "INR")} helper="Across issued invoices" icon="₹" />
                <MetricCard title="Open invoices" value={outstandingInvoices.length.toLocaleString()} helper="Invoices with a balance due" icon="▧" />
                <MetricCard title="Payments recorded" value={payments.length.toLocaleString()} helper="Most recent 100 entries" icon="✓" />
                <MetricCard title="Collected" value={currencyLabel(payments.reduce((sum, payment) => sum + Number(payment.amount), 0), activeBusiness?.currency ?? "INR")} helper="From the latest 100 payments" icon="↗" />
              </div>
              <section className="surface-card data-card payment-outstanding">
                <div className="data-toolbar"><div><h2>Outstanding invoices <span className="count-pill">{outstandingInvoices.length}</span></h2><p>Record a payment against an issued invoice.</p></div></div>
                {pageLoading ? <LoadingState /> : outstandingInvoices.length ? <div className="table-scroll"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Due date</th><th>Invoice total</th><th>Balance due</th><th>Action</th></tr></thead><tbody>
                  {outstandingInvoices.map((invoice) => <tr key={invoice.id}><td><strong className="lead-title">{invoice.number}</strong></td><td>{invoice.customer.name}</td><td>{invoice.dueDate ? dateLabel(invoice.dueDate) : "—"}</td><td>{currencyLabel(invoice.total, activeBusiness?.currency ?? "INR")}</td><td><strong>{currencyLabel(invoice.balanceDue, activeBusiness?.currency ?? "INR")}</strong></td><td><button className="text-button" onClick={() => openPaymentForm(invoice)}>Record payment</button></td></tr>)}
                </tbody></table></div> : <EmptyState title="Nothing outstanding" text="Issued invoices with an unpaid balance will appear here." />}
              </section>
              <section className="surface-card data-card recent-leads">
                <div className="data-toolbar"><div><h2>Payment ledger <span className="count-pill">{payments.length}</span></h2><p>Recorded receipts for this workspace.</p></div></div>
                {pageLoading ? <LoadingState /> : payments.length ? <div className="table-scroll"><table><thead><tr><th>Received</th><th>Invoice</th><th>Method</th><th>Reference</th><th>Amount</th><th>Status</th></tr></thead><tbody>
                  {payments.map((payment) => <tr key={payment.id}><td>{dateLabel(payment.receivedAt ?? payment.createdAt)}</td><td><strong className="lead-title">{payment.invoice.number}</strong></td><td>{payment.method ?? "—"}</td><td>{payment.reference ?? "—"}</td><td>{currencyLabel(payment.amount, activeBusiness?.currency ?? "INR")}</td><td><span className="status-chip status-won">{statusLabel(payment.status)}</span></td></tr>)}
                </tbody></table></div> : <EmptyState title="No payments recorded" text="When a customer pays an issued invoice, record the receipt here." />}
              </section>
            </>
          )}

          {view === "reports" && (
            <section className="reports-page">
              <div className="page-heading">
                <div><p className="eyebrow">BUSINESS INSIGHTS</p><h1>Reports</h1><p>A quick read on customers, sales activity, invoicing and collections.</p></div>
                <button className="outline-button" onClick={() => setRefreshCounter((value) => value + 1)}>↻ Refresh</button>
              </div>
              {pageLoading && <LoadingState />}
              {!pageLoading && reportSummary && (
                <>
                  <div className="metric-grid">
                    <MetricCard title="Customers" value={reportSummary.customers.toLocaleString()} helper="In this workspace" icon="◎" />
                    <MetricCard title="Sales leads" value={reportSummary.leads.toLocaleString()} helper="All pipeline stages" icon="↗" />
                    <MetricCard title="Quotations" value={reportSummary.quotations.toLocaleString()} helper="Draft and issued" icon="▤" />
                    <MetricCard title="Issued invoices" value={reportSummary.issuedInvoices.toLocaleString()} helper="Excludes drafts and voids" icon="▧" />
                    <MetricCard title="Invoiced value" value={currencyLabel(reportSummary.invoicedAmount, activeBusiness?.currency ?? "INR")} helper="Issued invoices" icon="₹" />
                    <MetricCard title="Payments received" value={currencyLabel(reportSummary.paymentsReceived, activeBusiness?.currency ?? "INR")} helper="Completed ledger entries" icon="✓" />
                    <MetricCard title="Outstanding" value={currencyLabel(reportSummary.outstandingAmount, activeBusiness?.currency ?? "INR")} helper="Unpaid invoice balance" icon="◷" />
                    <MetricCard title="Overdue invoices" value={reportSummary.overdueInvoiceCount.toLocaleString()} helper="Past due with a balance" icon="!" />
                  </div>
                  <section className="surface-card reports-pipeline">
                    <div className="card-heading"><div><h2>Lead distribution</h2><p>Current count by pipeline stage</p></div><button className="text-button" onClick={() => setView("leads")}>Open leads →</button></div>
                    <div className="pipeline-list">
                      {leadStatuses.map((status) => (
                        <div className="pipeline-row" key={status}>
                          <span>{statusLabel(status)}</span>
                          <div className="pipeline-track">
                            <div className={`pipeline-fill status-${status.toLowerCase()}`} style={{ width: `${(reportSummary.leadStatusCounts[status] ?? 0) / Math.max(1, reportSummary.leads) * 100}%` }} />
                          </div>
                          <strong>{reportSummary.leadStatusCounts[status] ?? 0}</strong>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}
              {!pageLoading && !reportSummary && <EmptyState title="Reports unavailable" text="Refresh the page or check your report permission." />}
            </section>
          )}
        </div>
      </main>

      {showWorkspaceForm && (
        <Modal title="Create workspace" onClose={() => setShowWorkspaceForm(false)}>
          <form className="modal-form" onSubmit={(event) => void createWorkspace(event)}>
            <label>Business name<input autoFocus required value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="e.g. Sharma Traders" /></label>
            <label>Currency<select value={businessCurrency} onChange={(event) => setBusinessCurrency(event.target.value)}><option value="INR">INR · Indian Rupee</option><option value="USD">USD · US Dollar</option><option value="GBP">GBP · Pound Sterling</option><option value="AED">AED · UAE Dirham</option></select></label>
            <div className="modal-actions"><button type="button" className="outline-button" onClick={() => setShowWorkspaceForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={creating}>{creating ? "Creating…" : "Create workspace"}</button></div>
          </form>
        </Modal>
      )}

      {showQuotationForm && (
        <Modal title="Create quotation" onClose={() => setShowQuotationForm(false)}>
          <form className="modal-form" onSubmit={(event) => void createQuotation(event)}>
            <label>Customer<select required value={quotationForm.customerId} onChange={(event) => setQuotationForm({ ...quotationForm, customerId: event.target.value })}><option value="">Select a customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
            {customers.length === 0 && <p className="form-hint">Add a customer before creating a quotation.</p>}
            <label>Item description<input required value={quotationForm.description} onChange={(event) => setQuotationForm({ ...quotationForm, description: event.target.value })} placeholder="Product or service" /></label>
            <div className="form-three-columns"><label>Quantity<input type="number" min="0.001" step="0.001" required value={quotationForm.quantity} onChange={(event) => setQuotationForm({ ...quotationForm, quantity: event.target.value })} /></label><label>Unit price<input type="number" min="0" step="0.01" required value={quotationForm.unitPrice} onChange={(event) => setQuotationForm({ ...quotationForm, unitPrice: event.target.value })} placeholder="0.00" /></label><label>Tax %<input type="number" min="0" max="100" step="0.01" value={quotationForm.taxRate} onChange={(event) => setQuotationForm({ ...quotationForm, taxRate: event.target.value })} /></label></div>
            <div className="modal-actions"><button type="button" className="outline-button" onClick={() => setShowQuotationForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={creating || customers.length === 0}>{creating ? "Saving…" : "Save draft"}</button></div>
          </form>
        </Modal>
      )}

      {showInvoiceForm && (
        <Modal title="Create invoice" onClose={() => setShowInvoiceForm(false)}>
          <form className="modal-form" onSubmit={(event) => void createInvoice(event)}>
            <label>Customer<select required value={invoiceForm.customerId} onChange={(event) => setInvoiceForm({ ...invoiceForm, customerId: event.target.value })}><option value="">Select a customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
            {customers.length === 0 && <p className="form-hint">Add a customer before creating an invoice.</p>}
            <label>Due date<input type="date" value={invoiceForm.dueDate} onChange={(event) => setInvoiceForm({ ...invoiceForm, dueDate: event.target.value })} /></label>
            <label>Item description<input required value={invoiceForm.description} onChange={(event) => setInvoiceForm({ ...invoiceForm, description: event.target.value })} placeholder="Product or service" /></label>
            <div className="form-three-columns"><label>Quantity<input type="number" min="0.001" step="0.001" required value={invoiceForm.quantity} onChange={(event) => setInvoiceForm({ ...invoiceForm, quantity: event.target.value })} /></label><label>Unit price<input type="number" min="0" step="0.01" required value={invoiceForm.unitPrice} onChange={(event) => setInvoiceForm({ ...invoiceForm, unitPrice: event.target.value })} placeholder="0.00" /></label><label>Tax %<input type="number" min="0" max="100" step="0.01" value={invoiceForm.taxRate} onChange={(event) => setInvoiceForm({ ...invoiceForm, taxRate: event.target.value })} /></label></div>
            <div className="modal-actions"><button type="button" className="outline-button" onClick={() => setShowInvoiceForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={creating || customers.length === 0}>{creating ? "Saving…" : "Save draft"}</button></div>
          </form>
        </Modal>
      )}

      {paymentTarget && (
        <Modal title={`Record payment · ${paymentTarget.number}`} onClose={() => setPaymentTarget(null)}>
          <form className="modal-form" onSubmit={(event) => void recordPayment(event)}>
            <div className="payment-context"><strong>{paymentTarget.customer.name}</strong><span>Outstanding balance: {currencyLabel(paymentTarget.balanceDue, activeBusiness?.currency ?? "INR")}</span></div>
            <label>Amount received ({activeBusiness?.currency ?? "INR"})<input type="number" min="0.01" step="0.01" required max={Number(paymentTarget.balanceDue)} value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} /></label>
            <label>Payment method<select value={paymentForm.method} onChange={(event) => setPaymentForm({ ...paymentForm, method: event.target.value })}><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CASH">Cash</option><option value="CARD">Card</option><option value="OTHER">Other</option></select></label>
            <label>Reference (optional)<input value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} placeholder="Transaction ID or receipt reference" /></label>
            <div className="modal-actions"><button type="button" className="outline-button" onClick={() => setPaymentTarget(null)}>Cancel</button><button type="submit" className="primary-button" disabled={creating}>{creating ? "Recording…" : "Record payment"}</button></div>
          </form>
        </Modal>
      )}

      {showCustomerForm && (
        <Modal title="Add customer" onClose={() => setShowCustomerForm(false)}>
          <form className="modal-form" onSubmit={(event) => void createCustomer(event)}>
            <label>Customer name<input autoFocus required value={customerForm.name} onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })} placeholder="e.g. Acme Stores" /></label>
            <div className="form-two-columns"><label>Email address<input type="email" value={customerForm.email} onChange={(event) => setCustomerForm({ ...customerForm, email: event.target.value })} placeholder="name@company.com" /></label><label>Phone number<input value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })} placeholder="+91…" /></label></div>
            <label>Notes<textarea rows={3} value={customerForm.notes} onChange={(event) => setCustomerForm({ ...customerForm, notes: event.target.value })} placeholder="Any useful customer details…" /></label>
            <div className="modal-actions"><button type="button" className="outline-button" onClick={() => setShowCustomerForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={creating}>{creating ? "Saving…" : "Save customer"}</button></div>
          </form>
        </Modal>
      )}

      {showLeadForm && (
        <Modal title="Create sales lead" onClose={() => setShowLeadForm(false)}>
          <form className="modal-form" onSubmit={(event) => void createLead(event)}>
            <label>Opportunity title<input autoFocus required value={leadForm.title} onChange={(event) => setLeadForm({ ...leadForm, title: event.target.value })} placeholder="e.g. Website development project" /></label>
            <label>Link to customer<select value={leadForm.customerId} onChange={(event) => setLeadForm({ ...leadForm, customerId: event.target.value })}><option value="">No customer selected</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
            <div className="form-two-columns"><label>Lead source<input value={leadForm.source} onChange={(event) => setLeadForm({ ...leadForm, source: event.target.value })} placeholder="Referral, website…" /></label><label>Expected value ({activeBusiness?.currency ?? "INR"})<input type="number" min="0" step="0.01" value={leadForm.expectedValue} onChange={(event) => setLeadForm({ ...leadForm, expectedValue: event.target.value })} placeholder="0.00" /></label></div>
            <div className="modal-actions"><button type="button" className="outline-button" onClick={() => setShowLeadForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={creating}>{creating ? "Creating…" : "Create lead"}</button></div>
          </form>
        </Modal>
      )}

      {toast && <div className="toast-message"><span>✓</span>{toast}</div>}
      {apiError && <div className="mobile-error-banner">{apiError}</div>}
    </div>
  );
}

function MetricCard({ title, value, helper, icon }: { title: string; value: string; helper: string; icon: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i>{icon}</i></div><strong>{value}</strong><small>{helper}</small></div>;
}

function statusLabel(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase().replace("_", " ");
}

function LeadTable({
  leads,
  currency,
  onStatusChange,
  compact = false,
}: {
  leads: Lead[];
  currency: string;
  onStatusChange: (id: string, status: LeadStatus) => void;
  compact?: boolean;
}) {
  return <div className="table-scroll"><table><thead><tr><th>Opportunity</th><th>Customer</th><th>Expected value</th><th>Status</th><th>Created</th></tr></thead><tbody>
    {leads.map((lead) => <tr key={lead.id}><td><strong className="lead-title">{lead.title}</strong>{lead.source && <small className="table-subtitle">{lead.source}</small>}</td><td>{lead.customer?.name ?? "—"}</td><td>{currencyLabel(lead.expectedValue, currency)}</td><td>{compact ? <span className={`status-chip status-${lead.status.toLowerCase()}`}>{statusLabel(lead.status)}</span> : <select className={`status-select status-${lead.status.toLowerCase()}`} value={lead.status} onChange={(event) => onStatusChange(lead.id, event.target.value as LeadStatus)}>{leadStatuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select>}</td><td>{dateLabel(lead.createdAt)}</td></tr>)}
  </tbody></table></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon">⌑</div><strong>{title}</strong><p>{text}</p></div>;
}

function LoadingState() {
  return <div className="loading-state"><div className="spinner" />Loading workspace data…</div>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-label={title}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>{children}</section></div>;
}

/**
 * Public sample-data preview. The flag is opt-in and never touches the live API.
 * Open the dashboard with ?demo=1 to inspect all product sections.
 */
export default function App() {
  const demoMode = import.meta.env.VITE_DEMO_MODE === "1" || new URLSearchParams(window.location.search).get("demo") === "1";
  return demoMode ? <DemoDashboard /> : <AuthenticatedDashboard />;
}
