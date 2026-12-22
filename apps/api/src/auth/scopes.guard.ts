import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { REQUIRED_SCOPES } from "./require-scopes.decorator";
import type { AuthenticatedRequest } from "./auth.types";

@Injectable()
export class ScopesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_SCOPES,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredScopes?.length) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const grantedScopes = new Set(request.scopes ?? []);
    const missingScopes = requiredScopes.filter((scope) => !grantedScopes.has(scope));

    if (missingScopes.length > 0) {
      throw new ForbiddenException({
        message: "The access token does not grant permission for this operation.",
        missingScopes,
      });
    }
    return true;
  }
}