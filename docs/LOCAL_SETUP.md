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
- `AUTH_AUDIENCE`: API resource audience expected in the access token.
- `AUTH_JWKS_URL`: provider's public JSON Web Key Set endpoint.

The access token must contain `sub`, a verified `email` claim and the required scopes. Configure these scope names in the provider: `business:read`, `business:write`, `customers:read`, `customers:write`, `leads:read`, and `leads:write`.

No identity provider has been connected yet. The protected API returns HTTP 503 until its issuer, audience and JWKS URL are configured. Do not put client secrets or private keys in GitHub source files; use a secret manager for deployed environments.

## Current implementation boundary

Business onboarding and customer/lead CRUD are implemented at the API layer. The browser dashboard and MCP server are still starter scaffolds; the app is not yet ready for real customer data or public deployment.
