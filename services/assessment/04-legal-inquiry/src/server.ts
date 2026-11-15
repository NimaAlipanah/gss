import "reflect-metadata";
import express, { NextFunction, Request, Response } from "express";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { randomUUID } from "crypto";
import { AppModule } from "./app.module";
import { PrismaService } from "./common/prisma.service";
import { CryptoService } from "./common/crypto.service";
import { runSeed } from "./seed/run";
import { assertProductionConfig } from "./config";
import { loadSpecCatalog } from "./spec/catalog";
import { getPool } from "./db/pool";
import { ensureModuleAccess } from "./lib/moduleAccess";
import { moduleWriteGate } from "./middleware/moduleWrite";

const GATEWAY_PREFIX = "/api/v1/legal-inquiry";

function rewriteGatewayPrefix(req: Request, _res: Response, next: NextFunction): void {
  const url = req.url || "";
  if (url === GATEWAY_PREFIX || url.startsWith(`${GATEWAY_PREFIX}/`) || url.startsWith(`${GATEWAY_PREFIX}?`)) {
    req.url = `/api${url.slice(GATEWAY_PREFIX.length)}`;
  }
  next();
}

export async function bootstrap(): Promise<void> {
  assertProductionConfig();
  await ensureModuleAccess();
  const server = express();
  server.set("trust proxy", 1);
  server.use(rewriteGatewayPrefix);
  server.use((req: Request & { correlationId?: string }, res: Response, next: NextFunction) => {
    const incoming = req.headers["x-correlation-id"];
    const id = (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID();
    req.correlationId = id;
    res.setHeader("x-correlation-id", id);
    next();
  });
  server.use(moduleWriteGate);
  server.get("/health", async (_req, res) => {
    let database: "up" | "down" = "down";
    try {
      await getPool().query("SELECT 1");
      database = "up";
    } catch {
      database = "down";
    }
    res.json({ ok: database === "up", service: "legal-inquiry", database, timestamp: new Date().toISOString() });
  });
  server.get("/api/flow-catalog", (_req, res) => {
    const catalog = loadSpecCatalog();
    res.json({ ok: true, data: { index: catalog.index, flows: catalog.flows, forms: catalog.forms } });
  });
  const app = await NestFactory.create(AppModule, new ExpressAdapter(server));
  const origin = (process.env.CORS_ORIGIN || "http://127.0.0.1:3024,http://127.0.0.1:43123,http://127.0.0.1:5176").split(",");
  app.enableCors({ origin, credentials: true });
  if (process.env.SEED_ON_BOOT === "true") {
    await runSeed(app.get(PrismaService), app.get(CryptoService));
  }
  const port = Number(process.env.PORT ?? 4031);
  await app.listen(port, "0.0.0.0");
}
