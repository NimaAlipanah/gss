import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, it } from "node:test";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { buildNationalCode } from "@lims/shared";
import "../src/config";

const prisma = new PrismaClient();

let child: ChildProcess | null = null;
const base = process.env.API_BASE || "http://127.0.0.1:4031";
const description = "شرح آزمون پوشش فرآیند که از حداقل پنجاه نویسه عبور می‌کند و برای ثبت معتبر است.";
const answer = "پاسخ کارشناسی آزمون پوشش با طول کافی و استناد به مقررات استخدامی آموزش و پرورش برای ارسال به مدیرکل.";
const national = buildNationalCode("008457123");
let seq = 0;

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

after(async () => {
  child?.kill();
  await prisma.$disconnect();
});

async function call(token: string | null, urlPath: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(`${base}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: res.status, data, headers: res.headers };
}

async function login(username: string): Promise<string> {
  const res = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username }) });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  return res.data.token as string;
}

async function captcha() {
  const cap = await call(null, "/api/auth/captcha");
  assert.equal(cap.status, 200);
  const question = cap.data.question as string;
  const digits = question.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/\d+/g)!.map(Number);
  return { id: cap.data.id as string, answer: String(digits[0] + digits[1]) };
}

function subject(label: string): string {
  seq += 1;
  return `${label} ${seq} ${Date.now().toString(36)}`.slice(0, 180);
}

async function version(token: string, id: string) {
  const res = await call(token, `/api/inquiries/${id}`);
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return { rowVersion: res.data.rowVersion as number, status: res.data.status as string, fields: res.data.fields };
}

async function createInquiry(token: string, over: Record<string, unknown> = {}) {
  const code = await captcha();
  const created = await call(token, "/api/inquiries", {
    method: "POST",
    body: JSON.stringify({
      categoryCode: "EMPLOYMENT",
      subject: subject("پوشش فرآیند"),
      description,
      applicantType: "TEACHER",
      province: "تهران",
      contactEmail: "",
      captchaId: code.id,
      captchaAnswer: code.answer,
      confirmDuplicate: true,
      acknowledgeDifferent: true,
      differentReason: "پرونده آزمون پوشش است و با پرسش‌های بانک یکی نیست.",
      ...over,
    }),
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  return created.data.inquiry as { id: string; status: string; trackingCode: string };
}

async function publish(teacher: string, expert: string, director: string, label: string) {
  const inquiry = await createInquiry(teacher, { subject: subject(label) });
  const accepted = await call(expert, `/api/inquiries/${inquiry.id}/accept`, {
    method: "POST",
    body: JSON.stringify({ rowVersion: (await version(expert, inquiry.id)).rowVersion }),
  });
  assert.equal(accepted.status, 201, JSON.stringify(accepted.data));
  const draft = await call(expert, `/api/inquiries/${inquiry.id}/response`, {
    method: "PUT",
    body: JSON.stringify({
      text: answer,
      references: ["آیین‌نامه نقل‌وانتقال فرهنگیان، مواد مرتبط"],
      tags: ["انتقال"],
      rowVersion: (await version(expert, inquiry.id)).rowVersion,
    }),
  });
  assert.equal(draft.status, 200, JSON.stringify(draft.data));
  const sent = await call(expert, `/api/inquiries/${inquiry.id}/submit`, {
    method: "POST",
    body: JSON.stringify({
      rowVersion: (await version(expert, inquiry.id)).rowVersion,
      publishProposed: true,
      publicTitle: "انتقال آزمایشی بدون هویت",
      publicQuestion: "شرایط انتقال آزمایشی نیروی آموزشی بین مناطق طبق کدام مقرره بررسی می‌شود؟",
    }),
  });
  assert.equal(sent.status, 201, JSON.stringify(sent.data));
  const pending = await version(director, inquiry.id);
  const approved = await call(director, `/api/inquiries/${inquiry.id}/decision`, {
    method: "POST",
    body: JSON.stringify({
      decision: "APPROVE",
      confirmSign: true,
      publishToFaq: true,
      responseVersionId: (await call(director, `/api/inquiries/${inquiry.id}`)).data.versions[0].id,
      rowVersion: pending.rowVersion,
    }),
  });
  assert.equal(approved.status, 201, JSON.stringify(approved.data));
  assert.equal(approved.data.status, "PUBLISHED");
  return inquiry;
}

describe("process matrix over HTTP", { concurrency: 1 }, () => {
  it("rejects a bad login and a bad captcha, then ends the session", async () => {
    const empty = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({}) });
    assert.equal(empty.status, 400);
    const unknown = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username: "ab" }) });
    assert.equal(unknown.status, 401);
    const missing = await call(null, "/api/auth/login", { method: "POST", body: JSON.stringify({ username: "ghostuser" }) });
    assert.equal(missing.status, 403);
    const token = await login("cultural");
    const me = await call(token, "/api/auth/me");
    assert.equal(me.data.role, "CULTURAL");
    const bad = await captcha();
    const rejected = await call(token, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "EMPLOYMENT",
        subject: subject("کپچا غلط"),
        description,
        applicantType: "TEACHER",
        province: "تهران",
        captchaId: bad.id,
        captchaAnswer: "0",
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "آزمون کپچای نادرست برای پوشش است.",
      }),
    });
    assert.equal(rejected.status, 400, JSON.stringify(rejected.data));
    const out = await call(token, "/api/auth/logout", { method: "POST", body: "{}" });
    assert.equal(out.status, 201, JSON.stringify(out.data));
    const again = await call(token, "/api/auth/me");
    assert.equal(again.status, 401);
  });

  it("withdraws only before acceptance and keeps the case out of the bank", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const inquiry = await createInquiry(teacher);
    const stranger = await call(await login("student"), `/api/inquiries/${inquiry.id}/withdraw`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(teacher, inquiry.id)).rowVersion }),
    });
    assert.equal(stranger.status, 404);
    const early = await call(expert, `/api/inquiries/${inquiry.id}/withdraw`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(expert, inquiry.id)).rowVersion }),
    });
    assert.equal(early.status, 403);
    const gone = await call(teacher, `/api/inquiries/${inquiry.id}/withdraw`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(teacher, inquiry.id)).rowVersion }),
    });
    assert.equal(gone.status, 201, JSON.stringify(gone.data));
    assert.equal(gone.data.status, "CLOSED");
    const faq = await call(null, `/api/faq/${inquiry.id}`);
    assert.equal(faq.status, 404);
    const tracked = await call(teacher, `/api/track/${inquiry.trackingCode}`);
    assert.equal(tracked.status, 200, JSON.stringify(tracked.data));
    assert.equal(typeof tracked.data.statusLabel, "string");
    assert.ok(tracked.data.closedAt);
    const second = await createInquiry(teacher);
    await call(expert, `/api/inquiries/${second.id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(expert, second.id)).rowVersion }),
    });
    const late = await call(teacher, `/api/inquiries/${second.id}/withdraw`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(teacher, second.id)).rowVersion }),
    });
    assert.equal(late.status, 403);
  });

  it("rejects at intake, hides the draft from the auditor, and blocks another province", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const auditor = await login("auditor");
    const expert2 = await login("expert2");
    const inquiry = await createInquiry(teacher, { subject: subject("رد اولیه") });
    const hidden = await version(auditor, inquiry.id);
    assert.equal(hidden.fields.responseText, "hidden");
    const stale = await call(expert, `/api/inquiries/${inquiry.id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: hidden.rowVersion + 9 }),
    });
    assert.equal(stale.status, 409);
    const poolReject = await call(expert, `/api/inquiries/${inquiry.id}/reject`, {
      method: "POST",
      body: JSON.stringify({ reasonCode: "OUT_OF_SCOPE", note: "خارج از صلاحیت", rowVersion: (await version(expert, inquiry.id)).rowVersion }),
    });
    assert.equal(poolReject.status, 403);
    const f01 = await call(expert, "/api/inquiries/f01", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "ADMINISTRATIVE",
        subject: subject("رد اولیه کارشناس"),
        description,
        applicantType: "STAFF",
        province: "تهران",
        phone: "09121234567",
        nationalCode: national,
        personnelCode: "10001",
        contactEmail: "",
        answer,
        references: ["قانون مدیریت خدمات کشوری، مواد مرتبط"],
        confirmDuplicate: true,
      }),
    });
    assert.equal(f01.status, 201, JSON.stringify(f01.data));
    const ownedId = f01.data.inquiry.id as string;
    const missing = await call(expert, `/api/inquiries/${ownedId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reasonCode: "OUT_OF_SCOPE", note: "خارج از صلاحیت", rowVersion: (await version(expert, ownedId)).rowVersion }),
    });
    assert.equal(missing.status, 201, JSON.stringify(missing.data));
    assert.equal(missing.data.status, "REJECTED");
    const seen = await call(expert2, `/api/inquiries/${inquiry.id}`);
    assert.equal(seen.status, 404);
    const fresh = await createInquiry(teacher, { province: "تهران", subject: subject("حوزه استان") });
    const outside = await call(expert2, `/api/inquiries/${fresh.id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(teacher, fresh.id)).rowVersion }),
    });
    assert.equal(outside.status, 404);
    const history = await call(expert, `/api/inquiries/${ownedId}/history`);
    assert.equal(history.status, 200);
    assert.ok((history.data as { action: string }[]).some((row) => row.action === "REJECT_INITIAL"));
    const adminHistory = await call(await login("admin"), `/api/inquiries/${ownedId}/history`);
    assert.equal(adminHistory.data[0].actorName, null);
    assert.equal(adminHistory.data[0].note, null);
  });

  it("registers F01, blocks a bad file, and reuses an idempotency key", async () => {
    const expert = await login("expert");
    const teacher = await login("cultural");
    const f01 = await call(expert, "/api/inquiries/f01", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "ADMINISTRATIVE",
        subject: subject("ثبت کارشناس"),
        description,
        applicantType: "STAFF",
        province: "تهران",
        phone: "09121234567",
        nationalCode: national,
        personnelCode: "10001",
        contactEmail: "",
        answer,
        references: ["قانون مدیریت خدمات کشوری، مواد مرتبط"],
        tags: ["اداری"],
        confirmDuplicate: true,
      }),
    });
    assert.equal(f01.status, 201, JSON.stringify(f01.data));
    assert.equal(f01.data.inquiry.status, "SUBMITTED");
    assert.equal(f01.data.inquiry.assignedExpertId, "user_expert");
    const teacherF01 = await call(teacher, "/api/inquiries/f01", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "OTHER",
        subject: subject("ثبت غیرمجاز"),
        description,
        applicantType: "TEACHER",
        province: "تهران",
        phone: "09121234567",
        nationalCode: buildNationalCode("123450009"),
        answer,
        references: [],
      }),
    });
    assert.equal(teacherF01.status, 403);

    const code = await captcha();
    const form = new FormData();
    form.append(
      "payload",
      JSON.stringify({
        categoryCode: "OTHER",
        subject: subject("پیوست بد"),
        description,
        applicantType: "TEACHER",
        province: "تهران",
        captchaId: code.id,
        captchaAnswer: code.answer,
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "آزمون پیوست نامعتبر است و با بانک یکی نیست.",
      }),
    );
    form.append("files", new Blob(["hello"]), "note.txt");
    const badFile = await call(teacher, "/api/inquiries", { method: "POST", body: form });
    assert.equal(badFile.status, 400, JSON.stringify(badFile.data));
    assert.equal(badFile.data.code, "FILE");

    const malwareCode = await captcha();
    const malware = new FormData();
    malware.append(
      "payload",
      JSON.stringify({
        categoryCode: "OTHER",
        subject: subject("پیوست آلوده"),
        description,
        applicantType: "TEACHER",
        province: "تهران",
        captchaId: malwareCode.id,
        captchaAnswer: malwareCode.answer,
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "آزمون پویشگر بدافزار است و با بانک یکی نیست.",
      }),
    );
    malware.append("files", new Blob([Buffer.from("%PDF-1.4\n%%EOF")]), "eicar.pdf");
    const infected = await call(teacher, "/api/inquiries", { method: "POST", body: malware });
    assert.equal(infected.status, 400, JSON.stringify(infected.data));
    assert.equal(infected.data.code, "MALWARE");

    const onceCode = await captcha();
    const body = {
      categoryCode: "OTHER",
      subject: subject("کلید تکرار"),
      description,
      applicantType: "TEACHER",
      province: "تهران",
      captchaId: onceCode.id,
      captchaAnswer: onceCode.answer,
      confirmDuplicate: true,
      acknowledgeDifferent: true,
      differentReason: "آزمون کلید تکرار است و با بانک یکی نیست.",
    };
    const key = `cov-${Date.now()}`;
    const first = await call(teacher, "/api/inquiries", {
      method: "POST",
      headers: { "idempotency-key": key },
      body: JSON.stringify(body),
    });
    assert.equal(first.status, 201, JSON.stringify(first.data));
    const again = await captcha();
    const second = await call(teacher, "/api/inquiries", {
      method: "POST",
      headers: { "idempotency-key": key },
      body: JSON.stringify({ ...body, captchaId: again.id, captchaAnswer: again.answer }),
    });
    assert.equal(second.data.inquiry.id, first.data.inquiry.id);
  });

  it("warns on a duplicate subject and a copied published question", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const sameSubject = subject("تکرار هفت‌روزه");
    await createInquiry(teacher, { subject: sameSubject });
    const dupCode = await captcha();
    const dup = await call(teacher, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "EMPLOYMENT",
        subject: sameSubject,
        description,
        applicantType: "TEACHER",
        province: "تهران",
        captchaId: dupCode.id,
        captchaAnswer: dupCode.answer,
        confirmDuplicate: false,
        acknowledgeDifferent: true,
        differentReason: "باید پیش از ثبت مشابه هشدار بدهد.",
      }),
    });
    assert.equal(dup.status, 409, JSON.stringify(dup.data));
    assert.equal(dup.data.code, "DUPLICATE_WARNING");

    const published = await publish(teacher, expert, director, "منبع شباهت");
    const faq = await call(null, `/api/faq/${published.id}`);
    assert.equal(faq.status, 200);
    const similar = await call(null, `/api/faq/similar?text=${encodeURIComponent(published.id)}`);
    assert.equal(similar.status, 200);
    const copyCode = await captcha();
    const copy = await call(teacher, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "EMPLOYMENT",
        subject: "انتقال آزمایشی بدون هویت",
        description: "شرایط انتقال آزمایشی نیروی آموزشی بین مناطق طبق کدام مقرره بررسی می‌شود؟",
        applicantType: "TEACHER",
        province: "تهران",
        captchaId: copyCode.id,
        captchaAnswer: copyCode.answer,
        confirmDuplicate: true,
        acknowledgeDifferent: false,
      }),
    });
    assert.equal(copy.status, 409, JSON.stringify(copy.data));
    assert.equal(copy.data.code, "SIMILAR_BLOCK");
  });

  it("refers inside the flag, then unpublishes, republishes, and archives", async () => {
    const admin = await login("admin");
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const before = await call(admin, "/api/admin/settings");
    assert.equal(before.status, 200);
    assert.equal(before.data.expertToExpert, false);
    const inquiry = await createInquiry(teacher, { subject: subject("ارجاع") });
    await call(expert, `/api/inquiries/${inquiry.id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(expert, inquiry.id)).rowVersion }),
    });
    const blocked = await call(expert, `/api/inquiries/${inquiry.id}/refer`, {
      method: "POST",
      body: JSON.stringify({
        toExpertId: "user_expert2",
        note: "ارجاع آزمایشی پیش از روشن شدن مجوز",
        rowVersion: (await version(expert, inquiry.id)).rowVersion,
      }),
    });
    assert.equal(blocked.status, 403);
    const enabled = await call(admin, "/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({ expertToExpert: true }),
    });
    assert.equal(enabled.status, 200, JSON.stringify(enabled.data));
    try {
      const scope = await call(expert, `/api/inquiries/${inquiry.id}/refer`, {
        method: "POST",
        body: JSON.stringify({
          toExpertId: "user_expert2",
          note: "ارجاع به کارشناس خارج از استان پرونده",
          rowVersion: (await version(expert, inquiry.id)).rowVersion,
        }),
      });
      assert.equal(scope.status, 400, JSON.stringify(scope.data));
      assert.equal(scope.data.code, "SCOPE");
      const promoted = await call(admin, "/api/admin/users/user_auditor", {
        method: "PUT",
        body: JSON.stringify({ role: "LEGAL_EXPERT", scope: "NATIONAL", active: true }),
      });
      assert.equal(promoted.status, 200, JSON.stringify(promoted.data));
      try {
        const moved = await call(expert, `/api/inquiries/${inquiry.id}/refer`, {
          method: "POST",
          body: JSON.stringify({
            toExpertId: "user_auditor",
            note: "ارجاع به کارشناس ملی دوم برای پوشش",
            rowVersion: (await version(expert, inquiry.id)).rowVersion,
          }),
        });
        assert.equal(moved.status, 201, JSON.stringify(moved.data));
        assert.equal(moved.data.status, "IN_REVIEW");
        assert.equal(moved.data.assignedExpertId, "user_auditor");
      } finally {
        const restoredUser = await call(admin, "/api/admin/users/user_auditor", {
          method: "PUT",
          body: JSON.stringify({ role: "AUDITOR", scope: "NATIONAL", province: null, active: true }),
        });
        assert.equal(restoredUser.status, 200, JSON.stringify(restoredUser.data));
      }
    } finally {
      const restored = await call(admin, "/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ expertToExpert: false }),
      });
      assert.equal(restored.data.expertToExpert, false);
    }

    const published = await publish(teacher, expert, director, "خروج از انتشار");
    const removed = await call(director, `/api/inquiries/${published.id}/unpublish`, {
      method: "POST",
      body: JSON.stringify({
        reasonCode: "LAW_CHANGED",
        note: "مقرره عوض شد و پاسخ باید از بانک خارج شود",
        rowVersion: (await version(director, published.id)).rowVersion,
      }),
    });
    assert.equal(removed.status, 201, JSON.stringify(removed.data));
    assert.equal(removed.data.status, "UNPUBLISHED");
    assert.equal((await call(null, `/api/faq/${published.id}`)).status, 404);
    const back = await call(director, `/api/inquiries/${published.id}/republish`, {
      method: "POST",
      body: JSON.stringify({
        note: "مقرره دوباره برقرار شد و پاسخ برمی‌گردد",
        rowVersion: (await version(director, published.id)).rowVersion,
      }),
    });
    assert.equal(back.status, 201, JSON.stringify(back.data));
    assert.equal(back.data.status, "PUBLISHED");
    assert.equal((await call(null, `/api/faq/${published.id}`)).status, 200);
    const used = await call(expert, `/api/faq/${published.id}/use`, { method: "POST", body: "{}" });
    assert.equal(used.status, 201, JSON.stringify(used.data));
    assert.ok(used.data.usageCount >= 1);
    const archived = await call(director, `/api/inquiries/${published.id}/archive`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(director, published.id)).rowVersion }),
    });
    assert.equal(archived.status, 201, JSON.stringify(archived.data));
    assert.equal(archived.data.archived, true);
    assert.equal((await version(director, published.id)).status, "PUBLISHED");

    const replaced = await publish(teacher, expert, director, "جایگزین شده");
    const superseded = await call(director, `/api/inquiries/${replaced.id}/unpublish`, {
      method: "POST",
      body: JSON.stringify({
        reasonCode: "SUPERSEDED",
        note: "پاسخ جدید جایگزین این پاسخ شده است",
        rowVersion: (await version(director, replaced.id)).rowVersion,
      }),
    });
    assert.equal(superseded.status, 201, JSON.stringify(superseded.data));
    const denied = await call(director, `/api/inquiries/${replaced.id}/republish`, {
      method: "POST",
      body: JSON.stringify({
        note: "پاسخ جایگزین نباید به بانک برگردد",
        rowVersion: (await version(director, replaced.id)).rowVersion,
      }),
    });
    assert.equal(denied.status, 409, JSON.stringify(denied.data));
    assert.equal(denied.data.code, "SUPERSEDED");
  });

  it("holds publication when the signature probe fails once", async () => {
    const admin = await login("admin");
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const inquiry = await createInquiry(teacher, { subject: subject("امضای ناموفق") });
    await call(expert, `/api/inquiries/${inquiry.id}/accept`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await version(expert, inquiry.id)).rowVersion }),
    });
    await call(expert, `/api/inquiries/${inquiry.id}/response`, {
      method: "PUT",
      body: JSON.stringify({
        text: answer,
        references: ["آیین‌نامه نقل‌وانتقال فرهنگیان، مواد مرتبط"],
        tags: [],
        rowVersion: (await version(expert, inquiry.id)).rowVersion,
      }),
    });
    await call(expert, `/api/inquiries/${inquiry.id}/submit`, {
      method: "POST",
      body: JSON.stringify({
        rowVersion: (await version(expert, inquiry.id)).rowVersion,
        publishProposed: false,
      }),
    });
    await call(admin, "/api/admin/settings", { method: "PUT", body: JSON.stringify({ signatureFailNext: true }) });
    try {
      const pending = await call(director, `/api/inquiries/${inquiry.id}`);
      const failed = await call(director, `/api/inquiries/${inquiry.id}/decision`, {
        method: "POST",
        body: JSON.stringify({
          decision: "APPROVE",
          confirmSign: true,
          publishToFaq: false,
          responseVersionId: pending.data.versions[0].id,
          rowVersion: pending.data.rowVersion,
        }),
      });
      assert.equal(failed.status, 503, JSON.stringify(failed.data));
      assert.equal((await version(director, inquiry.id)).status, "PENDING_APPROVAL");
      const retry = await call(director, `/api/inquiries/${inquiry.id}/decision`, {
        method: "POST",
        body: JSON.stringify({
          decision: "APPROVE",
          confirmSign: true,
          publishToFaq: false,
          responseVersionId: pending.data.versions[0].id,
          rowVersion: (await version(director, inquiry.id)).rowVersion,
        }),
      });
      assert.equal(retry.status, 201, JSON.stringify(retry.data));
      assert.equal(retry.data.status, "CLOSED");
    } finally {
      await call(admin, "/api/admin/settings", { method: "PUT", body: JSON.stringify({ signatureFailNext: false }) });
    }
  });

  it("moderates comments on both levels and records a rating", async () => {
    await prisma.comment.updateMany({
      where: { userId: "user_citizen", createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } },
      data: { createdAt: new Date(Date.now() - 48 * 3600_000) },
    });
    const teacher = await login("cultural");
    const citizen = await login("citizen");
    const student = await login("student");
    const expert = await login("expert");
    const director = await login("director");
    const published = await publish(teacher, expert, director, "نظر و امتیاز");
    const bad = await captcha();
    const banned = await call(citizen, `/api/faq/${published.id}/comments`, {
      method: "POST",
      body: JSON.stringify({ type: "NORMAL", text: "این پاسخ فحش دارد", captchaId: bad.id, captchaAnswer: bad.answer }),
    });
    assert.equal(banned.status, 400);
    const closed = await createInquiry(teacher);
    const offCode = await captcha();
    const offBank = await call(citizen, `/api/faq/${closed.id}/comments`, {
      method: "POST",
      body: JSON.stringify({
        type: "NORMAL",
        text: "این نظر نباید روی پرونده باز ثبت شود.",
        captchaId: offCode.id,
        captchaAnswer: offCode.answer,
      }),
    });
    assert.equal(offBank.status, 400);
    assert.equal(offBank.data.code, "COMMENT");

    const firstCode = await captcha();
    const rejected = await call(citizen, `/api/faq/${published.id}/comments`, {
      method: "POST",
      body: JSON.stringify({
        type: "NORMAL",
        text: "این نظر آزمایشی برای رد کارشناس نوشته شده است.",
        captchaId: firstCode.id,
        captchaAnswer: firstCode.answer,
      }),
    });
    assert.equal(rejected.status, 201, JSON.stringify(rejected.data));
    assert.equal(rejected.data.status, "PENDING_EXPERT");
    const inbox = await call(expert, "/api/comments/inbox");
    assert.equal(inbox.status, 200);
    assert.ok((inbox.data as { id: string }[]).some((row) => row.id === rejected.data.id));
    const teacherInbox = await call(teacher, "/api/comments/inbox");
    assert.equal(teacherInbox.status, 403);
    const decision = await call(expert, `/api/comments/${rejected.data.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ action: "EXPERT_REJECT", note: "مغایر با شئون اداری است" }),
    });
    assert.equal(decision.status, 201, JSON.stringify(decision.data));
    assert.equal(decision.data.status, "REJECTED");

    const errorCode = await captcha();
    const report = await call(citizen, `/api/faq/${published.id}/comments`, {
      method: "POST",
      body: JSON.stringify({
        type: "ERROR_REPORT",
        text: "به نظر می‌رسد یک مقرره در این پاسخ جا افتاده است.",
        captchaId: errorCode.id,
        captchaAnswer: errorCode.answer,
      }),
    });
    assert.equal(report.status, 201, JSON.stringify(report.data));
    const suggestion = await call(expert, `/api/comments/${report.data.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ action: "SUGGEST_UNPUBLISH", note: "پیشنهاد بررسی خروج از انتشار" }),
    });
    assert.equal(suggestion.status, 201, JSON.stringify(suggestion.data));
    assert.equal(suggestion.data.status, "PENDING_EXPERT");
    const referred = await call(expert, `/api/comments/${report.data.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ action: "REFER" }),
    });
    assert.equal(referred.data.status, "PENDING_MANAGER");
    const approved = await call(director, `/api/comments/${report.data.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ action: "MANAGER_APPROVE", expertReply: "مقرره تکمیلی در نسخه بعدی می‌آید." }),
    });
    assert.equal(approved.data.status, "APPROVED");
    const visible = await call(null, `/api/faq/${published.id}/comments`);
    assert.equal(visible.status, 200);
    assert.equal((visible.data as { id: string }[]).some((row) => row.id === report.data.id), true);
    assert.equal((visible.data as { id: string }[]).some((row) => row.id === rejected.data.id), false);
    const mine = await call(citizen, "/api/comments/mine");
    assert.ok((mine.data as { id: string }[]).some((row) => row.id === report.data.id));

    const rate = await call(student, `/api/faq/${published.id}/ratings`, {
      method: "POST",
      body: JSON.stringify({ helpful: true }),
    });
    assert.equal(rate.status, 201, JSON.stringify(rate.data));
    assert.equal(rate.data.helpful, true);
    const staffRate = await call(expert, `/api/faq/${published.id}/ratings`, {
      method: "POST",
      body: JSON.stringify({ helpful: false }),
    });
    assert.equal(staffRate.status, 403);
    const missingVote = await call(student, `/api/faq/${published.id}/ratings`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    assert.equal(missingVote.status, 400);
  });

  it("serves the applicant dashboard, staff reports, categories, and the audit chain", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const admin = await login("admin");
    const dash = await call(teacher, "/api/dashboard");
    assert.equal(dash.status, 200);
    assert.equal(typeof dash.data.mine.total, "number");
    const directorDash = await call(director, "/api/dashboard");
    assert.equal(typeof directorDash.data.kpis.active, "number");
    const denied = await call(teacher, "/api/reports/G1");
    assert.equal(denied.status, 403);
    const report = await call(director, "/api/reports/G1");
    assert.equal(report.status, 200, JSON.stringify(report.data));
    const unknownReport = await call(director, "/api/reports/NOPE");
    assert.notEqual(unknownReport.status, 200);
    const exported = await fetch(`${base}/api/reports/G1/export?format=csv`, {
      headers: { authorization: `Bearer ${director}` },
    });
    assert.equal(exported.status, 200);
    assert.match(exported.headers.get("content-type") ?? "", /csv|text/);
    assert.ok((await exported.text()).length > 10);
    const ready = await call(null, "/api/health/ready");
    assert.equal(ready.status, 200);
    const chain = await call(admin, "/api/admin/audit/verify");
    assert.equal(chain.status, 200);
    assert.equal(typeof chain.data.ok, "boolean");
    const teacherAudit = await call(teacher, "/api/audit-logs");
    assert.equal(teacherAudit.status, 403);
    const logs = await call(admin, "/api/audit-logs");
    assert.equal(logs.status, 200);
    assert.ok(logs.data.total >= 1);
    const probe = await call(admin, "/api/admin/outbox/probe", {
      method: "POST",
      body: JSON.stringify({ rollback: true }),
    });
    assert.equal(probe.status, 201, JSON.stringify(probe.data));
    assert.equal(probe.data.rolledBack, true);

    const rootDelete = await call(expert, "/api/categories/cat_employment/delete", { method: "POST", body: "{}" });
    assert.equal(rootDelete.status, 400);
    const created = await call(expert, "/api/categories", {
      method: "POST",
      body: JSON.stringify({ name: `زیرپوشش ${Date.now().toString(36)}`, parentId: "cat_employment", sortOrder: 9 }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const tree = await call(expert, "/api/categories");
    assert.ok((tree.data as { id: string }[]).some((row) => row.id === created.data.id));
    const moved = await call(expert, `/api/categories/${created.data.id}`, {
      method: "PUT",
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(moved.status, 200);
    const removed = await call(expert, `/api/categories/${created.data.id}/delete`, { method: "POST", body: "{}" });
    assert.equal(removed.status, 201, JSON.stringify(removed.data));
    assert.equal((await call(director, "/api/categories", { method: "POST", body: JSON.stringify({ name: "ممنوع" }) })).status, 403);

    const notes = await call(expert, "/api/notifications");
    assert.equal(notes.status, 200);
    assert.ok(Array.isArray(notes.data.items));
    if (notes.data.items[0]) {
      const read = await call(expert, `/api/notifications/${notes.data.items[0].id}/read`, { method: "POST", body: "{}" });
      assert.equal(read.status, 201);
    }
    const all = await call(expert, "/api/notifications/read-all", { method: "POST", body: "{}" });
    assert.equal(all.status, 201);
    const pargarDenied = await call(null, "/api/integrations/pargar/inbound", {
      method: "POST",
      body: JSON.stringify({ letterNo: "X", subject: "نامه آزمایشی پوشش", description, apiKey: "wrong" }),
    });
    assert.equal(pargarDenied.status, 401);
    const letterNo = `COV-${Date.now()}`;
    const inbound = await call(null, "/api/integrations/pargar/inbound", {
      method: "POST",
      body: JSON.stringify({
        letterNo,
        subject: subject("نامه پرگار"),
        description,
        province: "تهران",
        apiKey: "dev-pargar-key",
      }),
    });
    assert.equal(inbound.status, 201, JSON.stringify(inbound.data));
    assert.equal(inbound.data.duplicate, false);
    const repeat = await call(null, "/api/integrations/pargar/inbound", {
      method: "POST",
      body: JSON.stringify({ letterNo, subject: subject("نامه تکراری"), description, apiKey: "dev-pargar-key" }),
    });
    assert.equal(repeat.data.duplicate, true);
    assert.equal(repeat.data.inquiryId, inbound.data.inquiryId);
  });
});
