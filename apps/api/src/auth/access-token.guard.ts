import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { PrismaService } from "../database/prisma.service";
import type { AuthenticatedRequest } from "./auth.types";

type IdentityClaims = JWTPayload & {
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  scope?: unknown;
  scp?: unknown;
  scopes?: unknown;
};

@Injectable()
export class AccessTokenGuard implements CanActivate {
  private jwks?: ReturnType<typeof createRemoteJWKSet>;
  private jwksUrl?: string;

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const issuer = process.env.AUTH_ISSUER_URL;
    const audience = process.env.AUTH_AUDIENCE?.trim() || process.env.MCP_SERVER_URL?.trim();
    const jwksUrl = process.env.AUTH_JWKS_URL;

    if (!issuer || !audience || !jwksUrl) {
      throw new ServiceUnavailableException("Authentication provider is not configured.");
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const [scheme, token] = authorization?.split(" ") ?? [];

    if (scheme?.toLowerCase() !== "bearer" || !token) {
      throw new UnauthorizedException("A valid bearer access token is required.");
    }

    let claims: IdentityClaims;
    try {
      if (!this.jwks || this.jwksUrl !== jwksUrl) {
        this.jwks = createRemoteJWKSet(new URL(jwksUrl));
        this.jwksUrl = jwksUrl;
      }
      const verified = await jwtVerify(token, this.jwks, { issuer, audience });
      claims = verified.payload as IdentityClaims;
    } catch {
      throw new UnauthorizedException("Access token validation failed.");
    }

    if (
      typeof claims.sub !== "string" ||
      typeof claims.email !== "string" ||
      claims.email_verified !== true
    ) {
      throw new UnauthorizedException("The access token must contain a verified email and subject.");
    }

    const email = claims.email.trim().toLowerCase();
    const name = typeof claims.name === "string" && claims.name.trim()
      ? claims.name.trim()
      : email;
    const identityKey = { issuer_subject: { issuer, subject: claims.sub } };

    const identity = await this.prisma.authIdentity.findUnique({
      where: identityKey,
      include: { user: true },
    });

    const user = identity
      ? await this.prisma.user.update({
          where: { id: identity.userId },
          data: { email, name },
        })
      : await this.prisma.user.upsert({
          where: { email },
          create: { email, name },
          update: { name },
        });

    await this.prisma.authIdentity.upsert({
      where: identityKey,
      create: { issuer, subject: claims.sub, userId: user.id },
      update: { userId: user.id },
    });

    request.authUser = { id: user.id, email: user.email, name: user.name };
    const scopeClaim = claims.scope ?? claims.scp ?? claims.scopes;
    request.scopes = typeof scopeClaim === "string"
      ? scopeClaim.trim().split(" ").filter(Boolean)
      : Array.isArray(scopeClaim)
        ? scopeClaim.filter((scope): scope is string => typeof scope === "string")
        : [];
    return true;
  }
}