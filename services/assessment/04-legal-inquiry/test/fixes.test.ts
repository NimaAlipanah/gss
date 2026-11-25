import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { after, before, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import "../src/config";

const base = process.env.API_BASE || "http://127.0.0.1:4031";
const prisma = new PrismaClient();
let child: ChildProcess | null = null;
let ssoChild: ChildProcess | null = null;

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
  ssoChild?.kill();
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
  return { status: res.status, data, text };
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

async function versionOf(token: string, id: string): Promise<{ rowVersion: number; versionId?: string; trackingCode: string; response?: string }> {
  const res = await call(token, `/api/inquiries/${id}`);
  assert.equal(res.status, 200, JSON.stringify(res.data));
  const body = res.data as {
    rowVersion: number;
    trackingCode: string;
    versions: { id: string; text: string }[];
  };
  return { rowVersion: body.rowVersion, versionId: body.versions[0]?.id, trackingCode: body.trackingCode, response: body.versions[0]?.text };
}

const PUBLIC_TITLE = "پرسش عمومی بدون هویت";
const PUBLIC_QUESTION = "این متن بازنویسی‌شده است و هیچ نام، تلفن یا کد ملی‌ای در آن نیست و فقط حکم کلی مقرره را می‌پرسد.";

async function openCase(teacher: string, expert: string, subject: string) {
  const cap = await captcha();
  const created = await call(teacher, "/api/inquiries", {
    method: "POST",
    body: JSON.stringify({
      categoryCode: "EMPLOYMENT",
      subject,
      description: "شرح آزمون اصلاح انتشار. این متن متعلق به متقاضی است و نباید در بانک عمومی یا پیگیری ناشناس دیده شود و از پنجاه نویسه بیشتر است.",
      applicantType: "TEACHER",
      province: "تهران",
      contactEmail: "",
      captchaId: cap.id,
      captchaAnswer: cap.answer,
      confirmDuplicate: true,
      acknowledgeDifferent: true,
      differentReason: "این پرسش آزمون است و با نمونه‌های بانک یکی نیست.",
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
      text: "پاسخ کارشناسی آزمون با طول کافی برای ابلاغ به متقاضی و استناد به مقرره استخدامی آموزش و پرورش.",
      references: ["آیین‌نامه نمونه برای آزمون انتشار"],
      tags: [],
      rowVersion: (await versionOf(expert, id)).rowVersion,
    }),
  });
  assert.equal(draft.status, 200, JSON.stringify(draft.data));
  return id;
}

async function submitPublic(expert: string, id: string, pub: { publishProposed: boolean; publicTitle: string; publicQuestion: string }) {
  return call(expert, `/api/inquiries/${id}/submit`, {
    method: "POST",
    body: JSON.stringify({ rowVersion: (await versionOf(expert, id)).rowVersion, ...pub }),
  });
}

describe("priority fixes", { concurrency: 1 }, () => {
  it("records reassignment and release before the applicant withdraws", async () => {
    const teacher = await login("cultural");
    const student = await login("student");
    const expert = await login("expert");
    const director = await login("director");
    const cap = await captcha();
    const created = await call(teacher, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "EMPLOYMENT",
        subject: `ارجاع و انصراف ${Date.now().toString(36)}`,
        description: "شرح آزمون ارجاع و آزادسازی و انصراف که از حداقل پنجاه نویسه عبور می‌کند تا ثبت معتبر باشد.",
        applicantType: "TEACHER",
        province: "تهران",
        contactEmail: "",
        captchaId: cap.id,
        captchaAnswer: cap.answer,
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "این پرونده آزمون ارجاع است و با نمونه‌های بانک یکی نیست.",
      }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const id = (created.data as { inquiry: { id: string } }).inquiry.id;
    const reason = "این توضیح برای آزمون مسیر بازگشت به صف است.";
    const action = async (token: string, name: string, payload: Record<string, unknown> = {}) => {
      const { rowVersion } = await versionOf(director, id);
      return call(token, `/api/inquiries/${id}/${name}`, {
        method: "POST", body: JSON.stringify({ rowVersion, ...payload }),
      });
    };
    assert.equal((await action(director, "reassign", { toExpertId: "user_expert", note: reason })).status, 201);
    assert.equal((await action(expert, "release", { reason })).status, 201);
    const history = await call(director, `/api/inquiries/${id}/history`);
    const actions = (history.data as { action: string }[]).map((item) => item.action);
    assert.ok(actions.includes("REASSIGN"), JSON.stringify(actions));
    assert.ok(actions.includes("RELEASE"), JSON.stringify(actions));
    assert.equal((await action(student, "withdraw")).status, 404);
    assert.equal((await action(teacher, "withdraw")).status, 201);
    const closed = await call(teacher, `/api/inquiries/${id}`);
    assert.equal((closed.data as { closeReason: string }).closeReason, "WITHDRAWN");
  });

  it("preserves saved publication fields on partial edits and validates them before approval", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const id = await openCase(teacher, expert, "آزمون ذخیره و اعتبارسنجی متن عمومی پاسخ");
    const response = "پاسخ کامل کارشناسی با استناد به مقررات و با طول کافی برای ثبت و بررسی مجدد توسط مدیرکل.";
    const references = ["آیین‌نامه نمونه برای آزمون انتشار"];
    async function save(fields: Record<string, unknown>) {
      const { rowVersion } = await versionOf(expert, id);
      const result = await call(expert, `/api/inquiries/${id}/response`, {
        method: "PUT",
        body: JSON.stringify({ rowVersion, text: response, references, ...fields }),
      });
      assert.equal(result.status, 200, JSON.stringify(result.data));
    }
    await save({ publishProposed: true, publicTitle: PUBLIC_TITLE, publicQuestion: PUBLIC_QUESTION });
    await save({ publishProposed: false });
    const saved = await call(expert, `/api/inquiries/${id}`);
    assert.equal((saved.data as Record<string, unknown>).publishProposed, false);
    assert.equal((saved.data as Record<string, unknown>).publicTitle, PUBLIC_TITLE);

    await save({ publicQuestion: `${PUBLIC_QUESTION} تماس ۰۹۱۲۳۴۵۶۷۸۹` });
    const form = new FormData();
    form.append("files", new Blob(["%PDF-1.4\nمستند آزمون"], { type: "application/pdf" }), "source.pdf");
    const upload = await fetch(`${base}/api/inquiries/${id}/files`, {
      method: "POST",
      headers: { authorization: `Bearer ${expert}`, "if-match": String((await versionOf(expert, id)).rowVersion) },
      body: form,
    });
    assert.equal(upload.status, 201, await upload.text());
    const file = await prisma.attachment.findFirstOrThrow({ where: { response: { inquiryId: id } } });
    assert.equal((await call(teacher, `/api/files/${file.id}`)).status, 404);
    const submitted = await submitPublic(expert, id, { publishProposed: false, publicTitle: "", publicQuestion: "" });
    assert.equal(submitted.status, 201, JSON.stringify(submitted.data));
    const pending = await versionOf(director, id);
    const approve = (publishToFaq: boolean) => call(director, `/api/inquiries/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision: "APPROVE", confirmSign: true, publishToFaq, responseVersionId: pending.versionId, rowVersion: pending.rowVersion }),
    });
    assert.equal((await approve(true)).status, 400);
    assert.equal((await approve(false)).status, 201);
    assert.equal((await call(teacher, `/api/files/${file.id}`)).status, 200);
    assert.equal((await call(null, `/api/public/files/${file.id}`)).status, 404);
  });

  it("publishes only when the director asks, and keeps S9 out of the FAQ", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");

    const publishedId = await openCase(teacher, expert, "آزمون انتشار در بانک پرسش‌ها");
    const submitted = await submitPublic(expert, publishedId, { publishProposed: true, publicTitle: PUBLIC_TITLE, publicQuestion: PUBLIC_QUESTION });
    assert.equal(submitted.status, 201, JSON.stringify(submitted.data));
    const pending = await versionOf(director, publishedId);
    const stale = await call(director, `/api/inquiries/${publishedId}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: true,
        responseVersionId: "stale-version",
        rowVersion: pending.rowVersion,
      }),
    });
    assert.equal(stale.status, 409);
    const approved = await call(director, `/api/inquiries/${publishedId}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: true,
        responseVersionId: pending.versionId,
        rowVersion: pending.rowVersion,
      }),
    });
    assert.equal(approved.status, 201, JSON.stringify(approved.data));
    assert.equal((approved.data as { status: string }).status, "PUBLISHED");
    const seen = await versionOf(teacher, publishedId);
    assert.match(seen.response || "", /پاسخ کارشناسی/);

    const faq = await call(null, `/api/faq/${publishedId}`);
    assert.equal(faq.status, 200);
    const faqJson = faq.data as Record<string, unknown>;
    assert.equal("description" in faqJson, false);
    assert.equal("province" in faqJson, false);
    assert.equal("trackingCode" in faqJson, false);
    assert.equal(JSON.stringify(faqJson).includes("شرح آزمون اصلاح انتشار"), false);
    assert.equal(faqJson.title, PUBLIC_TITLE);

    const closedId = await openCase(teacher, expert, "آزمون ابلاغ بدون انتشار");
    const submittedClosed = await submitPublic(expert, closedId, { publishProposed: false, publicTitle: "", publicQuestion: "" });
    assert.equal(submittedClosed.status, 201, JSON.stringify(submittedClosed.data));
    const waiting = await versionOf(director, closedId);
    const closed = await call(director, `/api/inquiries/${closedId}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmSign: true,
        publishToFaq: false,
        responseVersionId: waiting.versionId,
        rowVersion: waiting.rowVersion,
      }),
    });
    assert.equal(closed.status, 201, JSON.stringify(closed.data));
    assert.equal((closed.data as { status: string }).status, "CLOSED");
    const delivered = await versionOf(teacher, closedId);
    assert.match(delivered.response || "", /پاسخ کارشناسی/);
    const hidden = await call(null, `/api/faq/${closedId}`);
    assert.equal(hidden.status, 404);
    const list = await call(null, "/api/faq?pageSize=50");
    const ids = ((list.data as { items: { id: string }[] }).items || []).map((item) => item.id);
    assert.equal(ids.includes(closedId), false);

    const piiId = await openCase(teacher, expert, "آزمون رد متن عمومی دارای تلفن");
    const pii = await submitPublic(expert, piiId, {
      publishProposed: true,
      publicTitle: PUBLIC_TITLE,
      publicQuestion: `${PUBLIC_QUESTION} تماس ۰۹۱۲۳۴۵۶۷۸۹`,
    });
    assert.equal(pii.status, 400);

    const anon = await call(null, `/api/track/${delivered.trackingCode}`);
    assert.equal(anon.status, 401);
    const student = await login("student");
    const foreign = await call(student, `/api/track/${delivered.trackingCode}`);
    assert.equal(foreign.status, 404);

    const vote = await call(teacher, `/api/faq/${publishedId}/ratings`, {
      method: "POST", body: JSON.stringify({ helpful: true }),
    });
    assert.equal(vote.status, 201);
    assert.deepEqual(vote.data, { helpful: true, helpfulCount: 1, unhelpfulCount: 0 });

    const responseId = (await versionOf(director, publishedId)).versionId!;
    const dir = process.env.UPLOAD_DIR || path.join(process.cwd(), "data", "uploads");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "pub-answer.txt"), "public");
    writeFileSync(path.join(dir, "secret-applicant.txt"), "secret");
    const answerFile = await prisma.attachment.create({
      data: {
        ownerType: "RESPONSE",
        responseId,
        fileName: "answer.txt",
        fileType: "text/plain",
        fileSize: 6,
        storageKey: "pub-answer.txt",
        sha256: "abc",
        scanStatus: "CLEAN",
        uploadedById: "user_expert",
      },
    });
    const secretFile = await prisma.attachment.create({
      data: {
        ownerType: "INQUIRY",
        inquiryId: publishedId,
        fileName: "secret.txt",
        fileType: "text/plain",
        fileSize: 6,
        storageKey: "secret-applicant.txt",
        sha256: "def",
        scanStatus: "CLEAN",
        uploadedById: "user_teacher",
      },
    });
    const pubFile = await fetch(`${base}/api/public/files/${answerFile.id}`);
    assert.equal(pubFile.status, 200);
    const secret = await fetch(`${base}/api/public/files/${secretFile.id}`);
    assert.equal(secret.status, 404);
    const faqAgain = await call(null, `/api/faq/${publishedId}`);
    assert.equal(JSON.stringify(faqAgain.data).includes(secretFile.id), false);

    const publishedVersion = await versionOf(director, publishedId);
    const unpublish = (token: string, rowVersion: number) => call(token, `/api/inquiries/${publishedId}/unpublish`, {
      method: "POST",
      body: JSON.stringify({ rowVersion, reasonCode: "LAW_CHANGED", note: "مقرره مبنای پاسخ در آزمون تغییر کرده است." }),
    });
    assert.equal((await unpublish(expert, publishedVersion.rowVersion)).status, 403);
    assert.equal((await unpublish(director, publishedVersion.rowVersion)).status, 201);
    assert.equal((await call(null, `/api/faq/${publishedId}`)).status, 404);
    const republished = await call(director, `/api/inquiries/${publishedId}/republish`, {
      method: "POST",
      body: JSON.stringify({ rowVersion: (await versionOf(director, publishedId)).rowVersion, note: "انتشار دوباره پس از بررسی مقرره انجام شد." }),
    });
    assert.equal(republished.status, 201);
    assert.equal((await call(null, `/api/faq/${publishedId}`)).status, 200);
  });

  it("expires and reminds without overwriting an approval", async () => {
    const teacher = await login("cultural");
    const expert = await login("expert");
    const director = await login("director");
    const admin = await login("admin");

    const overdue = await openCase(teacher, expert, "آزمون انقضای گام مدیرکل");
    await submitPublic(expert, overdue, { publishProposed: false, publicTitle: "", publicQuestion: "" });
    await prisma.inquiry.update({ where: { id: overdue }, data: { createdAt: new Date(Date.now() - 40 * 86400_000) } });
    const expired = await call(admin, "/api/admin/sla/tick", { method: "POST", body: JSON.stringify({}) });
    assert.equal(expired.status, 201, JSON.stringify(expired.data));
    const expiredRow = await prisma.inquiry.findUnique({ where: { id: overdue } });
    assert.equal(expiredRow?.status, "EXPIRED");
    assert.equal(expiredRow?.expiredStage, "DG");

    const poolCap = await captcha();
    const pool = await call(teacher, "/api/inquiries", {
      method: "POST",
      body: JSON.stringify({
        categoryCode: "ADMINISTRATIVE",
        subject: "آزمون یادآوری صف بدون کارشناس",
        description: "این پرونده در صف مانده تا یادآوری مهلت برای کارشناسان واجد شرایط و مدیرکل ساخته شود و از پنجاه نویسه گذشته است.",
        applicantType: "TEACHER",
        province: "تهران",
        contactEmail: "",
        captchaId: poolCap.id,
        captchaAnswer: poolCap.answer,
        confirmDuplicate: true,
        acknowledgeDifferent: true,
        differentReason: "یادآوری آزمون است و تکراری نیست.",
      }),
    });
    assert.equal(pool.status, 201, JSON.stringify(pool.data));
    const poolId = (pool.data as { inquiry: { id: string } }).inquiry.id;
    await prisma.inquiry.update({ where: { id: poolId }, data: { stepDueAt: new Date(Date.now() - 3600_000), remindersSent: 0 } });
    await call(admin, "/api/admin/sla/tick", { method: "POST", body: "{}" });
    const reminded = await prisma.notification.count({ where: { inquiryId: poolId, eventCode: "SLA_REMINDER" } });
    assert.ok(reminded > 0);

    const third = await openCase(teacher, expert, "آزمون یادآور سوم");
    await prisma.inquiry.update({
      where: { id: third },
      data: { stepDueAt: new Date(Date.now() - 5 * 86400_000), remindersSent: 2, status: "IN_REVIEW" },
    });
    await call(admin, "/api/admin/sla/tick", { method: "POST", body: "{}" });
    const escalated = await prisma.notification.count({ where: { inquiryId: third, eventCode: "SLA_ESCALATE" } });
    assert.ok(escalated > 0);

    const raceId = await openCase(teacher, expert, "آزمون همزمانی تأیید و انقضا");
    await submitPublic(expert, raceId, { publishProposed: false, publicTitle: "", publicQuestion: "" });
    await prisma.inquiry.update({ where: { id: raceId }, data: { createdAt: new Date(Date.now() - 40 * 86400_000) } });
    const current = await versionOf(director, raceId);
    const [decision, tick] = await Promise.all([
      call(director, `/api/inquiries/${raceId}/decision`, {
        method: "POST",
        body: JSON.stringify({
          decision: "APPROVE",
          confirmSign: true,
          publishToFaq: false,
          responseVersionId: current.versionId,
          rowVersion: current.rowVersion,
        }),
      }),
      call(admin, "/api/admin/sla/tick", { method: "POST", body: "{}" }),
    ]);
    assert.equal(tick.status, 201);
    const afterRace = await prisma.inquiry.findUnique({ where: { id: raceId } });
    if (decision.status === 201) assert.notEqual(afterRace?.status, "EXPIRED");
    else assert.equal(afterRace?.status, "EXPIRED");
  });

  it("keeps a provincial expert inside Isfahan and disables mock login", async () => {
    const expert2 = await login("expert2");
    const scoped = await call(expert2, "/api/reports/G1");
    assert.equal(scoped.status, 200, JSON.stringify(scoped.data));
    assert.match(JSON.stringify(scoped.data), /INQ-1405-000106/);
    assert.equal(JSON.stringify(scoped.data).includes("INQ-1405-000105"), false);
    const { rows: scopedRows, charts } = scoped.data as {
      rows: unknown[];
      charts: [
        { chart: { points: { value: number }[] } },
        { chart: { series: { points: { y: number }[] }[] } },
      ];
    };
    assert.equal(charts[0].chart.points.reduce((sum, point) => sum + point.value, 0), scopedRows.length);
    assert.equal(charts[1].chart.series[0].points.reduce((sum, point) => sum + point.y, 0), scopedRows.length);
    for (const code of ["G1", "G2", "G3", "G4", "G5", "G6"]) {
      const report = await call(expert2, `/api/reports/${code}?province=${encodeURIComponent("تهران")}`);
      assert.equal(report.status, 200, `${code} ${JSON.stringify(report.data)}`);
      const rows = (report.data as { rows?: unknown[] }).rows ?? [];
      assert.equal(rows.length, 0, code);
    }
    const exported = await fetch(`${base}/api/reports/G1/export?province=${encodeURIComponent("تهران")}&format=csv`, {
      headers: { authorization: `Bearer ${expert2}` },
    });
    const csv = await exported.text();
    assert.equal(exported.status, 200);
    assert.equal(csv.includes("INQ-1405-000105"), false);

    const sent = await prisma.pargarMessage.create({
      data: {
        inquiryId: "inq_published",
        direction: "OUTBOUND",
        idempotencyKey: `test-sent-${Date.now()}`,
        payloadHash: "x",
        payload: {},
        status: "SENT",
      },
    });
    const cancel = await call(expert2, `/api/pargar/messages/${sent.id}/cancel`, { method: "POST" });
    assert.ok(cancel.status === 400 || cancel.status === 403, JSON.stringify(cancel.data));

    ssoChild = spawn("node", ["dist/main.js"], {
      cwd: path.resolve("."),
      env: { ...process.env, PORT: "43119", AUTH_MODE: "sso", SEED_ON_BOOT: "false", DISABLE_SCHEDULER: "true" },
      stdio: "ignore",
    });
    const ssoBase = "http://127.0.0.1:43119";
    let up = false;
    for (let i = 0; i < 40; i++) {
      try {
        if ((await fetch(`${ssoBase}/api/health/live`)).ok) {
          up = true;
          break;
        }
      } catch {
        /* */
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    assert.equal(up, true);
    const denied = await fetch(`${ssoBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "teacher" }),
    });
    assert.equal(denied.status, 404);
    ssoChild.kill();
    ssoChild = null;
  });
});
