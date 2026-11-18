import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, it } from "node:test";
import path from "node:path";

let child: ChildProcess | null = null;
const base = process.env.API_BASE || "http://127.0.0.1:4031";

before(async () => {
  try {
    if ((await fetch(`${base}/api/health/live`)).ok) return;
  } catch {
    /* start below */
  }
  child = spawn("node", ["dist/main.js"], {
    cwd: path.resolve("."),
    env: { ...process.env, PORT: "4031", AUTH_MODE: "mock", DISABLE_SCHEDULER: "true", SEED_ON_BOOT: "false" },
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(`${base}/api/health/live`)).ok) return;
    } catch {
      /* wait */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("راه‌اندازی سرویس برای آزمون ناموفق بود");
});

after(() => {
  child?.kill();
});

async function call(token: string | null, urlPath: string, init: RequestInit = {}, extra?: HeadersInit) {
  const headers = new Headers(init.headers);
  if (extra) new Headers(extra).forEach((value, key) => headers.set(key, value));
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(`${base}${urlPath}`, { ...init, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}

async function login(username: string): Promise<string> {
  const res = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username }) });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  return res.data.token as string;
}

async function captcha() {
  const cap = await call(null, "/api/auth/captcha");
  const question = cap.data.question as string;
  const digits = question.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/\d+/g)!.map(Number);
  return { id: cap.data.id as string, answer: String(digits[0] + digits[1]) };
}

async function version(token: string, id: string) {
  const res = await call(token, `/api/inquiries/${id}`);
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return { rowVersion: res.data.rowVersion as number, versionId: res.data.versions?.[0]?.id as string | undefined };
}

const description = "شرح آزمون فرآیند سند تحلیل که از حداقل پنجاه نویسه عبور می‌کند تا ثبت نهایی معتبر باشد.";
const answer = "پاسخ کارشناسی آزمون فرآیند با طول کافی و استناد به مقررات استخدامی آموزش و پرورش برای ارسال به مدیرکل.";

async function submittedInquiry(teacher: string, subject: string): Promise<string> {
  const code = await captcha();
  const created = await call(teacher, "/api/inquiries", {
    method: "POST",
    body: JSON.stringify({
      categoryCode: "EMPLOYMENT",
      subject,
      description,
      applicantType: "TEACHER",
      province: "تهران",
      contactEmail: "",
      captchaId: code.id,
      captchaAnswer: code.answer,
      confirmDuplicate: true,
      acknowledgeDifferent: true,
      differentReason: "پرونده آزمون فرآیند است و با پرسش‌های بانک یکی نیست.",
      status: "PUBLISHED",
    }),
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.inquiry.status, "SUBMITTED");
  return created.data.inquiry.id as string;
}

async function readyForDirector(expert: string, id: string) {
  const accepted = await call(expert, `/api/inquiries/${id}/accept`, {
    method: "POST",
    body: JSON.stringify({ rowVersion: (await version(expert, id)).rowVersion }),
  });
  assert.equal(accepted.status, 201, JSON.stringify(accepted.data));
  const draft = await call(expert, `/api/inquiries/${id}/response`, {
    method: "PUT",
    body: JSON.stringify({
      text: answer,
      references: ["آیین‌نامه نقل‌وانتقال فرهنگیان، مواد مرتبط"],
      tags: [],
      rowVersion: (await version(expert, id)).rowVersion,
    }),
  });
  assert.equal(draft.status, 200, JSON.stringify(draft.data));
  const sent = await call(expert, `/api/inquiries/${id}/submit`, {
    method: "POST",
    body: JSON.stringify({
      rowVersion: (await version(expert, id)).rowVersion,
      publishProposed: true,
      publicTitle: "انتقال آزمایشی بدون هویت",
      publicQuestion: "شرایط انتقال آزمایشی نیروی آموزشی بین مناطق طبق کدام مقرره بررسی می‌شود؟",
    }),
  });
  assert.equal(sent.status, 201, JSON.stringify(sent.data));
}

describe("RFP process over HTTP", () => {
  it("serves the flow catalog on the product path and the gateway prefix", async () => {
    // کاتالوگ از flow-runtime می‌آید (الگوی کارورزی) — هویت Gateway می‌خواهد
    const direct = await call(null, "/api/flow-catalog", {}, { "x-user-id": "4242", "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:expert" });
    assert.equal(direct.status, 200, JSON.stringify(direct.data));
    assert.equal(direct.data.data.flowKey, "lims.inquiry.lifecycle.v1");
    assert.ok(Array.isArray(direct.data.data.reviewStages));
    const prefixed = await fetch(`${base}/api/v1/legal-inquiry/flow-catalog`, {
      headers: { "x-user-id": "4242", "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:expert" },
    });
    assert.equal(prefixed.status, 200);
  });

  it("returns a case for correction, then accepts the revised version", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const id = await submittedInquiry(teacher, "بازگشت جهت اصلاح در آزمون فرآیند");
    await readyForDirector(expert, id);
    const pending = await version(director, id);
    const returned = await call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "RETURN",
        reasonCode: "NEEDS_REVISION",
        note: "منبع قانونی را با شماره ماده دقیق کن",
        rowVersion: pending.rowVersion,
      }),
    });
    assert.equal(returned.status, 201, JSON.stringify(returned.data));
    assert.equal(returned.data.status, "RETURNED");
    const again = await call(expert, `/api/inquiries/${id}/response`, {
      method: "PUT",
      body: JSON.stringify({
        text: `${answer} ماده ۱۲ همان آیین‌نامه هم به انتقال آزمایشی حاکم است و باید در پاسخ بیاید.`,
        references: ["آیین‌نامه نقل‌وانتقال فرهنگیان، ماده ۱۲"],
        tags: [],
        rowVersion: (await version(expert, id)).rowVersion,
      }),
    });
    assert.equal(again.status, 200, JSON.stringify(again.data));
    const resubmit = await call(expert, `/api/inquiries/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({
        rowVersion: (await version(expert, id)).rowVersion,
        publishProposed: false,
        publicTitle: "عنوان عمومی اصلاح‌شده",
        publicQuestion: "پرسش عمومی اصلاح‌شده که هویت متقاضی را فاش نمی‌کند و برای بانک قابل انتشار است.",
      }),
    });
    assert.equal(resubmit.status, 201, JSON.stringify(resubmit.data));
    assert.equal(resubmit.data.status, "PENDING_APPROVAL");
  });

  it("keeps a final rejection out of the public bank", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const id = await submittedInquiry(teacher, "رد نهایی نباید وارد بانک شود");
    await readyForDirector(expert, id);
    const pending = await version(director, id);
    const rejected = await call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "REJECT",
        reasonCode: "OUT_OF_SCOPE",
        note: "موضوع خارج از صلاحیت اداره کل حقوقی است",
        responseVersionId: pending.versionId,
        rowVersion: pending.rowVersion,
      }),
    });
    assert.equal(rejected.status, 201, JSON.stringify(rejected.data));
    assert.equal(rejected.data.status, "REJECTED");
    const hidden = await call(null, `/api/faq/${id}`);
    assert.equal(hidden.status, 404);
  });

  it("delivers a private answer without publishing it", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const id = await submittedInquiry(teacher, "ابلاغ خصوصی بدون انتشار در بانک");
    await readyForDirector(expert, id);
    const pending = await version(director, id);
    const closed = await call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: false,
        responseVersionId: pending.versionId,
        rowVersion: pending.rowVersion,
      }),
    });
    assert.equal(closed.status, 201, JSON.stringify(closed.data));
    assert.equal(closed.data.status, "CLOSED");
    const hidden = await call(null, `/api/faq/${id}`);
    assert.equal(hidden.status, 404);
    const owner = await call(teacher, `/api/inquiries/${id}`);
    assert.equal(owner.status, 200);
    assert.equal(owner.data.fields.responseText, "read");
  });

  it("maps a gateway role and ignores a client-supplied status", async () => {
    const me = await call(null, "/api/auth/me", {}, {
      "x-user-id": "4242",
      "x-active-role": "apps.legal-inquiry.roles.legal-inquiry:expert",
      "x-user-roles": "apps.legal-inquiry.roles.legal-inquiry:expert,roles.student",
      "x-username": "gateway-expert",
    });
    assert.equal(me.status, 200, JSON.stringify(me.data));
    assert.equal(me.data.role, "LEGAL_EXPERT");
    const auditor = await login("auditor");
    const teacher = await login("cultural");
    const id = await submittedInquiry(teacher, "نقش نظارتی حق تغییر وضعیت ندارد");
    const blocked = await call(auditor, `/api/inquiries/${id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(teacher, id)).rowVersion, status: "PUBLISHED" }),
    });
    assert.equal(blocked.status, 403);
  });
});
