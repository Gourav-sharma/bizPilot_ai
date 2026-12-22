const modules = [
  ["Customers", "Keep customer details and conversations organized."],
  ["Leads", "Track prospects from first contact to conversion."],
  ["Quotations", "Prepare and follow up on business quotations."],
  ["Invoices", "Create invoices and monitor outstanding balances."],
  ["Payments", "Record payments and understand cash flow."],
  ["Reports", "Get a clear view of day-to-day business activity."],
];

export default function App() {
  return (
    <main className="shell">
      <nav className="topbar">
        <div className="brand-mark">B</div>
        <span className="brand-name">BizPilot <span>AI</span></span>
        <span className="preview-label">PRODUCT PREVIEW</span>
      </nav>
      <section className="hero">
        <p className="eyebrow">YOUR BUSINESS, IN CONTROL</p>
        <h1>Run your business.<br /><span>Not your paperwork.</span></h1>
        <p className="intro">A simpler way for small businesses to manage customers, leads, quotations, invoices and payments — with AI assistance when you need it.</p>
        <div className="hero-actions"><button type="button" disabled>Dashboard coming soon</button><span>Early product foundation</span></div>
      </section>
      <section className="modules">
        <div className="section-heading"><p className="eyebrow">ONE CONNECTED WORKSPACE</p><h2>Everyday operations, organized.</h2></div>
        <div className="card-grid">
          {modules.map(([name, description], index) => (
            <article className="module-card" key={name}>
              <div className="module-number">0{index + 1}</div>
              <h3>{name}</h3><p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer>© {new Date().getFullYear()} BizPilot AI · Built for small businesses</footer>
    </main>
  );
}
