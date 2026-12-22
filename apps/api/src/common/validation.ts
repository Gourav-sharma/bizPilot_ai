import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

export function parseBody<TSchema extends z.ZodType>(
  schema: TSchema,
  body: unknown,
): z.output<TSchema> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException({
      message: "Request validation failed.",
      issues: result.error.issues,
    });
  }
  return result.data;
}