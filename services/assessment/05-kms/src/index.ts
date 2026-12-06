import "./loadEnv";
import express from "express";
import cors from "cors";
import { checkSchemaReadiness } from "./db/schemaReadiness";
import { buildApiRouter } from "./routes/api";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "05-kms" });
});

// Product API — Gateway strips /api/v1/kms prefix or forwards full path; support both.
app.use("/api/v1/kms", buildApiRouter());
app.use("/", buildApiRouter());

const port = Number(process.env.PORT || 4032);

async function main() {
  const ready = await checkSchemaReadiness();
  if (!ready.ok) {
    console.error("[Gate H] schema not ready:", ready.reason);
    process.exit(1);
  }
  app.listen(port, () => {
    console.log(`05-kms listening on :${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
