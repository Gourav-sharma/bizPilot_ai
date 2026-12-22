import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException({
      message: "Request validation failed.",
      issues: result.error.issues,
    });
  }
  return result.data;
}