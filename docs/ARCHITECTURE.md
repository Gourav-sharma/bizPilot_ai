# Architecture

## Overview

BizPilot AI starts as a modular monolith. The REST API and MCP server share application services and database models so business rules cannot drift between clients.

```
React dashboard ─────┐
                     ├── Application services ── Prisma ── PostgreSQL
ChatGPT App / MCP ───┘              │
                                    └── Redis / background jobs (later)
```

## Boundaries

- **API**: authentication integration, HTTP validation, controllers, guards and application services.
- **MCP server**: MCP transport, OAuth resource-server integration, tool schemas and result formatting. It must invoke the same application services as REST.
- **Web**: dashboard presentation and browser session handling.
- **Shared**: validation schemas, enums and client-safe types.
- **Database**: Prisma schema, migrations and database client.

MCP tools must not query Prisma directly. They call authorization-aware application services.

## Tenancy and authorization

1. Resolve the authenticated subject from a verified session or token.
2. Resolve the active business using a server-side membership lookup.
3. Check role and OAuth scope for every operation.
4. Scope reads and writes by the resolved business ID.
5. Verify referenced records belong to that same business.

Never trust a business ID supplied by the model as evidence of tenant access. Use database transactions for multi-record writes and document numbering.

## Authentication

Select and test an OAuth 2.1 / OpenID Connect provider against the ChatGPT MCP authorization requirements before production integration. The web client should use secure HttpOnly cookies, suitable SameSite settings and CSRF protection. MCP access tokens should be short-lived and scoped, with metadata discovery and revocation.

Do not enable production routes until issuer/audience validation, state/nonce, PKCE, redirect URI validation, token rotation and revocation are implemented and tested.

## Financial records

Use PostgreSQL Decimal columns for money and quantities. Issued quotations and invoices preserve customer and line-item snapshots. Payments should be append-only ledger events; corrections are represented by refund/reversal events. Payment webhooks require signature verification and idempotency.

## Operations

- PostgreSQL for durable business data.
- Redis and a job queue for asynchronous notifications and report generation.
- Structured, redacted logs and audit events.
- Runtime secrets from a managed secret store.
- Automated tests for cross-tenant access and financial transactions.
