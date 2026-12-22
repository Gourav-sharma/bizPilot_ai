# Local development

## Prerequisites

- Node.js 24 or newer
- Corepack with pnpm 10.12.1
- Docker Desktop or Docker Engine

## Start local services

```bash
corepack enable
pnpm install
docker compose up -d
cp .env.example .env
pnpm db:generate
pnpm db:migrate
pnpm dev
```

The API listens on `http://localhost:4000/v1` and the dashboard preview on `http://localhost:5173`. The health endpoint is `GET /v1/health`; Swagger UI is `http://localhost:4000/docs` outside production.

## OIDC configuration

Set these values in `.env` before calling protected API routes:

- `AUTH_ISSUER_URL`: exact issuer URL emitted by the identity provider.
- `AUTH_AUDIENCE`: must exactly match `MCP_SERVER_URL`, the canonical MCP resource URL expected in the access token. For local development that is `http://localhost:4100/mcp`; in production it will be your public HTTPS MCP endpoint.
- `AUTH_JWKS_URL`: provider's public JSON Web Key Set endpoint.

The access token must contain `sub`, a verified `email` claim, `exp`, the MCP resource in `aud`, and the required scopes. The provider must echo the OAuth `resource` parameter into the token audience and support authorization-code + PKCE with S256. Configure these scope names in the provider: `bizpilot:connect`, `business:read`, `business:write`, `customers:read`, `customers:write`, `leads:read`, `leads:write`, `quotations:read`, `quotations:write`, `invoices:read`, `invoices:write`, `payments:read`, `payments:write`, and `reports:read`.

No identity provider has been connected yet. The protected API/MCP routes return HTTP 503 until the issuer, matching resource audience and JWKS URL are configured. The MCP server publishes protected-resource metadata and uses the provider as its authorization server; it does not issue tokens itself. Do not put client secrets or private keys in GitHub source files; use a secret manager for deployed environments.

## Current implementation boundary

Business onboarding, customer/lead CRUD, quotations, invoices, payment recording, outstanding balances and summary reports are implemented at the API layer. The browser dashboard is connected for customer/lead flows; financial screens and MCP finance tools are being integrated. The app is not yet ready for real customer data or public deployment.
