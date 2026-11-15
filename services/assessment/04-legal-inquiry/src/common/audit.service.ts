import { createHash } from "crypto";
import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "./prisma.service";

export interface AuditInput {
  actionType: string;
  userId?: string | null;
  prevStatus?: string | null;
  nextStatus?: string | null;
  entity: string;
  entityId: string;
  ip?: string | null;
  correlationId?: string | null;
  payload?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma?: PrismaService) {}

  async verifyChain(): Promise<{ ok: boolean; checked: number; skipped: number; brokenAt: string | null }> {
    if (!this.prisma) throw new Error("prisma");
    const rows = await this.prisma.auditLog.findMany({ orderBy: { seq: "asc" } });
    let prev = "GENESIS";
    let checked = 0;
    let skipped = 0;
    for (const row of rows) {
      if (row.hashPrev !== prev) return { ok: false, checked, skipped, brokenAt: String(row.seq) };
      const expected = auditHash(row);
      if (expected == null) skipped += 1;
      else {
        if (expected !== row.hash) return { ok: false, checked, skipped, brokenAt: String(row.seq) };
        checked += 1;
      }
      prev = row.hash;
    }
    return { ok: true, checked, skipped, brokenAt: null };
  }

  async record(tx: Prisma.TransactionClient, entry: AuditInput): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(14041301)`;
    const rows = await tx.$queryRaw<{ hash: string }[]>`
      SELECT hash FROM audit_logs ORDER BY seq DESC LIMIT 1
    `;
    const hashPrev = rows[0]?.hash ?? "GENESIS";
    const payload = entry.payload ?? {};
    const actionAt = new Date().toISOString();
    const material = [
      hashPrev,
      entry.actionType,
      entry.entity,
      entry.entityId,
      entry.userId ?? "",
      entry.prevStatus ?? "",
      entry.nextStatus ?? "",
      entry.ip ?? "",
      actionAt,
      JSON.stringify(payload),
    ].join("\n");
    const hash = createHash("sha256").update(material).digest("hex");
    await tx.auditLog.create({
      data: {
        actionType: entry.actionType,
        userId: entry.userId ?? null,
        prevStatus: entry.prevStatus ?? null,
        nextStatus: entry.nextStatus ?? null,
        entity: entry.entity,
        entityId: entry.entityId,
        ip: entry.ip ?? null,
        correlationId: entry.correlationId ?? null,
        hashPrev,
        hash,
        payload: { ...payload, actionAt } as Prisma.InputJsonValue,
      },
    });
  }

}

export function auditHash(row: {
  hashPrev: string;
  actionType: string;
  entity: string;
  entityId: string;
  userId: string | null;
  prevStatus: string | null;
  nextStatus: string | null;
  ip: string | null;
  payload: unknown;
}): string | null {
  if (!row.payload || typeof row.payload !== "object" || !("actionAt" in row.payload)) return null;
  const payload = { ...(row.payload as Record<string, unknown>) };
  const actionAt = String(payload.actionAt ?? "");
  delete payload.actionAt;
  const material = [
    row.hashPrev,
    row.actionType,
    row.entity,
    row.entityId,
    row.userId ?? "",
    row.prevStatus ?? "",
    row.nextStatus ?? "",
    row.ip ?? "",
    actionAt,
    JSON.stringify(payload),
  ].join("\n");
  return createHash("sha256").update(material).digest("hex");
}
