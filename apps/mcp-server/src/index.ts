import { config as loadEnv } from "dotenv";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import {
  createMcpExpressApp,
  getOAuthProtectedResourceMetadataUrl,
  requireBearerAuth,
  type OAuthTokenVerifier,
} from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import {
  createMcpHandler,
  McpServer,
  OAuthError,
  OAuthErrorCode,
  requireScopes,
  type AuthInfo,
} from "@modelcontextprotocol/server";
import * as z from "zod/v4";

loadEnv({ path: resolve(process.cwd(), "../../.env") });

type TokenClaims = JWTPayload & {
  email?: unknown;
  email_verified?: unknown;
  scope?: unknown;
  scp?: unknown;
  scopes?: unknown;
  client_id?: unknown;
  azp?: unknown;
};

const API_BASE_URL = (process.env.API_BASE_URL ?? "http://localhost:4000/v1").replace(/\/+$/, "");
const MCP_SERVER_URL = new URL(process.env.MCP_SERVER_URL ?? "http://localhost:4100/mcp");
const PORT = Number(process.env.MCP_PORT ?? 4100);
const SUPPORTED_SCOPES = [
  "bizpilot:connect",
  "business:read",
  "business:write",
  "customers:read",
  "customers:write",
  "leads:read",
  "leads:write",
  "quotations:read",
  "quotations:write",
  "invoices:read",
  "invoices:write",
  "payments:read",
  "payments:write",
  "reports:read",
];

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let cachedJwksUrl: string | undefined;

function invalidToken(message = "Access token validation failed."): OAuthError {
  return new OAuthError(OAuthErrorCode.InvalidToken, message);
}

function extractScopes(claims: TokenClaims): string[] {
  const value = claims.scope ?? claims.scp ?? claims.scopes;
  if (typeof value === "string") return value.trim().split(/\s+/).filter(Boolean);
  if (Array.isArray(value)) return value.filter((scope): scope is string => typeof scope === "string");
  return [];
}

async function verifyAccessToken(token: string): Promise<AuthInfo> {
  const issuer = process.env.AUTH_ISSUER_URL;
  const jwksUrl = process.env.AUTH_JWKS_URL;
  const audience = process.env.AUTH_AUDIENCE?.trim() || MCP_SERVER_URL.href;

  if (!issuer || !jwksUrl) {
    throw invalidToken("The BizPilot identity provider is not configured.");
  }

  let claims: TokenClaims;
  try {
    if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
      cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
      cachedJwksUrl = jwksUrl;
    }
    const verified = await jwtVerify(token, cachedJwks, {
      issuer,
      audience,
    });
    claims = verified.payload as TokenClaims;
  } catch {
    throw invalidToken();
  }

  if (
    typeof claims.sub !== "string" ||
    typeof claims.email !== "string" ||
    claims.email_verified !== true ||
    typeof claims.exp !== "number"
  ) {
    throw invalidToken("The access token is missing a verified identity or expiry.");
  }

  const audienceValues = Array.isArray(claims.aud)
    ? claims.aud
    : typeof claims.aud === "string"
      ? [claims.aud]
      : [];
  const resourceAudience = audienceValues.find((value) => {
    if (typeof value !== "string") return false;
    try {
      return new URL(value).href === MCP_SERVER_URL.href;
    } catch {
      return false;
    }
  });

  if (!resourceAudience) {
    throw invalidToken("The access token was not issued for the BizPilot MCP resource.");
  }

  const clientId =
    typeof claims.client_id === "string"
      ? claims.client_id
      : typeof claims.azp === "string"
        ? claims.azp
        : claims.sub;

  return {
    token,
    clientId,
    scopes: extractScopes(claims),
    expiresAt: claims.exp,
    resource: new URL(resourceAudience),
  };
}

function jsonResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

function buildServer({ authInfo }: { authInfo?: AuthInfo }): McpServer {
  const server = new McpServer({ name: "bizpilot-ai", version: "0.1.0" });

  async function apiRequest<T>(
    path: string,
    options: RequestInit = {},
    businessId?: string,
  ): Promise<T> {
    const token = authInfo?.token;
    if (!token) throw new Error("No authenticated user token is available.");

    const base = `${API_BASE_URL}/`;
    const url = new URL(path.replace(/^\/+/, ""), base);
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (businessId) headers.set("X-Business-Id", businessId);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");

    const response = await fetch(url, { ...options, headers });
    const responseText = await response.text();

    if (!response.ok) {
      let detail = responseText;
      try {
        const parsed = JSON.parse(responseText) as { message?: unknown };
        if (typeof parsed.message === "string") detail = parsed.message;
      } catch {
        // Keep the bounded response text for non-JSON API failures.
      }
      throw new Error(`BizPilot API returned ${response.status}: ${detail.slice(0, 500)}`);
    }

    if (!responseText) return undefined as T;
    return JSON.parse(responseText) as T;
  }

  server.registerTool(
    "list_businesses",
    {
      description: "List the businesses that the authenticated user belongs to.",
      inputSchema: z.object({}),
      scopeChallenge: requireScopes("business:read"),
    },
    async () => jsonResult(await apiRequest("/businesses")),
  );

  server.registerTool(
    "create_business",
    {
      description: "Create a business workspace and make the authenticated user its owner.",
      inputSchema: z.object({
        name: z.string().trim().min(2).max(160),
        currency: z.string().trim().length(3).optional(),
        timezone: z.string().trim().min(1).max(80).optional(),
      }),
      scopeChallenge: requireScopes("business:write"),
    },
    async ({ name, currency, timezone }) =>
      jsonResult(
        await apiRequest("/businesses", {
          method: "POST",
          body: JSON.stringify({ name, currency, timezone }),
        }),
      ),
  );

  server.registerTool(
    "search_customers",
    {
      description: "Search or list customer records in one of the user's business workspaces.",
      inputSchema: z.object({
        q: z.string().trim().max(160).optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(100).optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("customers:read"),
    },
    async ({ q, page, limit, businessId }) => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      const query = params.size ? `?${params.toString()}` : "";
      return jsonResult(await apiRequest(`/customers${query}`, {}, businessId));
    },
  );

  server.registerTool(
    "create_customer",
    {
      description: "Create a customer record in a business workspace.",
      inputSchema: z.object({
        name: z.string().trim().min(1).max(160),
        email: z.email().optional(),
        phone: z.string().trim().max(32).optional(),
        notes: z.string().trim().max(4000).optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("customers:write"),
    },
    async ({ businessId, ...customer }) =>
      jsonResult(
        await apiRequest(
          "/customers",
          { method: "POST", body: JSON.stringify(customer) },
          businessId,
        ),
      ),
  );

  server.registerTool(
    "list_leads",
    {
      description: "List leads and optionally filter by their sales-pipeline status.",
      inputSchema: z.object({
        status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"]).optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(100).optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("leads:read"),
    },
    async ({ status, page, limit, businessId }) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      const query = params.size ? `?${params.toString()}` : "";
      return jsonResult(await apiRequest(`/leads${query}`, {}, businessId));
    },
  );

  server.registerTool(
    "create_lead",
    {
      description: "Create a lead, optionally linked to a customer in the same business.",
      inputSchema: z.object({
        title: z.string().trim().min(1).max(160),
        customerId: z.string().uuid().optional(),
        source: z.string().trim().max(80).optional(),
        expectedValue: z.number().nonnegative().optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("leads:write"),
    },
    async ({ businessId, ...lead }) =>
      jsonResult(
        await apiRequest(
          "/leads",
          { method: "POST", body: JSON.stringify(lead) },
          businessId,
        ),
      ),
  );

  server.registerTool(
    "update_lead",
    {
      description: "Update a lead's details, customer link, expected value or pipeline status.",
      inputSchema: z.object({
        id: z.string().uuid(),
        businessId: z.string().uuid().optional(),
        title: z.string().trim().min(1).max(160).optional(),
        customerId: z.string().uuid().nullable().optional(),
        source: z.string().trim().max(80).nullable().optional(),
        status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"]).optional(),
        expectedValue: z.number().nonnegative().nullable().optional(),
      }),
      scopeChallenge: requireScopes("leads:write"),
    },
    async ({ id, businessId, ...update }) =>
      jsonResult(
        await apiRequest(
          `/leads/${encodeURIComponent(id)}`,
          { method: "PATCH", body: JSON.stringify(update) },
          businessId,
        ),
      ),
  );

  server.registerTool(
    "create_quotation",
    {
      description: "Create a draft quotation for a customer in the selected business workspace.",
      inputSchema: z.object({
        customerId: z.string().uuid(),
        items: z.array(z.object({
          description: z.string().trim().min(1).max(240),
          quantity: z.number().positive().refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7),
          unitPrice: z.number().nonnegative().refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7),
          taxRate: z.number().min(0).max(100).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7).optional(),
        })).min(1).max(100),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("quotations:write"),
    },
    async ({ businessId, ...quotation }) =>
      jsonResult(await apiRequest("/quotations", {
        method: "POST",
        body: JSON.stringify(quotation),
      }, businessId)),
  );

  server.registerTool(
    "list_quotations",
    {
      description: "List quotations in a business workspace, optionally filtered by status.",
      inputSchema: z.object({
        status: z.enum(["DRAFT", "ISSUED", "VOID"]).optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(100).optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("quotations:read"),
    },
    async ({ status, page, limit, businessId }) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      const query = params.size ? `?${params.toString()}` : "";
      return jsonResult(await apiRequest(`/quotations${query}`, {}, businessId));
    },
  );

  server.registerTool(
    "issue_quotation",
    {
      description: "Issue a draft quotation. Only call this after the user explicitly asks to issue it and confirms.",
      inputSchema: z.object({
        id: z.string().uuid(),
        businessId: z.string().uuid().optional(),
        confirm: z.literal(true).describe("Must be true only after the user explicitly confirms issuing this quotation."),
      }),
      scopeChallenge: requireScopes("quotations:write"),
    },
    async ({ id, businessId }) =>
      jsonResult(await apiRequest(`/quotations/${encodeURIComponent(id)}/issue`, {
        method: "POST",
      }, businessId)),
  );

  server.registerTool(
    "create_invoice",
    {
      description: "Create a draft invoice for a customer. The invoice is not issued until separately confirmed.",
      inputSchema: z.object({
        customerId: z.string().uuid(),
        dueDate: z.iso.date().optional(),
        items: z.array(z.object({
          description: z.string().trim().min(1).max(240),
          quantity: z.number().positive(),
          unitPrice: z.number().nonnegative(),
          taxRate: z.number().min(0).max(100).optional(),
        })).min(1).max(100),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("invoices:write"),
    },
    async ({ businessId, ...invoice }) =>
      jsonResult(await apiRequest("/invoices", {
        method: "POST",
        body: JSON.stringify(invoice),
      }, businessId)),
  );

  server.registerTool(
    "list_invoices",
    {
      description: "List invoices in a business workspace, optionally filtered by status.",
      inputSchema: z.object({
        status: z.enum(["DRAFT", "ISSUED", "VOID"]).optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(100).optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("invoices:read"),
    },
    async ({ status, page, limit, businessId }) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      const query = params.size ? `?${params.toString()}` : "";
      return jsonResult(await apiRequest(`/invoices${query}`, {}, businessId));
    },
  );

  server.registerTool(
    "issue_invoice",
    {
      description: "Issue a draft invoice. Only call this after the user explicitly asks to issue it and confirms.",
      inputSchema: z.object({
        id: z.string().uuid(),
        businessId: z.string().uuid().optional(),
        confirm: z.literal(true).describe("Must be true only after the user explicitly confirms issuing this invoice."),
      }),
      scopeChallenge: requireScopes("invoices:write"),
    },
    async ({ id, businessId }) =>
      jsonResult(await apiRequest(`/invoices/${encodeURIComponent(id)}/issue`, {
        method: "POST",
      }, businessId)),
  );

  server.registerTool(
    "record_payment",
    {
      description: "Record a payment against an issued invoice. Only call after the user explicitly confirms the amount and invoice.",
      inputSchema: z.object({
        invoiceId: z.string().uuid(),
        amount: z.number().positive().refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7),
        method: z.string().trim().max(40).optional(),
        reference: z.string().trim().max(120).optional(),
        idempotencyKey: z.string().trim().min(8).max(120).optional(),
        businessId: z.string().uuid().optional(),
        confirm: z.literal(true).describe("Must be true only after the user explicitly confirms recording this payment."),
      }),
      scopeChallenge: requireScopes("payments:write"),
    },
    async ({ businessId, confirm: _confirm, idempotencyKey, ...payment }) =>
      jsonResult(await apiRequest("/payments", {
        method: "POST",
        body: JSON.stringify({ ...payment, idempotencyKey: idempotencyKey ?? randomUUID() }),
      }, businessId)),
  );

  server.registerTool(
    "list_payments",
    {
      description: "List recorded payments in a business workspace.",
      inputSchema: z.object({
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(100).optional(),
        businessId: z.string().uuid().optional(),
      }),
      scopeChallenge: requireScopes("payments:read"),
    },
    async ({ page, limit, businessId }) => {
      const params = new URLSearchParams();
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      const query = params.size ? `?${params.toString()}` : "";
      return jsonResult(await apiRequest(`/payments${query}`, {}, businessId));
    },
  );

  server.registerTool(
    "get_outstanding_payments",
    {
      description: "Show issued invoices with unpaid balances for a business workspace.",
      inputSchema: z.object({ businessId: z.string().uuid().optional() }),
      scopeChallenge: requireScopes("payments:read"),
    },
    async ({ businessId }) => jsonResult(await apiRequest("/payments/outstanding", {}, businessId)),
  );

  server.registerTool(
    "get_business_summary",
    {
      description: "Summarize customer, lead, quotation, invoice and payment activity for a business.",
      inputSchema: z.object({ businessId: z.string().uuid().optional() }),
      scopeChallenge: requireScopes("reports:read"),
    },
    async ({ businessId }) => jsonResult(await apiRequest("/reports/summary", {}, businessId)),
  );

  return server;
}

async function bootstrap(): Promise<void> {
  const app = createMcpExpressApp({
    host: "0.0.0.0",
    allowedHosts: [MCP_SERVER_URL.hostname],
  });
  const protectedResourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(MCP_SERVER_URL);
  const metadataPath = new URL(protectedResourceMetadataUrl).pathname;
  app.get(metadataPath, (_request, response) => {
    const issuer = process.env.AUTH_ISSUER_URL;
    if (!issuer) {
      response.status(503).json({ message: "Authentication provider is not configured." });
      return;
    }
    response.json({
      resource: MCP_SERVER_URL.href,
      authorization_servers: [issuer],
      scopes_supported: SUPPORTED_SCOPES,
      resource_documentation: process.env.MCP_DOCS_URL,
    });
  });

  app.get("/health", (_request, response) => {
    response.json({
      status: "ok",
      service: "bizpilot-mcp",
      authenticationConfigured: Boolean(
        process.env.AUTH_ISSUER_URL && process.env.AUTH_JWKS_URL,
      ),
    });
  });

  const issuer = process.env.AUTH_ISSUER_URL;
  const jwksUrl = process.env.AUTH_JWKS_URL;
  const audience = process.env.AUTH_AUDIENCE?.trim() || MCP_SERVER_URL.href;

  if (!issuer || !jwksUrl || new URL(audience).href !== MCP_SERVER_URL.href) {
    app.all("/mcp", (_request, response) => {
      response.status(503).json({
        message: "MCP authentication is not configured. Set issuer, JWKS URL and matching resource audience.",
      });
    });
  } else {
    const verifier: OAuthTokenVerifier = { verifyAccessToken };
    const auth = requireBearerAuth({
      verifier,
      requiredScopes: ["bizpilot:connect"],
      resourceMetadataUrl: protectedResourceMetadataUrl,
      expectedResource: MCP_SERVER_URL,
    });
    const nodeHandler = toNodeHandler(createMcpHandler(buildServer));
    app.all("/mcp", auth, (request, response) => {
      void nodeHandler(request, response, request.body);
    });
  }

  const listener = app.listen(PORT, "0.0.0.0", () => {
    console.log(`BizPilot MCP server listening on port ${PORT}`);
  });

  const shutdown = () => {
    listener.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void bootstrap();
