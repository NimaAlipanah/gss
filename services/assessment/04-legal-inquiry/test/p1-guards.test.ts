import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { LIMITS } from "@lims/shared";
import { PrismaClient } from "@prisma/client";
import "../src/config";

const base = process.env.API_BASE || "http://127.0.0.1:4031";
const prisma = new PrismaClient();
let child: ChildProcess | null = null;

before(async () => {
  try {
    if ((await fetch(`${base}/api/health/live`)).ok) return;
  } catch {
    /* بالا می‌آوریم */
  }
  child = spawn("node", ["dist/main.js"], {
    cwd: path.resolve("."),
    env: { ...process.env, PORT: "4031", AUTH_MODE: "mock", SEED_ON_BOOT: "false", DISABLE_SCHEDULER: "true" },
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(`${base}/api/health/live`)).ok) return;
    } catch {
      /* هنوز */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("راه‌اندازی سرویس برای آزمون ناموفق بود");
});

after(async () => {
  child?.kill();
  await prisma.$disconnect();
});

async function call(token: string | null, urlPath: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(`${base}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function login(username: string): Promise<string> {
  const res = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username }) });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  return (res.data as { token: string }).token;
}

async function captcha() {
  const cap = await call(null, "/api/auth/captcha");
  const question = (cap.data as { question: string }).question;
  const digits = question.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/\d+/g)!.map(Number);
  return { id: (cap.data as { id: string }).id, answer: String(digits[0] + digits[1]) };
}

async function versionOf(token: string, id: string) {
  const res = await call(token, `/api/inquiries/${id}`);
  assert.equal(res.status, 200, JSON.stringify(res.data));
  const body = res.data as {
    rowVersion: number;
    trackingCode: string;
    versions: { id: string; text: string }[];
    status: string;
    revisionCount?: number;
  };
  return {
    rowVersion: body.rowVersion,
    versionId: body.versions[0]?.id,
    trackingCode: body.trackingCode,
    status: body.status,
    revisionCount: body.revisionCount ?? 0,
  };
}

async function openInReview(teacher: string, expert: string, subject: string, references: string[] = []) {
  const cap = await captcha();
  const created = await call(teacher, "/api/inquiries", {
    method: "POST",
    body: JSON.stringify({
      categoryCode: "EMPLOYMENT",
      subject,
      description: "شرح آزمون گاردهای P1 که از حداقل پنجاه نویسه عبور می‌کند تا ثبت معتبر باشد.",
      applicantType: "TEACHER",
      province: "تهران",
      contactEmail: "",
      captchaId: cap.id,
      captchaAnswer: cap.answer,
      confirmDuplicate: true,
      acknowledgeDifferent: true,
      differentReason: "این پرونده آزمون گارد P1 است و با نمونه‌های بانک یکی نیست.",
    }),
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const id = (created.data as { inquiry: { id: string } }).inquiry.id;
  const accepted = await call(expert, `/api/inquiries/${id}/accept`, {
    method: "POST",
    body: JSON.stringify({ rowVersion: (await versionOf(expert, id)).rowVersion }),
  });
  assert.equal(accepted.status, 201, JSON.stringify(accepted.data));
  const draft = await call(expert, `/api/inquiries/${id}/response`, {
    method: "PUT",
    body: JSON.stringify({
      text: "پاسخ کارشناسی آزمون گارد با طول کافی برای ارسال به مدیرکل و بررسی مقررات مربوط.",
      references,
      tags: [],
      rowVersion: (await versionOf(expert, id)).rowVersion,
    }),
  });
  assert.equal(draft.status, 200, JSON.stringify(draft.data));
  return id;
}

describe("P1 guards", { concurrency: 1 }, () => {
  it("rejects submit-for-approval without legal citation/attachment with 409 (BRR-02)", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const id = await openInReview(teacher, expert, `BRR02 بدون استناد ${Date.now().toString(36)}`, []);
    const submitted = await call(expert, `/api/inquiries/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await versionOf(expert, id)).rowVersion, publishProposed: false }),
    });
    assert.equal(submitted.status, 409, JSON.stringify(submitted.data));
    assert.equal((submitted.data as { code?: string }).code, "LEGAL_REFERENCE_REQUIRED");
  });

  it("expires IN_REVIEW on SLA tick (S2 → EXPIRED)", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const admin = await login("admin");
    const id = await openInReview(teacher, expert, `انقضای IN_REVIEW ${Date.now().toString(36)}`, [
      "آیین‌نامه نمونه برای آزمون انقضای مرحله کارشناس",
    ]);
    assert.equal((await versionOf(expert, id)).status, "IN_REVIEW");
    await prisma.inquiry.update({ where: { id }, data: { createdAt: new Date(Date.now() - 40 * 86400_000) } });
    const tick = await call(admin, "/api/admin/sla/tick", { method: "POST", body: "{}" });
    assert.equal(tick.status, 201, JSON.stringify(tick.data));
    const row = await prisma.inquiry.findUnique({ where: { id } });
    assert.equal(row?.status, "EXPIRED");
    assert.equal(row?.expiredStage, "EXPERT");
  });

  it("emits REVISION_THRESHOLD after revisionAlertAfter returns", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const id = await openInReview(teacher, expert, `آستانه بازگشت ${Date.now().toString(36)}`, [
      "آیین‌نامه نمونه برای آزمون هشدار دفعات بازگشت",
    ]);
    const submit = await call(expert, `/api/inquiries/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await versionOf(expert, id)).rowVersion, publishProposed: false }),
    });
    assert.equal(submit.status, 201, JSON.stringify(submit.data));
    await prisma.inquiry.update({ where: { id }, data: { revisionCount: LIMITS.revisionAlertAfter } });
    const pending = await versionOf(director, id);
    const returned = await call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "RETURN",
        reasonCode: "NEEDS_REVISION",
        note: "منبع قانونی را دقیق‌تر کنید و استناد کامل‌تری بنویسید.",
        responseVersionId: pending.versionId,
        rowVersion: pending.rowVersion,
      }),
    });
    assert.equal(returned.status, 201, JSON.stringify(returned.data));
    assert.equal((returned.data as { revisionCount?: number }).revisionCount, LIMITS.revisionAlertAfter + 1);
    const alerts = await prisma.notification.count({ where: { inquiryId: id, eventCode: "REVISION_THRESHOLD" } });
    assert.ok(alerts >= 1, `expected REVISION_THRESHOLD notification, got ${alerts}`);
  });

  it("rate-limits comments to 3 per user per 24h with 429", async () => {
    const citizen = await login("citizen");
    const published = await prisma.inquiry.findFirst({ where: { status: "PUBLISHED" }, select: { id: true } });
    assert.ok(published, "نیاز به پرونده منتشرشده برای آزمون نظر");
    const since = new Date(Date.now() - 24 * 3600_000);
    const existing = await prisma.comment.count({ where: { userId: "user_citizen", createdAt: { gte: since } } });
    const remaining = Math.max(0, LIMITS.commentsPerDay - existing);
    for (let i = 0; i < remaining; i++) {
      const code = await captcha();
      const res = await call(citizen, `/api/faq/${published.id}/comments`, {
        method: "POST",
        body: JSON.stringify({
          type: "NORMAL",
          text: `نظر آزمایشی محدودیت روزانه شماره ${existing + i + 1} با متن کافی.`,
          captchaId: code.id,
          captchaAnswer: code.answer,
        }),
      });
      assert.equal(res.status, 201, JSON.stringify(res.data));
    }
    const fourth = await captcha();
    const blocked = await call(citizen, `/api/faq/${published.id}/comments`, {
      method: "POST",
      body: JSON.stringify({
        type: "NORMAL",
        text: "این نظر چهارم باید با محدودیت نرخ رد شود.",
        captchaId: fourth.id,
        captchaAnswer: fourth.answer,
      }),
    });
    assert.equal(blocked.status, 429, JSON.stringify(blocked.data));
    assert.equal((blocked.data as { code?: string }).code, "RATE");
  });

  it("rejects category delete when active inquiry references it with 409", async () => {
    const expert = await login("expert");
    const created = await call(expert, "/api/categories", {
      method: "POST",
      body: JSON.stringify({ name: `دسته in-use ${Date.now().toString(36)}`, parentId: "cat_employment", sortOrder: 40 }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const categoryId = (created.data as { id: string }).id;
    const createdAudit = await prisma.auditLog.findFirst({
      where: { actionType: "CATEGORY_CREATE", entityId: categoryId },
      orderBy: { seq: "desc" },
    });
    assert.ok(createdAudit);

    const anchor = await prisma.inquiry.findFirst({
      where: { status: { in: ["PUBLISHED", "IN_REVIEW", "SUBMITTED"] } },
      select: { id: true, categoryId: true },
    });
    assert.ok(anchor);
    await prisma.inquiry.update({ where: { id: anchor.id }, data: { categoryId } });
    const blocked = await call(expert, `/api/categories/${categoryId}/delete`, { method: "POST", body: "{}" });
    assert.equal(blocked.status, 409, JSON.stringify(blocked.data));
    assert.equal((blocked.data as { code?: string }).code, "CATEGORY_IN_USE");

    await prisma.inquiry.update({ where: { id: anchor.id }, data: { categoryId: anchor.categoryId } });
    const soft = await call(expert, `/api/categories/${categoryId}`, {
      method: "PUT",
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(soft.status, 200, JSON.stringify(soft.data));
    const deactivateAudit = await prisma.auditLog.findFirst({
      where: { actionType: "CATEGORY_DEACTIVATE", entityId: categoryId },
      orderBy: { seq: "desc" },
    });
    assert.ok(deactivateAudit);
  });

  it("CAS-locks Pargar FAILED retry so double-click cannot requeue twice", async () => {
    const expert = await login("expert");
    const admin = await login("admin");
    const inquiry = await prisma.inquiry.findFirst({
      where: { assignedExpertId: "user_expert" },
      select: { id: true },
    });
    assert.ok(inquiry);
    const msg = await prisma.pargarMessage.create({
      data: {
        inquiryId: inquiry.id,
        direction: "OUTBOUND",
        idempotencyKey: `test-retry-cas-${Date.now()}`,
        payloadHash: "p1",
        payload: {},
        status: "FAILED",
        lastError: "timeout",
      },
    });

    const [first, second] = await Promise.all([
      call(expert, `/api/pargar/messages/${msg.id}/retry`, { method: "POST", body: "{}" }),
      call(admin, `/api/pargar/messages/${msg.id}/retry`, { method: "POST", body: "{}" }),
    ]);
    const statuses = [first.status, second.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409], JSON.stringify({ first, second }));
    const after = await prisma.pargarMessage.findUnique({ where: { id: msg.id } });
    assert.equal(after?.status, "PENDING");
    const audits = await prisma.auditLog.count({ where: { actionType: "PARGAR_RETRY", entityId: msg.id } });
    assert.equal(audits, 1);

    const again = await call(expert, `/api/pargar/messages/${msg.id}/retry`, { method: "POST", body: "{}" });
    assert.equal(again.status, 409, JSON.stringify(again.data));
  });

  it("AUTH_MODE=mock: intentional demo Bearer wins over Gateway headers (FE must clear leftover after SSO)", async () => {
    const expert = await login("expert");
    const res = await call(expert, "/api/auth/me", {
      headers: {
        "x-user-id": "user_director",
        "x-username": "director",
        "x-user-roles": "apps.legal-inquiry.roles.legal-inquiry:director",
        "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:director",
      },
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal((res.data as { username: string }).username, "expert");
    assert.equal((res.data as { role: string }).role, "LEGAL_EXPERT");
  });

  it("Gateway headers alone resolve identity when no Bearer (SSO path after FE cleared mock)", async () => {
    const res = await call(null, "/api/auth/me", {
      headers: {
        "x-user-id": "user_director",
        "x-username": "director",
        "x-user-roles": "apps.legal-inquiry.roles.legal-inquiry:director",
        "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:director",
      },
    });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal((res.data as { username: string }).username, "sso-user_director");
    assert.equal((res.data as { role: string }).role, "DIRECTOR_GENERAL");
  });
});



