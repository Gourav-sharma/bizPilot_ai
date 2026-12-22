import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Customer, Invoice, Lead, LeadStatus, Payment, Quotation } from "./lib/api";

type DemoView = "overview" | "customers" | "leads" | "quotations" | "invoices" | "payments" | "reports";
type CustomerForm = { name: string; email: string; phone: string; notes: string };
type LeadForm = { title: string; customerId: string; source: string; expectedValue: string };
type DocumentForm = { customerId: string; description: string; quantity: string; unitPrice: string; taxRate: string; dueDate: string };

const leadStages: LeadStatus[] = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"];
const demoDate = (day: number) => new Date(Date.UTC(2026, 11, day, 10)).toISOString();
const sampleCustomers: Customer[] = [
  { id: "demo-c1", name: "Aarav Retail", email: "accounts@aaravretail.example", phone: "+91 98765 10001", notes: "Retail business · Jaipur", createdAt: demoDate(12) },
  { id: "demo-c2", name: "BluePeak Studio", email: "hello@bluepeak.example", phone: "+91 98765 10002", notes: "Creative agency", createdAt: demoDate(15) },
  { id: "demo-c3", name: "GreenLeaf Foods", email: "finance@greenleaf.example", phone: "+91 98765 10003", notes: "Food and beverage", createdAt: demoDate(20) },
  { id: "demo-c4", name: "Northstar Academy", email: "admin@northstar.example", phone: "+91 98765 10004", notes: "Education services", createdAt: demoDate(22) },
];
const sampleLeads: Lead[] = [
  { id: "demo-l1", title: "E-commerce mobile app", source: "Referral", status: "PROPOSAL", expectedValue: 185000, customerId: "demo-c1", customer: { id: "demo-c1", name: "Aarav Retail" }, createdAt: demoDate(10) },
  { id: "demo-l2", title: "Brand website redesign", source: "Website", status: "QUALIFIED", expectedValue: 65000, customerId: "demo-c2", customer: { id: "demo-c2", name: "BluePeak Studio" }, createdAt: demoDate(11) },
  { id: "demo-l3", title: "Inventory management system", source: "Direct", status: "CONTACTED", expectedValue: 120000, customerId: "demo-c3", customer: { id: "demo-c3", name: "GreenLeaf Foods" }, createdAt: demoDate(12) },
  { id: "demo-l4", title: "School parent app", source: "Referral", status: "WON", expectedValue: 95000, customerId: "demo-c4", customer: { id: "demo-c4", name: "Northstar Academy" }, createdAt: demoDate(13) },
  { id: "demo-l5", title: "Annual support contract", source: "Existing customer", status: "NEW", expectedValue: 36000, customerId: "demo-c1", customer: { id: "demo-c1", name: "Aarav Retail" }, createdAt: demoDate(15) },
];
const sampleQuotations: Quotation[] = [
  { id: "demo-q1", number: "QTN-000021", status: "ISSUED", subtotal: 60000, taxTotal: 10800, total: 70800, customerName: "BluePeak Studio", customerEmail: "hello@bluepeak.example", createdAt: demoDate(5), issuedAt: demoDate(6), customer: { id: "demo-c2", name: "BluePeak Studio" } },
  { id: "demo-q2", number: "QTN-000022", status: "DRAFT", subtotal: 125000, taxTotal: 22500, total: 147500, customerName: "Aarav Retail", customerEmail: "accounts@aaravretail.example", createdAt: demoDate(15), issuedAt: null, customer: { id: "demo-c1", name: "Aarav Retail" } },
];
const sampleInvoices: Invoice[] = [
  { id: "demo-i1", number: "INV-000018", status: "ISSUED", subtotal: 90000, taxTotal: 16200, total: 106200, amountPaid: 50000, customerName: "Northstar Academy", customerEmail: "admin@northstar.example", dueDate: "2026-12-28T00:00:00.000Z", issueDate: demoDate(1), createdAt: demoDate(1), customer: { id: "demo-c4", name: "Northstar Academy" } },
  { id: "demo-i2", number: "INV-000019", status: "ISSUED", subtotal: 60000, taxTotal: 10800, total: 70800, amountPaid: 0, customerName: "BluePeak Studio", customerEmail: "hello@bluepeak.example", dueDate: "2026-12-20T00:00:00.000Z", issueDate: demoDate(2), createdAt: demoDate(2), customer: { id: "demo-c2", name: "BluePeak Studio" } },
  { id: "demo-i3", number: "INV-000020", status: "DRAFT", subtotal: 35000, taxTotal: 6300, total: 41300, amountPaid: 0, customerName: "Aarav Retail", customerEmail: "accounts@aaravretail.example", dueDate: "2027-01-05T00:00:00.000Z", issueDate: null, createdAt: demoDate(17), customer: { id: "demo-c1", name: "Aarav Retail" } },
];
const samplePayments: Payment[] = [
  { id: "demo-p1", amount: 30000, status: "COMPLETED", method: "UPI", reference: "UPI-DEMO-1034", receivedAt: demoDate(8), createdAt: demoDate(8), invoice: { id: "demo-i1", number: "INV-000018", total: 106200 } },
  { id: "demo-p2", amount: 20000, status: "COMPLETED", method: "Bank transfer", reference: "NEFT-DEMO-2190", receivedAt: demoDate(14), createdAt: demoDate(14), invoice: { id: "demo-i1", number: "INV-000018", total: 106200 } },
];

function money(value: string | number | null | undefined, currency = "INR"): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value));
}
function dateText(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}
function initials(value: string): string {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "U";
}
function stageText(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase().replace("_", " ");
}
function Metric({ title, value, helper, icon }: { title: string; value: string; helper: string; icon: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i>{icon}</i></div><strong>{value}</strong><small>{helper}</small></div>;
}
function Empty({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><div className="empty-icon">⌑</div><strong>{title}</strong><p>{description}</p></div>;
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-label={title}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>{children}</section></div>;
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
    {leads.map(lead => <tr key={lead.id}>
      <td><strong className="lead-title">{lead.title}</strong>{lead.source && <small className="table-subtitle">{lead.source}</small>}</td>
      <td>{lead.customer?.name ?? "—"}</td>
      <td>{money(lead.expectedValue, currency)}</td>
      <td>{compact
        ? <span className={`status-chip status-${lead.status.toLowerCase()}`}>{stageText(lead.status)}</span>
        : <select className={`status-select status-${lead.status.toLowerCase()}`} value={lead.status} onChange={event => onStatusChange(lead.id, event.target.value as LeadStatus)}>{leadStages.map(stage => <option key={stage} value={stage}>{stageText(stage)}</option>)}</select>}
      </td>
      <td>{dateText(lead.createdAt)}</td>
    </tr>)}
  </tbody></table></div>;
}

export default function DemoDashboard() {
  const [view, setView] = useState<DemoView>("overview");
  const [customers, setCustomers] = useState(sampleCustomers);
  const [leads, setLeads] = useState(sampleLeads);
  const [quotations, setQuotations] = useState(sampleQuotations);
  const [invoices, setInvoices] = useState(sampleInvoices);
  const [payments, setPayments] = useState(samplePayments);
  const [search, setSearch] = useState("");
  const [leadFilter, setLeadFilter] = useState("ALL");
  const [customerOpen, setCustomerOpen] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [quotationOpen, setQuotationOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [toast, setToast] = useState("");
  const [customerForm, setCustomerForm] = useState<CustomerForm>({ name: "", email: "", phone: "", notes: "" });
  const [leadForm, setLeadForm] = useState<LeadForm>({ title: "", customerId: "", source: "", expectedValue: "" });
  const [documentForm, setDocumentForm] = useState<DocumentForm>({ customerId: "", description: "", quantity: "1", unitPrice: "", taxRate: "18", dueDate: "" });
  const businessName = "Origin Studio";
  const outstanding = invoices.filter(invoice => invoice.status === "ISSUED" && Number(invoice.total) > Number(invoice.amountPaid));
  const outstandingTotal = outstanding.reduce((sum, invoice) => sum + Number(invoice.total) - Number(invoice.amountPaid), 0);
  const collected = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const leadCounts = Object.fromEntries(leadStages.map(stage => [stage, leads.filter(lead => lead.status === stage).length]));
  const report = {
    customers: customers.length,
    leads: leads.length,
    leadStatusCounts: leadCounts,
    quotations: quotations.length,
    issuedInvoices: invoices.filter(invoice => invoice.status === "ISSUED").length,
    invoicedAmount: invoices.filter(invoice => invoice.status === "ISSUED").reduce((sum, invoice) => sum + Number(invoice.total), 0),
    paymentsReceived: collected,
    outstandingAmount: outstandingTotal,
    overdueInvoiceCount: outstanding.filter(invoice => invoice.dueDate && new Date(invoice.dueDate) < new Date("2026-12-22T00:00:00.000Z")).length,
  };
  const filteredCustomers = useMemo(() => customers.filter(customer => `${customer.name} ${customer.email ?? ""} ${customer.phone ?? ""}`.toLowerCase().includes(search.toLowerCase())), [customers, search]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }
  function resetDocument() {
    setDocumentForm({ customerId: "", description: "", quantity: "1", unitPrice: "", taxRate: "18", dueDate: "" });
  }
  function addCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCustomers(current => [{ id: `demo-c-${Date.now()}`, name: customerForm.name.trim(), email: customerForm.email || null, phone: customerForm.phone || null, notes: customerForm.notes || null, createdAt: new Date().toISOString() }, ...current]);
    setCustomerForm({ name: "", email: "", phone: "", notes: "" });
    setCustomerOpen(false);
    notify("Demo customer added locally.");
  }
  function addLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const customer = customers.find(item => item.id === leadForm.customerId);
    setLeads(current => [{ id: `demo-l-${Date.now()}`, title: leadForm.title.trim(), source: leadForm.source || null, status: "NEW", expectedValue: leadForm.expectedValue ? Number(leadForm.expectedValue) : null, customerId: customer?.id ?? null, customer: customer ? { id: customer.id, name: customer.name } : null, createdAt: new Date().toISOString() }, ...current]);
    setLeadForm({ title: "", customerId: "", source: "", expectedValue: "" });
    setLeadOpen(false);
    notify("Demo lead added locally.");
  }
  function addDocument(kind: "quotation" | "invoice", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const customer = customers.find(item => item.id === documentForm.customerId);
    if (!customer) return;
    const subtotal = Number(documentForm.quantity) * Number(documentForm.unitPrice);
    const tax = subtotal * Number(documentForm.taxRate || 0) / 100;
    const now = new Date().toISOString();
    if (kind === "quotation") {
      setQuotations(current => [{ id: `demo-q-${Date.now()}`, number: `QTN-DEMO-${current.length + 1}`, status: "DRAFT", subtotal, taxTotal: tax, total: subtotal + tax, customerName: customer.name, customerEmail: customer.email, createdAt: now, issuedAt: null, customer: { id: customer.id, name: customer.name } }, ...current]);
    } else {
      setInvoices(current => [{ id: `demo-i-${Date.now()}`, number: `INV-DEMO-${current.length + 1}`, status: "DRAFT", subtotal, taxTotal: tax, total: subtotal + tax, amountPaid: 0, customerName: customer.name, customerEmail: customer.email, dueDate: documentForm.dueDate || null, issueDate: null, createdAt: now, customer: { id: customer.id, name: customer.name } }, ...current]);
    }
    resetDocument();
    setQuotationOpen(false);
    setInvoiceOpen(false);
    notify(`Demo ${kind} created locally.`);
  }
  function issueQuotation(item: Quotation) {
    setQuotations(current => current.map(value => value.id === item.id ? { ...value, status: "ISSUED", issuedAt: new Date().toISOString() } : value));
    notify(`Demo quotation ${item.number} issued locally.`);
  }
  function issueInvoice(item: Invoice) {
    setInvoices(current => current.map(value => value.id === item.id ? { ...value, status: "ISSUED", issueDate: new Date().toISOString() } : value));
    notify(`Demo invoice ${item.number} issued locally.`);
  }
  function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentTarget) return;
    const amount = Number(paymentAmount);
    const due = Number(paymentTarget.total) - Number(paymentTarget.amountPaid);
    if (!Number.isFinite(amount) || amount <= 0 || amount > due) { notify("Enter an amount within the outstanding balance."); return; }
    const now = new Date().toISOString();
    setPayments(current => [{ id: `demo-p-${Date.now()}`, amount, status: "COMPLETED", method: "Demo receipt", reference: "DEMO-LOCAL", receivedAt: now, createdAt: now, invoice: { id: paymentTarget.id, number: paymentTarget.number, total: paymentTarget.total } }, ...current]);
    setInvoices(current => current.map(value => value.id === paymentTarget.id ? { ...value, amountPaid: Number(value.amountPaid) + amount } : value));
    setPaymentTarget(null);
    setPaymentAmount("");
    notify("Demo payment recorded locally.");
  }

  const nav: Array<{ id: DemoView; label: string; icon: string; section?: string }> = [
    { id: "overview", label: "Overview", icon: "⌂" },
    { id: "customers", label: "Customers", icon: "◎", section: "RELATIONSHIPS" },
    { id: "leads", label: "Sales leads", icon: "↗" },
    { id: "quotations", label: "Quotations", icon: "▤", section: "OPERATIONS" },
    { id: "invoices", label: "Invoices", icon: "▧" },
    { id: "payments", label: "Payments", icon: "₹" },
    { id: "reports", label: "Reports", icon: "◷", section: "INSIGHTS" },
  ];

  return <div className="app-shell demo-shell">
    <aside className="sidebar">
      <div className="brand-lockup"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div>
      <div className="workspace-label">DEMO WORKSPACE</div>
      <div className="workspace-badge"><div className="workspace-avatar">OS</div><div className="workspace-copy"><strong>{businessName}</strong><small>Sample data · Owner</small></div><span className="workspace-chevron">⌄</span></div>
      <nav className="side-nav">{nav.map(item => <div key={item.id}>{item.section && <div className="nav-section">{item.section}</div>}<button className={`nav-link ${view === item.id ? "active" : ""}`} onClick={() => setView(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}</button></div>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-ai"><div className="ai-spark">✦</div><strong>Ask BizPilot AI</strong><span>Connect ChatGPT after your MCP endpoint is deployed.</span><small>Demo preview · No live AI connection</small></div><div className="sidebar-user"><div className="user-avatar">GS</div><div className="user-copy"><strong>Gourav (Demo)</strong><small>demo@bizpilot.local</small></div></div></div>
    </aside>
    <main className="main-panel">
      <header className="topbar"><div className="mobile-brand"><div className="brand-mark">B</div><span>BizPilot <b>AI</b></span></div><div className="breadcrumbs">Demo workspace <span>/</span> <strong>{nav.find(item => item.id === view)?.label}</strong></div><div className="topbar-actions"><span className="demo-mode-chip">DEMO MODE</span><span className="user-avatar top-avatar">GS</span></div></header>
      <div className="demo-banner"><span>DEMO PREVIEW</span> Fictional sample records only. Changes stay in this browser session and are never sent to the live API.</div>
      <div className="content-area">
        {view === "overview" && <>
          <div className="page-heading"><div><p className="eyebrow">BUSINESS OVERVIEW</p><h1>Good to see you, Gourav.</h1><p>Here’s what’s happening in {businessName} today.</p></div><button className="outline-button" onClick={() => notify("Demo data is ready to explore.")}>↻ Refresh</button></div>
          <div className="metric-grid"><Metric title="Total customers" value={customers.length.toLocaleString()} helper="In this workspace" icon="◎"/><Metric title="Sales leads" value={leads.length.toLocaleString()} helper="Across all lead stages" icon="↗"/><Metric title="Outstanding balance" value={money(outstandingTotal)} helper="Across issued invoices" icon="₹"/><Metric title="Payments received" value={money(collected)} helper="Demo payment ledger" icon="✓"/></div>
          <div className="overview-grid">
            <section className="surface-card"><div className="card-heading"><div><h2>Sales pipeline</h2><p>Sample leads grouped by status</p></div><button className="text-button" onClick={() => setView("leads")}>View leads →</button></div><div className="pipeline-list">{leadStages.map(stage => <div className="pipeline-row" key={stage}><span>{stageText(stage)}</span><div className="pipeline-track"><div className={`pipeline-fill status-${stage.toLowerCase()}`} style={{ width: `${(leads.filter(lead => lead.status === stage).length / Math.max(1, leads.length)) * 100}%` }}/></div><strong>{leads.filter(lead => lead.status === stage).length}</strong></div>)}</div></section>
            <section className="surface-card"><div className="card-heading"><div><h2>Quick actions</h2><p>Try common workflows in preview mode</p></div></div><div className="quick-actions"><button onClick={() => setCustomerOpen(true)}><span className="quick-icon violet">＋</span><span><strong>Add a customer</strong><small>Save a sample contact</small></span><b>→</b></button><button onClick={() => setLeadOpen(true)}><span className="quick-icon mint">↗</span><span><strong>Create a sales lead</strong><small>Track an opportunity</small></span><b>→</b></button><button onClick={() => { resetDocument(); setQuotationOpen(true); }}><span className="quick-icon amber">▤</span><span><strong>Create a quotation</strong><small>Try a sales document</small></span><b>→</b></button></div></section>
          </div>
          <section className="surface-card recent-leads"><div className="card-heading"><div><h2>Recent sales leads</h2><p>Your latest demo opportunities</p></div><button className="text-button" onClick={() => setView("leads")}>All leads →</button></div><LeadTable leads={leads.slice(0,5)} currency="INR" onStatusChange={(id,status) => setLeads(current => current.map(lead => lead.id === id ? { ...lead, status } : lead))} compact/></section>
        </>}

        {view === "customers" && <>
          <div className="page-heading"><div><p className="eyebrow">RELATIONSHIPS</p><h1>Customers</h1><p>Keep customer details organized and easy to find.</p></div><button className="primary-button" onClick={() => setCustomerOpen(true)}>＋ Add customer</button></div>
          <section className="surface-card data-card"><div className="data-toolbar"><div><h2>All customers <span className="count-pill">{customers.length}</span></h2><p>Search by name, email or phone.</p></div><div className="search-field"><span>⌕</span><input aria-label="Search customers" placeholder="Search customers…" value={search} onChange={event => setSearch(event.target.value)}/></div></div>
            {filteredCustomers.length ? <div className="table-scroll"><table><thead><tr><th>Customer</th><th>Contact</th><th>Added</th><th>Notes</th></tr></thead><tbody>{filteredCustomers.map(customer => <tr key={customer.id}><td><div className="person-cell"><div className="person-avatar">{initials(customer.name)}</div><strong>{customer.name}</strong></div></td><td><div className="contact-cell">{customer.email || "—"}<small>{customer.phone || ""}</small></div></td><td>{dateText(customer.createdAt)}</td><td className="notes-cell">{customer.notes || "—"}</td></tr>)}</tbody></table></div> : <Empty title="No customers found" description="Try another search or add a sample customer."/>}
          </section>
        </>}

        {view === "leads" && <>
          <div className="page-heading"><div><p className="eyebrow">SALES PIPELINE</p><h1>Sales leads</h1><p>Track opportunities from first contact to conversion.</p></div><button className="primary-button" onClick={() => setLeadOpen(true)}>＋ Create lead</button></div>
          <section className="surface-card data-card"><div className="data-toolbar"><div><h2>All leads <span className="count-pill">{leads.length}</span></h2><p>Update a lead stage to see the pipeline change.</p></div><select className="filter-select" value={leadFilter} onChange={event => setLeadFilter(event.target.value)}><option value="ALL">All statuses</option>{leadStages.map(stage => <option value={stage} key={stage}>{stageText(stage)}</option>)}</select></div><LeadTable leads={leads.filter(lead => leadFilter === "ALL" || lead.status === leadFilter)} currency="INR" onStatusChange={(id,status) => setLeads(current => current.map(lead => lead.id === id ? { ...lead, status } : lead))}/></section>
        </>}

        {view === "quotations" && <>
          <div className="page-heading"><div><p className="eyebrow">SALES DOCUMENTS</p><h1>Quotations</h1><p>Prepare proposals and issue them when approved.</p></div><button className="primary-button" onClick={() => { resetDocument(); setQuotationOpen(true); }}>＋ Create quotation</button></div>
          <section className="surface-card data-card"><div className="data-toolbar"><div><h2>All quotations <span className="count-pill">{quotations.length}</span></h2><p>Draft and issued sample quotations.</p></div></div>{quotations.length ? <div className="table-scroll"><table><thead><tr><th>Quotation</th><th>Customer</th><th>Created</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>{quotations.map(item => <tr key={item.id}><td><strong className="lead-title">{item.number}</strong></td><td>{item.customerName}</td><td>{dateText(item.createdAt)}</td><td>{money(item.total)}</td><td><span className={`status-chip status-${item.status.toLowerCase()}`}>{stageText(item.status)}</span></td><td>{item.status === "DRAFT" ? <button className="text-button" onClick={() => issueQuotation(item)}>Issue quotation</button> : "—"}</td></tr>)}</tbody></table></div> : <Empty title="No quotations yet" description="Create a draft quotation for a sample customer."/>}</section>
        </>}

        {view === "invoices" && <>
          <div className="page-heading"><div><p className="eyebrow">BILLING</p><h1>Invoices</h1><p>Create drafts, issue invoices and track collected amounts.</p></div><button className="primary-button" onClick={() => { resetDocument(); setInvoiceOpen(true); }}>＋ Create invoice</button></div>
          <section className="surface-card data-card"><div className="data-toolbar"><div><h2>All invoices <span className="count-pill">{invoices.length}</span></h2><p>Invoice totals and payment status for this workspace.</p></div></div><div className="table-scroll"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Due date</th><th>Total</th><th>Paid</th><th>Status</th><th>Action</th></tr></thead><tbody>{invoices.map(item => <tr key={item.id}><td><strong className="lead-title">{item.number}</strong></td><td>{item.customerName}</td><td>{dateText(item.dueDate)}</td><td>{money(item.total)}</td><td>{money(item.amountPaid)}</td><td><span className={`status-chip status-${item.status.toLowerCase()}`}>{stageText(item.status)}</span></td><td>{item.status === "DRAFT" ? <button className="text-button" onClick={() => issueInvoice(item)}>Issue invoice</button> : item.status === "ISSUED" ? <button className="text-button" onClick={() => setView("payments")}>Payments →</button> : "—"}</td></tr>)}</tbody></table></div></section>
        </>}

        {view === "payments" && <>
          <div className="page-heading"><div><p className="eyebrow">CASH FLOW</p><h1>Payments</h1><p>Record money received and keep outstanding balances visible.</p></div></div>
          <div className="metric-grid"><Metric title="Outstanding balance" value={money(outstandingTotal)} helper="Across issued invoices" icon="₹"/><Metric title="Open invoices" value={outstanding.length.toLocaleString()} helper="Invoices with a balance" icon="▧"/><Metric title="Payments recorded" value={payments.length.toLocaleString()} helper="Demo receipts" icon="✓"/><Metric title="Collected" value={money(collected)} helper="Payments in this session" icon="↗"/></div>
          <section className="surface-card data-card"><div className="data-toolbar"><div><h2>Outstanding invoices <span className="count-pill">{outstanding.length}</span></h2><p>Record a demo payment against an issued invoice.</p></div></div><div className="table-scroll"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Due date</th><th>Invoice total</th><th>Balance due</th><th>Action</th></tr></thead><tbody>{outstanding.map(item => <tr key={item.id}><td><strong className="lead-title">{item.number}</strong></td><td>{item.customerName}</td><td>{dateText(item.dueDate)}</td><td>{money(item.total)}</td><td><strong>{money(Number(item.total) - Number(item.amountPaid))}</strong></td><td><button className="text-button" onClick={() => { setPaymentTarget(item); setPaymentAmount((Number(item.total) - Number(item.amountPaid)).toFixed(2)); }}>Record payment</button></td></tr>)}</tbody></table></div></section>
          <section className="surface-card data-card recent-leads"><div className="data-toolbar"><div><h2>Payment ledger <span className="count-pill">{payments.length}</span></h2><p>Recorded demo receipts.</p></div></div><div className="table-scroll"><table><thead><tr><th>Received</th><th>Invoice</th><th>Method</th><th>Reference</th><th>Amount</th><th>Status</th></tr></thead><tbody>{payments.map(item => <tr key={item.id}><td>{dateText(item.receivedAt ?? item.createdAt)}</td><td><strong className="lead-title">{item.invoice.number}</strong></td><td>{item.method ?? "—"}</td><td>{item.reference ?? "—"}</td><td>{money(item.amount)}</td><td><span className="status-chip status-won">{stageText(item.status)}</span></td></tr>)}</tbody></table></div></section>
        </>}

        {view === "reports" && <>
          <div className="page-heading"><div><p className="eyebrow">BUSINESS INSIGHTS</p><h1>Reports</h1><p>A quick read on customers, sales activity, invoicing and collections.</p></div></div>
          <div className="metric-grid"><Metric title="Customers" value={report.customers.toLocaleString()} helper="In this workspace" icon="◎"/><Metric title="Sales leads" value={report.leads.toLocaleString()} helper="All pipeline stages" icon="↗"/><Metric title="Quotations" value={report.quotations.toLocaleString()} helper="Draft and issued" icon="▤"/><Metric title="Issued invoices" value={report.issuedInvoices.toLocaleString()} helper="Excludes drafts and voids" icon="▧"/><Metric title="Invoiced value" value={money(report.invoicedAmount)} helper="Issued invoices" icon="₹"/><Metric title="Payments received" value={money(report.paymentsReceived)} helper="Completed demo receipts" icon="✓"/><Metric title="Outstanding" value={money(report.outstandingAmount)} helper="Unpaid invoice balance" icon="◷"/><Metric title="Overdue invoices" value={report.overdueInvoiceCount.toLocaleString()} helper="Past due with balance" icon="!"/></div>
          <section className="surface-card reports-pipeline"><div className="card-heading"><div><h2>Lead distribution</h2><p>Current count by pipeline stage</p></div><button className="text-button" onClick={() => setView("leads")}>Open leads →</button></div><div className="pipeline-list">{leadStages.map(stage => <div className="pipeline-row" key={stage}><span>{stageText(stage)}</span><div className="pipeline-track"><div className={`pipeline-fill status-${stage.toLowerCase()}`} style={{ width: `${(Number(report.leadStatusCounts[stage] ?? 0) / Math.max(1, report.leads)) * 100}%` }}/></div><strong>{report.leadStatusCounts[stage] ?? 0}</strong></div>)}</div></section>
        </>}
      </div>
    </main>

    {customerOpen && <Modal title="Add demo customer" onClose={() => setCustomerOpen(false)}><form className="modal-form" onSubmit={addCustomer}><label>Customer name<input required autoFocus value={customerForm.name} onChange={event=>setCustomerForm({...customerForm,name:event.target.value})}/></label><div className="form-two-columns"><label>Email<input type="email" value={customerForm.email} onChange={event=>setCustomerForm({...customerForm,email:event.target.value})}/></label><label>Phone<input value={customerForm.phone} onChange={event=>setCustomerForm({...customerForm,phone:event.target.value})}/></label></div><label>Notes<textarea rows={3} value={customerForm.notes} onChange={event=>setCustomerForm({...customerForm,notes:event.target.value})}/></label><div className="modal-actions"><button type="button" className="outline-button" onClick={()=>setCustomerOpen(false)}>Cancel</button><button className="primary-button">Add customer</button></div></form></Modal>}
    {leadOpen && <Modal title="Create demo lead" onClose={() => setLeadOpen(false)}><form className="modal-form" onSubmit={addLead}><label>Opportunity title<input required autoFocus value={leadForm.title} onChange={event=>setLeadForm({...leadForm,title:event.target.value})}/></label><label>Customer<select value={leadForm.customerId} onChange={event=>setLeadForm({...leadForm,customerId:event.target.value})}><option value="">No customer selected</option>{customers.map(customer=><option value={customer.id} key={customer.id}>{customer.name}</option>)}</select></label><div className="form-two-columns"><label>Source<input value={leadForm.source} onChange={event=>setLeadForm({...leadForm,source:event.target.value})}/></label><label>Expected value<input type="number" min="0" step="0.01" value={leadForm.expectedValue} onChange={event=>setLeadForm({...leadForm,expectedValue:event.target.value})}/></label></div><div className="modal-actions"><button type="button" className="outline-button" onClick={()=>setLeadOpen(false)}>Cancel</button><button className="primary-button">Create lead</button></div></form></Modal>}
    {(quotationOpen || invoiceOpen) && <Modal title={quotationOpen ? "Create demo quotation" : "Create demo invoice"} onClose={() => { setQuotationOpen(false); setInvoiceOpen(false); }}><form className="modal-form" onSubmit={event => addDocument(quotationOpen ? "quotation" : "invoice", event)}><label>Customer<select required value={documentForm.customerId} onChange={event=>setDocumentForm({...documentForm,customerId:event.target.value})}><option value="">Select customer</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label><label>Description<input required value={documentForm.description} onChange={event=>setDocumentForm({...documentForm,description:event.target.value})}/></label><div className="form-two-columns"><label>Quantity<input required type="number" min="0.001" step="0.001" value={documentForm.quantity} onChange={event=>setDocumentForm({...documentForm,quantity:event.target.value})}/></label><label>Unit price (INR)<input required type="number" min="0" step="0.01" value={documentForm.unitPrice} onChange={event=>setDocumentForm({...documentForm,unitPrice:event.target.value})}/></label></div><div className="form-two-columns"><label>Tax rate (%)<input type="number" min="0" max="100" step="0.01" value={documentForm.taxRate} onChange={event=>setDocumentForm({...documentForm,taxRate:event.target.value})}/></label>{invoiceOpen && <label>Due date<input type="date" value={documentForm.dueDate} onChange={event=>setDocumentForm({...documentForm,dueDate:event.target.value})}/></label>}</div><div className="modal-actions"><button type="button" className="outline-button" onClick={()=>{setQuotationOpen(false);setInvoiceOpen(false);}}>Cancel</button><button className="primary-button">Create draft</button></div></form></Modal>}
    {paymentTarget && <Modal title={`Record demo payment · ${paymentTarget.number}`} onClose={() => setPaymentTarget(null)}><form className="modal-form" onSubmit={recordPayment}><p className="modal-hint">Outstanding balance: <strong>{money(Number(paymentTarget.total) - Number(paymentTarget.amountPaid))}</strong></p><label>Payment amount (INR)<input required type="number" min="0.01" max={Number(paymentTarget.total) - Number(paymentTarget.amountPaid)} step="0.01" value={paymentAmount} onChange={event=>setPaymentAmount(event.target.value)}/></label><div className="modal-actions"><button type="button" className="outline-button" onClick={()=>setPaymentTarget(null)}>Cancel</button><button className="primary-button">Record demo payment</button></div></form></Modal>}
    {toast && <div className="toast-message"><span>✓</span>{toast}</div>}
  </div>;
}
