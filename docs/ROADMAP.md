# Delivery roadmap

## Phase 0 — Foundation

- [x] Create monorepo and workspace configuration
- [x] Add initial API, dashboard and MCP scaffolds
- [x] Add PostgreSQL/Redis local infrastructure
- [x] Define initial multi-tenant data model
- [x] Document architecture and security principles

## Phase 1 — Identity and core CRM

- [ ] Configure and test OAuth/OIDC provider
- [ ] Implement user identity, business creation and memberships
- [ ] Implement authorization guards and tenant context
- [ ] Implement customer CRUD, search and pagination
- [ ] Implement lead CRUD, status transitions and filters
- [ ] Add audit logging and cross-tenant integration tests
- [ ] Add OpenAPI documentation

## Phase 2 — Quotations, invoices and payments

- [x] Implement quotation and invoice services
- [x] Add safe per-business document numbering
- [x] Snapshot customer and item data on document creation
- [x] Implement payment ledger, idempotency and balance protection
- [x] Add business summary reports
- [ ] Add invoice PDF generation and payment refunds/reversals

## Phase 3 — Dashboard

- [ ] Authentication and business onboarding
- [ ] Customer and lead screens
- [ ] Quotation and invoice workflows
- [ ] Payments, outstanding balances and reports
- [ ] Responsive design and accessibility testing

## Phase 4 — ChatGPT integration

- [ ] Implement MCP server and protected tool execution
- [ ] Add OAuth resource-server metadata and authorization flow
- [ ] Add read tools before write tools
- [ ] Require confirmation for consequential actions
- [ ] Test tool behavior end to end
- [ ] Package ChatGPT App UI where appropriate

## Phase 5 — Production readiness

- [ ] Security review and dependency updates
- [ ] Backups, restore drills, monitoring and alerting
- [ ] Rate limiting, abuse prevention and privacy controls
- [ ] Terms, privacy policy and support process
- [ ] Deploy staging, run acceptance tests, then production
- [ ] Submit to platform review; approval is not guaranteed

## Release gates

A phase is not complete based only on scaffolding. Each phase requires automated tests, manual acceptance checks and deployment evidence. External provider credentials and account approvals must be configured by the account owner; never commit credentials.
