import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, it } from "node:test";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import "../src/config";

const prisma = new PrismaClient();

let child: ChildProcess | null = null;

before(async () => {
  try {
    const res = await fetch(`${process.env.API_BASE || "http://127.0.0.1:4031"}/api/health/live`);
    if (res.ok) return;
  } catch {
    /* سرور را همین‌جا بالا می‌آوریم */
  }
  child = spawn("node", ["dist/main.js"], {
    cwd: path.resolve("."),
    env: { ...process.env, PORT: "4031", AUTH_MODE: "mock", DISABLE_SCHEDULER: "true" },
    stdio: "ignore",
  });
  const base = process.env.API_BASE || "http://127.0.0.1:4031";
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(`${base}/api/health/live`)).ok) return;
    } catch {
      /* هنوز بالا نیامده */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("راه‌اندازی سرویس برای آزمون ناموفق بود");
});

after(async () => {
  child?.kill();
  await prisma.$disconnect();
});

const base = process.env.API_BASE || "http://127.0.0.1:4031";

async function login(username: string): Promise<string> {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username }),
  });
  const body = await res.json();
  assert.equal(res.status, 201, JSON.stringify(body));
  return body.token as string;
}

async function call(token: string | null, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(`${base}${path}`, { ...init, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}

async function rowVersion(token: string, id: string): Promise<number> {
  const res = await call(token, `/api/inquiries/${id}`);
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data.rowVersion as number;
}

describe("inquiry lifecycle", () => {
  it("runs registration, review, approval, publication and a comment", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const admin = await login("admin");

    const hidden = await call(admin, "/api/inquiries");
    assert.equal(hidden.status, 200);
    if (hidden.data.items[0]) assert.equal(hidden.data.items[0].title, null);

    const captcha = await call(null, "/api/auth/captcha");
    const question = captcha.data.question as string;
    const digits = question.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/\d+/g)!.map(Number);
    const created = await call(teacher, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "EMPLOYMENT",
        subject: "نحوه انتقال آزمایشی پرونده چرخه کامل",
        description: "این شرح برای آزمون چرخه کامل استعلام نوشته شده و از حداقل پنجاه نویسه عبور می‌کند تا اعتبارسنجی سند را برآورده کند.",
        applicantType: "TEACHER",
        province: "تهران",
        contactEmail: "",
        captchaId: captcha.data.id,
        captchaAnswer: String(digits[0] + digits[1]),
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "این پرسش آزمایشی چرخه است و با نمونه‌های بانک یکی نیست.",
      }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const id = created.data.inquiry.id as string;
    assert.match(created.data.inquiry.trackingCode, /^INQ-/);

    const during = await call(teacher, `/api/inquiries/${id}`);
    assert.equal(during.data.fields.responseText, "hidden");

    const accepted = await call(expert, `/api/inquiries/${id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: await rowVersion(expert, id) }),
    });
    assert.equal(accepted.status, 201, JSON.stringify(accepted.data));

    const draft = await call(expert, `/api/inquiries/${id}/response`, {
      method: "PUT",
      body: JSON.stringify({
        text: "پاسخ کارشناسی آزمایشی با طول کافی برای عبور از حداقل پنجاه نویسه و استناد به مقررات استخدامی آموزش و پرورش.",
        references: ["آیین‌نامه نقل‌وانتقال فرهنگیان، مواد مرتبط با انتقال آزمایشی"],
        tags: [],
        rowVersion: await rowVersion(expert, id),
      }),
    });
    assert.equal(draft.status, 200, JSON.stringify(draft.data));

    const blocked = await call(expert, `/api/inquiries/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({
        rowVersion: await rowVersion(expert, id),
        publishProposed: true,
        publicTitle: "انتقال آزمایشی بدون نام متقاضی",
        publicQuestion: "شرایط انتقال آزمایشی نیروی آموزشی بین مناطق، بدون ذکر نام و کد پرسنلی، طبق کدام مقرره بررسی می‌شود؟",
      }),
    });
    assert.equal(blocked.status, 201, JSON.stringify(blocked.data));

    const pending = await call(director, `/api/inquiries/${id}`);
    const outsider = await call(teacher, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: true,
        responseVersionId: pending.data.versions[0].id,
        rowVersion: pending.data.rowVersion,
      }),
    });
    assert.equal(outsider.status, 403);

    const approved = await call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: true,
        responseVersionId: pending.data.versions[0].id,
        rowVersion: pending.data.rowVersion,
      }),
    });
    assert.equal(approved.status, 201, JSON.stringify(approved.data));
    assert.equal(approved.data.status, "PUBLISHED");

    const published = await call(null, `/api/faq/${id}`);
    assert.equal(published.status, 200);
    assert.match(published.data.response, /پاسخ کارشناسی/);

    await prisma.comment.updateMany({
      where: { userId: "user_citizen", createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } },
      data: { createdAt: new Date(Date.now() - 48 * 3600_000) },
    });
    const citizen = await login("citizen");
    const cap = await call(null, "/api/auth/captcha");
    const nums = (cap.data.question as string).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/\d+/g)!.map(Number);
    const comment = await call(citizen, `/api/faq/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({
        type: "NORMAL",
        text: "این نظر آزمایشی برای سنجش گردش نظرات است.",
        captchaId: cap.data.id,
        captchaAnswer: String(nums[0] + nums[1]),
      }),
    });
    assert.equal(comment.status, 201, JSON.stringify(comment.data));
    const decision = await call(expert, `/api/comments/${comment.data.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ action: "EXPERT_APPROVE", note: "" }),
    });
    assert.equal(decision.status, 201, JSON.stringify(decision.data));

    const history = await call(director, `/api/inquiries/${id}/history`);
    const actions = history.data.map((item: { action: string }) => item.action);
    assert.ok(actions.includes("ACCEPT"));
    assert.ok(actions.includes("APPROVE"));
    assert.ok(actions.includes("PUBLISH"));
  });
});
