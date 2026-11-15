import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildNationalCode, findBlockedContent, isValidNationalCode, jaccard, rankSimilar } from "./text";
import { currentJalaliYear, formatJalali, toGregorian, toJalali } from "./persian";
import { validateFiles } from "./domain";
import { applicantInquirySchema, commentSchema, f01Schema, fieldErrors } from "./validation";

const longText = "شرح کامل یک استعلام حقوقی درباره وضعیت استخدام و انتقال که برای عبور از حداقل طول نوشته شده است.";
const answer = "پاسخ کارشناسی با استناد به مقررات استخدامی آموزش و پرورش و با رعایت وحدت رویه اداره کل حقوقی تهیه شده است.";

function applicant(over: Record<string, unknown> = {}) {
  return {
    categoryCode: "EMPLOYMENT",
    subject: "انتقال فرهنگی بین مناطق آموزشی",
    description: longText,
    applicantType: "TEACHER",
    province: "تهران",
    phone: "۰۹۱۲۱۲۳۴۵۶۷",
    nationalCode: buildNationalCode("008457123"),
    personnelCode: "10001",
    contactEmail: "teacher@example.ir",
    captchaId: "c1",
    captchaAnswer: "4",
    ...over,
  };
}

describe("F01 and applicant validation", () => {
  it("rejects a subject shorter than 10 with the document message", () => {
    const parsed = applicantInquirySchema.safeParse(applicant({ subject: "کوتاه" }));
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      assert.equal(fieldErrors(parsed.error).subject, "موضوع استعلام نمی‌تواند خالی باشد (حداقل ۱۰ کاراکتر)");
    }
  });

  it("accepts a 10-character subject and rejects 201", () => {
    assert.equal(applicantInquirySchema.safeParse(applicant({ subject: "انتقال فرهنگی" })).success, true);
    const tooLong = "ن".repeat(201);
    const parsed = applicantInquirySchema.safeParse(applicant({ subject: tooLong }));
    assert.equal(parsed.success, false);
  });

  it("enforces the description bounds from the text, not the mockup", () => {
    const short = applicantInquirySchema.safeParse(applicant({ description: "کمتر از حد مجاز است" }));
    assert.equal(short.success, false);
    if (!short.success) {
      assert.equal(fieldErrors(short.error).description, "شرح استعلام نمی‌تواند خالی باشد (حداقل ۵۰ کاراکتر)");
    }
    assert.equal(applicantInquirySchema.safeParse(applicant({ description: "ن".repeat(49) })).success, false);
    assert.equal(applicantInquirySchema.safeParse(applicant({ description: "ن".repeat(50) })).success, true);
    assert.equal(applicantInquirySchema.safeParse(applicant({ description: "ن".repeat(15001) })).success, false);
    assert.equal(applicantInquirySchema.safeParse(applicant({ description: "ن".repeat(15000) })).success, true);
  });

  it("requires the answer on F01 and keeps references optional", () => {
    const base = applicant();
    delete (base as { captchaId?: string }).captchaId;
    delete (base as { captchaAnswer?: string }).captchaAnswer;
    assert.equal(f01Schema.safeParse({ ...base, answer, references: [] }).success, true);
    assert.equal(f01Schema.safeParse({ ...base, answer: "کوتاه", references: [] }).success, false);
    const badRef = f01Schema.safeParse({ ...base, answer, references: ["کوتاه"] });
    assert.equal(badRef.success, false);
    const goodRef = f01Schema.safeParse({
      ...base,
      answer,
      references: ["قانون مدیریت خدمات کشوری، مواد مرتبط با انتقال"],
    });
    assert.equal(goodRef.success, true);
  });

  it("checks the national code checksum and the mobile pattern", () => {
    assert.equal(isValidNationalCode(buildNationalCode("008457123")), true);
    assert.equal(isValidNationalCode("0000000000"), false);
    assert.equal(isValidNationalCode("1234567890"), false);
    assert.equal(applicantInquirySchema.safeParse(applicant({ nationalCode: "1234567890" })).success, false);
    assert.equal(applicantInquirySchema.safeParse(applicant({ phone: "02112345678" })).success, false);
    assert.equal(applicantInquirySchema.safeParse(applicant({ phone: "09121234567" })).success, true);
  });

  it("strips HTML from the subject", () => {
    const parsed = applicantInquirySchema.safeParse(applicant({ subject: "<b>انتقال فرهنگی</b> منطقه" }));
    assert.equal(parsed.success, true);
    if (parsed.success) assert.equal(parsed.data.subject.includes("<"), false);
  });

  it("validates attachments against the written limits", () => {
    assert.equal(validateFiles([{ name: "letter.pdf", size: 1024 }]), null);
    assert.equal(validateFiles([{ name: "photo.JPG", size: 10 * 1024 * 1024 }]), null);
    assert.equal(validateFiles([{ name: "note.txt", size: 100 }]), "فرمت یا حجم فایل مجاز نیست");
    assert.equal(validateFiles([{ name: "big.pdf", size: 10 * 1024 * 1024 + 1 }]), "فرمت یا حجم فایل مجاز نیست");
    const many = Array.from({ length: 11 }, (_, i) => ({ name: `f${i}.pdf`, size: 10 }));
    assert.equal(validateFiles(many), "فرمت یا حجم فایل مجاز نیست");
    assert.equal(validateFiles([{ name: "bundle.zip", size: 1000 }]), null);
  });
});

describe("comments and similarity", () => {
  it("caps a comment at 1000 characters", () => {
    const ok = commentSchema.safeParse({
      type: "NORMAL",
      text: "این پاسخ برای من مفید بود و ابهام را رفع کرد.",
      captchaId: "c",
      captchaAnswer: "1",
    });
    assert.equal(ok.success, true);
    const tooLong = commentSchema.safeParse({
      type: "NORMAL",
      text: "ن".repeat(1001),
      captchaId: "c",
      captchaAnswer: "1",
    });
    assert.equal(tooLong.success, false);
    if (!tooLong.success) assert.match(fieldErrors(tooLong.error).text, /۱۰۰۰/);
  });

  it("blocks a banned phrase and ranks similar questions", () => {
    assert.ok(findBlockedContent("این یک فحش آشکار است"));
    assert.equal(findBlockedContent("پاسخ روشن و محترمانه بود"), null);
    const score = jaccard("انتقال فرهنگی به شهر دیگر", "درخواست انتقال فرهنگی بین شهرها");
    assert.ok(score > 0.2);
    const ranked = rankSimilar("انتقال فرهنگی بین مناطق", [
      { id: "1", title: "انتقال فرهنگی بین مناطق آموزشی", description: "شرایط انتقال" },
      { id: "2", title: "تعطیلی پنجشنبه مدارس", description: "تقویم آموزشی" },
    ]);
    assert.equal(ranked[0]?.id, "1");
  });
});

describe("jalali calendar", () => {
  it("round-trips Nowruz dates", () => {
    assert.deepEqual(toJalali(2025, 3, 21), [1404, 1, 1]);
    assert.deepEqual(toGregorian(1404, 1, 1), [2025, 3, 21]);
    assert.deepEqual(toJalali(2026, 3, 21), [1405, 1, 1]);
  });

  it("formats a Tehran-local date with Persian digits", () => {
    const text = formatJalali(new Date("2025-03-21T12:00:00Z"));
    assert.match(text, /۱۴۰۴/);
    assert.ok(currentJalaliYear(new Date("2026-11-13T12:00:00Z")) >= 1405);
  });
});
