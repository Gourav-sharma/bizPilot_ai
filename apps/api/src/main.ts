import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import "reflect-metadata";

loadEnv({ path: resolve(process.cwd(), "../../.env") });
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("v1");
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Business-Id"],
  });
  app.enableShutdownHooks();

  // Swagger is deliberately disabled in production unless separately protected.
  if (process.env.NODE_ENV !== "production") {
    const openApiConfig = new DocumentBuilder()
      .setTitle("BizPilot AI API")
      .setDescription("Business operations API for BizPilot AI.")
      .setVersion("0.1.0")
      .addBearerAuth()
      .build();
    const openApiDocument = SwaggerModule.createDocument(app, openApiConfig);
    SwaggerModule.setup("docs", app, openApiDocument);
  }

  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port);
  console.log(`BizPilot API listening on http://localhost:${port}/v1`);
}

void bootstrap();
