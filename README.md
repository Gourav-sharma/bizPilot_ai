# BizPilot AI

Business operations assistant for small businesses. BizPilot AI will provide a web dashboard and a ChatGPT app/MCP interface backed by the same secure business API.

## Product scope

- Customer and lead management
- Quotations, invoices and payment tracking
- Business summaries and operational reports
- Web dashboard and ChatGPT integration
- Multi-tenant workspaces with strict tenant isolation

## Repository structure

```
apps/
  api/          NestJS REST API
  mcp-server/   MCP server for ChatGPT integration
  web/          React dashboard
packages/
  database/     Prisma schema and migrations
  shared/       Shared types and validation schemas
infra/          Local development infrastructure
docs/           Architecture, API and delivery plan
```

## Prerequisites

- Node.js 24 LTS
- pnpm 10+
- Docker Desktop / Docker Engine

## Quick start

1. Install dependencies: `pnpm install`
2. Start local services: `docker compose up -d`
3. Copy `.env.example` to `.env` and set local values.
4. Generate Prisma client: `pnpm db:generate`
5. Apply migrations when available: `pnpm db:migrate`

The applications are scaffolded incrementally; see [docs/ROADMAP.md](docs/ROADMAP.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Security principles

- Every business record is scoped to an authenticated business membership.
- The server derives tenant identity from the authenticated session/token, never from an untrusted model-supplied business ID.
- MCP tools call application services rather than querying Prisma directly.
- Secrets belong in deployment secret stores or local environment files, never in source control.
- Issued documents preserve line-item and customer snapshots for auditability.

## Status

Initial repository foundation. Not yet production-ready and not yet connected to live payment, email, OAuth, or OpenAI services.
