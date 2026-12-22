# API contract (initial CRM milestone)

Base URL: `http://localhost:4000/v1`

## Authentication

Protected routes require an OAuth/OIDC bearer access token from the configured issuer. The API audience must match the canonical MCP resource URL used by ChatGPT. The API validates the JWT signature against the configured JWKS, issuer, audience and expiry. It requires a verified email and stable subject claim, and records the issuer/subject mapping to an internal user.

Every protected operation also checks the token's `scope` or `scp` claim. The active business is resolved from the authenticated user's membership. When the user belongs to more than one business, pass the selected business ID in `X-Business-Id`; the server validates membership before using it.

## Endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Service health |
| GET | `/businesses` | `business:read` | List the user's businesses |
| POST | `/businesses` | `business:write` | Create a business and become its owner |
| GET | `/customers` | `customers:read` | Search and paginate customers |
| POST | `/customers` | `customers:write` | Create a customer |
| GET | `/customers/:id` | `customers:read` | Read a customer |
| PATCH | `/customers/:id` | `customers:write` | Update a customer |
| DELETE | `/customers/:id` | `customers:write` | Delete an unreferenced customer |
| GET | `/leads` | `leads:read` | List and filter leads |
| POST | `/leads` | `leads:write` | Create a lead |
| GET | `/leads/:id` | `leads:read` | Read a lead |
| PATCH | `/leads/:id` | `leads:write` | Update lead details or status |
| DELETE | `/leads/:id` | `leads:write` | Delete a lead |

Customer list query parameters: `q`, `page`, `limit`. Lead list parameters: `status`, `page`, `limit`. Page size is capped at 100.

## Error behavior

- `400`: request validation failed.
- `401`: bearer token is missing or invalid.
- `403`: business membership or required scope is missing.
- `404`: the requested record is not visible in the active business.
- `409`: deleting a customer referenced by financial records.
- `503`: OIDC validation configuration is incomplete.

## API explorer

In non-production environments, Swagger UI is available at `/docs`. It is disabled in production because the generated documentation routes are not protected by controller guards.
