/**
 * Smoke دستی/نیمه‌خودکار مسیر کارشناس → مدیرکل (بدون Platform).
 *
 * اجرا: node scripts/smoke-expert-submit.mjs
 *
 * معیارها:
 * 1) S1 + پاسخ≥۵۰ + مرجع≥۱۰ → باید ok و PENDING شود
 * 2) بدون مرجع قانونی → fail واضح و PENDING نشود
 */

function validateSubmitPayload({ response_text, legal_references }) {
  const response = String(response_text ?? "").trim();
  const references = String(legal_references ?? "").trim();
  if (response.length < 50) {
    return { ok: false, message: "پاسخ تخصصی نمی‌تواند کمتر از ۵۰ کاراکتر باشد." };
  }
  if (references.length < 10 || references.length > 250) {
    return {
      ok: false,
      message: "ثبت مراجع قانونی بین ۱۰ تا ۲۵۰ کاراکتر برای ارسال به مدیرکل الزامی است.",
    };
  }
  return { ok: true, message: "به کارتابل مدیرکل ارسال شد" };
}

function simulateAtomicSubmit(inquiry, payload) {
  if (!["DRAFT", "RETURNED", "USER_SUBMITTED"].includes(inquiry.status)) {
    return { ok: false, message: "ارسال به مدیرکل از این وضعیت پرونده مجاز نیست.", status: inquiry.status };
  }
  const gate = validateSubmitPayload(payload);
  if (!gate.ok) return { ...gate, status: inquiry.status };
  return {
    ok: true,
    message: gate.message,
    status: "PENDING",
    assigned_expert_id: payload.expertId ?? "usr-expert-1",
  };
}

const s1 = { id: "inq-s1", status: "USER_SUBMITTED", assigned_expert_id: null };

const happy = simulateAtomicSubmit(s1, {
  expertId: "usr-expert-1",
  response_text: "الف".repeat(50),
  legal_references: "ماده ۱۰ قانون مدیریت خدمات کشوری",
});

const noRefs = simulateAtomicSubmit(s1, {
  expertId: "usr-expert-1",
  response_text: "الف".repeat(50),
  legal_references: "",
});

const checks = [
  ["happy → PENDING", happy.ok === true && happy.status === "PENDING"],
  ["no refs → fail", noRefs.ok === false && noRefs.status === "USER_SUBMITTED"],
  ["no refs message", String(noRefs.message).includes("مراجع قانونی")],
];

let failed = 0;
for (const [label, pass] of checks) {
  console.log(`${pass ? "PASS" : "FAIL"}  ${label}`);
  if (!pass) failed += 1;
}

if (failed) {
  console.error(`\n${failed} smoke check(s) failed`);
  process.exit(1);
}

console.log("\nAll smoke checks passed.");
console.log("دستی در UI: F01 → ارسال → /admin/expert/inbox?tab=outbox و manager inbox.");
