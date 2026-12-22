import type { Request } from "express";
import type { BusinessRole } from "@prisma/client";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
  businessId?: string;
  businessRole?: BusinessRole;
  scopes?: string[];
}