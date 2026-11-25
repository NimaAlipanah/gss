/**
 * Batch process audit after TASK 01–15.
 * Creates fresh cases and walks lifecycle edges; compares DB status vs flow node.
 *
 *   npx tsx src/scripts/e2eProcessAudit.ts
 *   npx tsx src/scripts/e2eProcessAudit.ts --count 50
 */
import "../config";
import { PrismaClient } from "@prisma/client";
import { findInstanceIdBySubject, getInstance, type FlowIdentity } from "../lib/flowRuntime";
import { FLOW_NODE_REST_STATUS } from "../lib/inquiryFlowReconcile";

const base = process.env.API_BASE || "http://127.0.0.1:4031";
const prisma = new PrismaClient();
const findings: Array<{ severity: "P0" | "P1" | "P2" | "OK"; code: string; detail: string }> = [];
const count = Math.max(1, Number(process.argv.find((_, i, a) => a[i - 1] === "--count") ?? 12));

function note(severity: (typeof findings)[0]["severity"], code: string, detail: string) {
  findings.push({ severity, code, detail });
  const mark = severity === "OK" ? "✓" : severity;
  console.log(`[${mark}] ${code}: ${detail}`);
}

async function call(token: string | null, urlPath: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const t0 = Date.now();
  const res = await fetch(`${base}${urlPath}`, { ...init, headers });
  const ms = Date.now() - t0;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, ms, url: urlPath };
}

async function login(username: string) {
  const res = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username }) });
  if (res.status !== 201) throw new Error(`login ${username}: ${res.status} ${JSON.stringify(res.data)}`);
  return (res.data as { token: string }).token;
}

async function captcha() {
  const cap = await call(null, "/api/auth/captcha");
  const question = (cap.data as { question: string }).question;
  const digits = question
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .match(/\d+/g)!
    .map(Number);
  return { id: (cap.data as { id: string }).id, answer: String(digits[0] + digits[1]) };
}

async function versionOf(token: string, id: string) {
  const res = await call(token, `/api/inquiries/${id}`);
  return (res.data as { rowVersion: number; status: string; assignedExpertId?: string | null; trackingCode: string }).rowVersion;
}

async function createInquiry(token: string, label: string) {
  const cap = await captcha();
  const res = await call(token, "/api/inquiries", {
    method: "POST",
    body: JSON.stringify({
      categoryCode: "EMPLOYMENT",
      subject: `${label} ${Date.now().toString(36)}`.slice(0, 180),
      description:
        "شرح آزمون ممیزی فرآیند پس از تسک‌های هم‌ترازی فلو که از حداقل پنجاه نویسه عبور می‌کند تا ثبت معتبر باشد.",
      applicantType: "TEACHER",
      province: "تهران",
      contactEmail: "",
      captchaId: cap.id,
      captchaAnswer: cap.answer,
      confirmDuplicate: true,
      acknowledgeDifferent: true,
      differentReason: "پرونده ممیزی E2E تازه است و با نمونه‌های بانک یکی نیست.",
    }),
  });
  return res;
}

const flowIdentity: FlowIdentity = {
  userId: "user_admin",
  activeRole: "ADMIN",
  roles: ["ADMIN"],
};

async function assertFlowAligned(inquiryId: string, expectDb: string, label: string) {
  const db = await prisma.inquiry.findUnique({
    where: { id: inquiryId },
    select: { status: true, assignedExpertId: true, trackingCode: true },
  });
  if (!db) {
    note("P0", "DB_MISSING", `${label}: inquiry gone`);
    return;
  }
  if (db.status !== expectDb) {
    note("P0", "DB_STATUS", `${label}: want ${expectDb} got ${db.status} (${db.trackingCode})`);
  }
  const instanceId = await findInstanceIdBySubject(flowIdentity, inquiryId);
  if (!instanceId) {
    note("P0", "FLOW_MISSING", `${label}: no instance for ${db.trackingCode}`);
    return;
  }
  const view = await getInstance(flowIdentity, instanceId);
  if (!view) {
    note("P0", "FLOW_VIEW", `${label}: getInstance null`);
    return;
  }
  const expectNodeStatus = FLOW_NODE_REST_STATUS[view.instance.currentNode];
  if (expectNodeStatus && expectNodeStatus !== db.status) {
    note(
      "P0",
      "DESYNC",
      `${label}: DB=${db.status} flow=${view.instance.currentNode} expect=${expectNodeStatus} (${db.trackingCode})`,
    );
  } else {
    note("OK", "ALIGNED", `${label}: ${db.trackingCode} DB=${db.status} node=${view.instance.currentNode}`);
  }
}

async function main() {
  console.log(`E2E process audit @ ${base} count≈${count}`);
  const teacher = await login("cultural");
  const expert = await login("expert");
  const director = await login("director");
  const student = await login("student");

  // --- auth / health ---
  const health = await call(null, "/api/health/ready");
  note(health.status === 200 ? "OK" : "P0", "HEALTH", `ready ${health.status} ${health.ms}ms`);
  const me = await call(expert, "/api/auth/me");
  note(me.status === 200 ? "OK" : "P0", "AUTH_ME", `${me.status}`);

  // --- FAQ / track / reports smoke ---
  const faq = await call(null, "/api/faq?page=1&limit=5");
  note(faq.status === 200 ? "OK" : "P1", "FAQ", `${faq.status} ${faq.ms}ms`);
  const dash = await call(director, "/api/dashboard");
  note(dash.status === 200 ? "OK" : "P1", "DASHBOARD", `${dash.status}`);
  const reports = await call(director, "/api/reports/sla");
  note(reports.status === 200 || reports.status === 403 ? "OK" : "P1", "REPORT_SLA", `${reports.status}`);

  const ids: string[] = [];
  const answer =
    "پاسخ کارشناسی ممیزی E2E با استناد کافی به مقررات و طول مناسب برای ارسال به مدیرکل جهت تأیید.";

  // Batch creates (pool SUBMITTED)
  for (let i = 0; i < Math.min(count, 20); i++) {
    const created = await createInquiry(teacher, `ممیزی-E2E-${i}`);
    if (created.status !== 201) {
      note("P0", "CREATE", `i=${i} status=${created.status} ${JSON.stringify(created.data).slice(0, 200)}`);
      continue;
    }
    const id = (created.data as { inquiry: { id: string } }).inquiry.id;
    ids.push(id);
    await assertFlowAligned(id, "SUBMITTED", `create#${i}`);
  }

  if (!ids.length) {
    console.log(JSON.stringify({ findings }, null, 2));
    await prisma.$disconnect();
    process.exit(1);
  }

  // Path A: accept → response → submit → approve publish (use first)
  {
    const id = ids[0];
    let rv = await versionOf(expert, id);
    let r = await call(expert, `/api/inquiries/${id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: rv }),
    });
    note(r.status === 201 ? "OK" : "P0", "ACCEPT", `${r.status} ${JSON.stringify(r.data).slice(0, 180)}`);
    await assertFlowAligned(id, "IN_REVIEW", "after-accept");

    rv = await versionOf(expert, id);
    r = await call(expert, `/api/inquiries/${id}/response`, {
      method: "PUT",
      body: JSON.stringify({
        rowVersion: rv,
        text: answer,
        references: ["آیین‌نامه نمونه ممیزی"],
        tags: ["E2E"],
        publishProposed: true,
        publicTitle: "عنوان عمومی ممیزی E2E برای بانک",
        publicQuestion:
          "سؤال عمومی ممیزی برای بانک پرسش‌ها که باید حداقل پنجاه نویسه داشته باشد تا اعتبارسنجی PII پاس شود.",
      }),
    });
    note(r.status === 200 || r.status === 201 ? "OK" : "P0", "SAVE_RESPONSE", `${r.status}`);

    rv = await versionOf(expert, id);
    r = await call(expert, `/api/inquiries/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({
        rowVersion: rv,
        publishProposed: true,
        publicTitle: "عنوان عمومی ممیزی E2E برای بانک",
        publicQuestion:
          "سؤال عمومی ممیزی برای بانک پرسش‌ها که باید حداقل پنجاه نویسه داشته باشد تا اعتبارسنجی PII پاس شود.",
      }),
    });
    note(r.status === 201 ? "OK" : "P0", "SUBMIT_APPROVAL", `${r.status} ${JSON.stringify(r.data).slice(0, 180)}`);
    await assertFlowAligned(id, "PENDING_APPROVAL", "after-submit");

    const detail = await call(director, `/api/inquiries/${id}`);
    const versionId = (detail.data as { versions?: { id: string }[] })?.versions?.[0]?.id;
    rv = await versionOf(director, id);
    r = await call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        rowVersion: rv,
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: true,
        responseVersionId: versionId,
      }),
    });
    note(r.status === 201 ? "OK" : "P0", "APPROVE_PUBLISH", `${r.status} ${JSON.stringify(r.data).slice(0, 220)}`);
    const after = await prisma.inquiry.findUnique({ where: { id }, select: { status: true } });
    if (after && (after.status === "PUBLISHED" || after.status === "APPROVED")) {
      note("OK", "APPROVE_LAND", `status=${after.status}`);
      if (after.status === "PUBLISHED") await assertFlowAligned(id, "PUBLISHED", "after-publish");
    } else {
      note("P0", "APPROVE_LAND", `unexpected ${after?.status}`);
    }
  }

  // Dedicated reject-initial
  {
    const created = await createInquiry(teacher, "ممیزی-رد-اولیه");
    if (created.status === 201) {
      const id = (created.data as { inquiry: { id: string } }).inquiry.id;
      let rv = await versionOf(expert, id);
      // claim via accept-compatible reject: need assignee on SUBMITTED — accept sets assignee; rejectInitial needs SUBMITTED
      // Pool accept then... actually rejectInitial: expert && isAssignee && SUBMITTED
      // So: accept is wrong. Need claim without ACCEPT? Looking at caps: rejectInitial needs assignee on SUBMITTED.
      // accept both assigns AND moves to IN_REVIEW. So how get assignee on SUBMITTED?
      // refer/reassign/accept on pool — accept is the claim. Looking at code again:
      // accept: SUBMITTED → IN_REVIEW. rejectInitial: SUBMITTED + assignee.
      // Who assigns without ACCEPT? Maybe accept used to only assign? Or there's claim?
      // From domain: accept: expert && SUBMITTED && (isAssignee || pool)
      // rejectInitial: expert && isAssignee && SUBMITTED
      // So need assign without status change: reassign from director onto SUBMITTED pool case.
      rv = await versionOf(director, id);
      let r = await call(director, `/api/inquiries/${id}/reassign`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: rv, toExpertId: "user_expert", note: "تخصیص برای رد اولیه در ممیزی E2E." }),
      });
      note(r.status === 201 ? "OK" : "P0", "REASSIGN_POOL", `${r.status} ${JSON.stringify(r.data).slice(0, 180)}`);
      await assertFlowAligned(id, "SUBMITTED", "after-reassign-pool");

      rv = await versionOf(expert, id);
      r = await call(expert, `/api/inquiries/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({
          rowVersion: rv,
          reasonCode: "OUT_OF_SCOPE",
          note: "رد اولیه ممیزی E2E با توضیح کافی برای ثبت.",
        }),
      });
      note(r.status === 201 ? "OK" : "P0", "REJECT_INITIAL", `${r.status} ${JSON.stringify(r.data).slice(0, 180)}`);
      await assertFlowAligned(id, "REJECTED", "after-reject-initial");
    }
  }

  // Path C: release after reassign
  {
    const created = await createInquiry(teacher, "ممیزی-آزادسازی");
    if (created.status === 201) {
      const id = (created.data as { inquiry: { id: string } }).inquiry.id;
      let rv = await versionOf(director, id);
      let r = await call(director, `/api/inquiries/${id}/reassign`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: rv, toExpertId: "user_expert", note: "تخصیص برای آزادسازی ممیزی." }),
      });
      note(r.status === 201 ? "OK" : "P0", "REASSIGN_FOR_RELEASE", `${r.status}`);
      rv = await versionOf(expert, id);
      r = await call(expert, `/api/inquiries/${id}/release`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: rv, reason: "آزادسازی ممیزی بازگشت به صف ورودی." }),
      });
      note(r.status === 201 ? "OK" : "P0", "RELEASE", `${r.status} ${JSON.stringify(r.data).slice(0, 180)}`);
      const db = await prisma.inquiry.findUnique({ where: { id }, select: { status: true, assignedExpertId: true } });
      note(
        db?.status === "SUBMITTED" && !db.assignedExpertId ? "OK" : "P0",
        "RELEASE_DB",
        `status=${db?.status} assignee=${db?.assignedExpertId}`,
      );
      await assertFlowAligned(id, "SUBMITTED", "after-release");
    }
  }

  // Path D: withdraw by owner
  {
    const created = await createInquiry(teacher, "ممیزی-انصراف");
    if (created.status === 201) {
      const id = (created.data as { inquiry: { id: string } }).inquiry.id;
      const rv = await versionOf(teacher, id);
      const bad = await call(student, `/api/inquiries/${id}/withdraw`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: rv }),
      });
      note(bad.status === 404 || bad.status === 403 ? "OK" : "P1", "WITHDRAW_IDOR", `${bad.status}`);
      const r = await call(teacher, `/api/inquiries/${id}/withdraw`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: await versionOf(teacher, id) }),
      });
      note(r.status === 201 ? "OK" : "P0", "WITHDRAW", `${r.status}`);
      await assertFlowAligned(id, "CLOSED", "after-withdraw");
    }
  }

  // Path E: accept → return (if we can get to pending) — skip heavy; inbox queue
  {
    const inbox = await call(expert, "/api/inquiries?queue=incoming&limit=20");
    note(inbox.status === 200 ? "OK" : "P0", "INBOX_INCOMING", `${inbox.status} ${inbox.ms}ms`);
    const body = inbox.data as { items?: unknown[]; data?: unknown[] };
    const items = body.items ?? body.data ?? [];
    note(Array.isArray(items) ? "OK" : "P1", "INBOX_SHAPE", `keys=${Object.keys(body || {}).join(",")}`);
  }

  // Reconcile diagnose on healed INQ-1405
  {
    const row = await prisma.inquiry.findFirst({
      where: { trackingCode: "INQ-1405-000618" },
      select: { id: true, status: true },
    });
    if (row) {
      await assertFlowAligned(row.id, row.status, "INQ-1405-post-heal");
      const admin = await login("admin");
      const diag = await call(admin, `/api/admin/reconcile/inquiries/${row.id}`);
      note(diag.status === 200 ? "OK" : "P1", "RECONCILE_GET", `${diag.status}`);
      const mode = (diag.data as { mode?: string })?.mode;
      note(mode === "aligned" ? "OK" : "P1", "RECONCILE_MODE", `mode=${mode}`);
    }
  }

  // Stale OCC: double accept attempt
  {
    const created = await createInquiry(teacher, "ممیزی-OCC");
    if (created.status === 201) {
      const id = (created.data as { inquiry: { id: string } }).inquiry.id;
      const rv = await versionOf(expert, id);
      const a = await call(expert, `/api/inquiries/${id}/accept`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: rv }),
      });
      const b = await call(expert, `/api/inquiries/${id}/accept`, {
        method: "POST",
        body: JSON.stringify({ rowVersion: rv }),
      });
      note(a.status === 201 ? "OK" : "P0", "OCC_FIRST", `${a.status}`);
      // After success, capability blocks re-ACCEPT (FORBIDDEN) or VERSION — both fail-closed.
      note(
        b.status === 409 || b.status === 403 ? "OK" : "P0",
        "OCC_SECOND",
        `${b.status} code=${(b.data as { code?: string })?.code}`,
      );
    }
  }

  const summary = {
    ok: findings.filter((f) => f.severity === "OK").length,
    p0: findings.filter((f) => f.severity === "P0").length,
    p1: findings.filter((f) => f.severity === "P1").length,
    p2: findings.filter((f) => f.severity === "P2").length,
    total: findings.length,
  };
  console.log("\n=== SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ findings: findings.filter((f) => f.severity !== "OK") }, null, 2));
  await prisma.$disconnect();
  process.exit(summary.p0 > 0 ? 2 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
