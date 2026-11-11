import { beforeEach, describe, expect, it } from "vitest";

import { EMPTY_EXPERT_FILTERS, filterExpertInquiries } from "@/lib/expert-queue";
import { useLimsStore } from "@/store/lims-store";
import {
  asPersona,
  expertAnswerFor,
  inquiryById,
  managerPendingIds,
  resetLimsStoreForTests,
} from "@/store/limsChecklistHarness";

beforeEach(() => {
  resetLimsStoreForTests();
});

describe("LIMS checklist — store scenarios", () => {
  it("۱) happy path: ثبت → کارشناس → مدیرکل → منتشرشده", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون مسیر کامل انتشار استعلام حقوقی نمونه",
      question_text:
        "شرح سوال برای تست مسیر کامل انتشار باید حداقل پنجاه کاراکتر داشته باشد تا فرم پورتال قبول کند.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    expect(created.status).toBe("USER_SUBMITTED");
    // PR-04: auto-assign به کارتابل کارشناس؛ پذیرش هنوز با claim → DRAFT
    expect(created.assigned_expert_id).toBeTruthy();

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    expect(created.assigned_expert_id).toBe(expert.id);
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    expect(inquiryById(created.id)?.status).toBe("DRAFT");

    const sent = useLimsStore.getState().submitExpertToManager(expertAnswerFor(created.id));
    expect(sent.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("PENDING");
    expect(managerPendingIds()).toContain(created.id);

    const outbox = filterExpertInquiries(
      useLimsStore.getState().inquiries,
      "outbox",
      expert.id,
      EMPTY_EXPERT_FILTERS,
    );
    expect(outbox.some((i) => i.id === created.id)).toBe(true);

    asPersona("persona-manager");
    const published = useLimsStore.getState().approveAndPublish(created.id);
    expect(published.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("PUBLISHED");
  });

  it("۲) برگشت مدیرکل به کارشناس سپس ارسال مجدد", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون بازگردانی مدیرکل برای اصلاح پاسخ کارشناسی",
      question_text:
        "متن سوال نمونه برای سناریوی بازگشت مدیرکل؛ طول متن باید از پنجاه کاراکتر بیشتر باشد.",
      category_id: "cat-adm",
      applicant_type: "TEACHER",
    });

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    expect(useLimsStore.getState().submitExpertToManager(expertAnswerFor(created.id)).ok).toBe(true);

    asPersona("persona-manager");
    const returned = useLimsStore.getState().returnToExpert(
      created.id,
      "لطفاً استناد قانونی را دقیق‌تر و کامل‌تر بازنویسی کنید.",
    );
    expect(returned.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("RETURNED");

    asPersona("persona-expert");
    const resent = useLimsStore.getState().submitExpertToManager(
      expertAnswerFor(created.id, {
        response_text: `${expertAnswerFor(created.id).response_text} نسخه اصلاح‌شده پس از بازگشت.`,
        legal_references: "ماده ۲۴ و آیین‌نامه مرخصی کارکنان دولت — نسخه دوم",
      }),
    );
    expect(resent.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("PENDING");

    asPersona("persona-manager");
    expect(useLimsStore.getState().approveAndPublish(created.id).ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("PUBLISHED");
  });

  it("۳a) رد توسط کارشناس", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون رد اولیه توسط کارشناس حقوقی ستاد",
      question_text:
        "سوال نمونه برای رد کارشناس؛ این متن باید بیش از پنجاه کاراکتر باشد تا ثبت شود.",
      category_id: "cat-other",
      applicant_type: "TEACHER",
    });

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    const rejected = useLimsStore.getState().rejectByExpert(
      created.id,
      "OUT_OF_SCOPE",
      "موضوع خارج از حوزه صلاحیت اداره کل حقوقی تشخیص داده شد.",
    );
    expect(rejected.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("REJECTED");
  });

  it("۳b) رد توسط مدیرکل", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون رد قطعی در کارتابل تأیید مدیرکل حقوقی",
      question_text:
        "سوال نمونه برای رد مدیرکل؛ طول توضیحات باید حداقل پنجاه کاراکتر باشد.",
      category_id: "cat-disc",
      applicant_type: "TEACHER",
    });

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    expect(useLimsStore.getState().submitExpertToManager(expertAnswerFor(created.id)).ok).toBe(true);

    asPersona("persona-manager");
    const rejected = useLimsStore.getState().rejectInquiry(
      created.id,
      "POLICY_REJECT",
      "پاسخ از نظر سیاست حقوقی قابل تأیید نهایی نیست و مختومه می‌شود.",
    );
    expect(rejected.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("REJECTED");
  });

  it("۴) ویرایش/انصراف فقط قبل از claim؛ بعد از claim ممنوع", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون ویرایش و انصراف متقاضی قبل از برداشت کارشناس",
      question_text:
        "متن اولیه سوال متقاضی برای سناریوی ویرایش و انصراف؛ بیشتر از پنجاه کاراکتر لازم است.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });

    const updated = useLimsStore.getState().updateMyInquiry(created.id, {
      title: "عنوان ویرایش‌شده قبل از برداشت کارشناس حقوقی",
      question_text:
        "متن ویرایش‌شده سوال که هنوز کارشناس پرونده را برنداشته و باید پذیرفته شود در تست.",
    });
    expect(updated.ok).toBe(true);
    expect(inquiryById(created.id)?.title).toContain("ویرایش‌شده");

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);

    asPersona("persona-teacher");
    const blockedEdit = useLimsStore.getState().updateMyInquiry(created.id, {
      title: "نباید ذخیره شود بعد از claim کارشناس",
      question_text:
        "این ویرایش باید رد شود چون پرونده توسط کارشناس برداشته شده و دیگر S1 نیست.",
    });
    expect(blockedEdit.ok).toBe(false);

    const blockedWithdraw = useLimsStore.getState().withdrawMyInquiry(created.id);
    expect(blockedWithdraw.ok).toBe(false);

    // fresh S1 for successful withdraw
    const other = useLimsStore.getState().submitInquiry({
      title: "آزمون انصراف موفق قبل از تخصیص کارشناس حقوقی",
      question_text:
        "این پرونده باید قابل انصراف باشد چون هنوز در وضعیت ثبت‌شده و بدون claim است.",
      category_id: "cat-adm",
      applicant_type: "TEACHER",
    });
    const withdrawn = useLimsStore.getState().withdrawMyInquiry(other.id);
    expect(withdrawn.ok).toBe(true);
    expect(inquiryById(other.id)).toBeUndefined();
  });

  it("۵) نظر روی منتشرشده → تأیید کارشناس", () => {
    const published = useLimsStore
      .getState()
      .inquiries.find((i) => i.status === "PUBLISHED" && !i.is_archived);
    expect(published).toBeTruthy();

    asPersona("persona-teacher");
    const submitted = useLimsStore.getState().submitComment({
      inquiry_id: published!.id,
      type: "GENERAL",
      text: "این پاسخ برای من مفید بود و ابهام حقوقی را برطرف کرد.",
    });
    expect(submitted.ok).toBe(true);
    expect(submitted.comment?.status).toBe("PENDING_EXPERT");

    asPersona("persona-expert");
    const moderated = useLimsStore.getState().moderateComment(submitted.comment!.id, "APPROVE");
    expect(moderated.ok).toBe(true);
    const approved = useLimsStore
      .getState()
      .comments.find((c) => c.id === submitted.comment!.id);
    expect(approved?.status).toBe("APPROVED");
  });

  it("۶) ثبت وارث فرهنگی با مدارک", () => {
    asPersona("persona-teacher");
    useLimsStore.getState().setApplicantType("HEIR");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون ثبت استعلام وارث فرهنگی با مدارک انحصار وراثت",
      question_text:
        "سوال وارث درباره مطالبات متوفی؛ متن باید حداقل پنجاه کاراکتر برای عبور از اعتبارسنجی باشد.",
      category_id: "cat-emp",
      applicant_type: "HEIR",
      heir: {
        deceased_national_id: "0011223344",
        deceased_full_name: "متوفی نمونه تستی",
        heir_relation: "CHILD",
        probate_doc_url: "/mock/probate-test.pdf",
        death_certificate_url: "/mock/death-test.pdf",
      },
      attachments: [
        {
          id: "att-heir-1",
          file_name: "probate.pdf",
          file_url: "/mock/probate-test.pdf",
          mime_type: "application/pdf",
          size_kb: 120,
          uploaded_by: "test",
          uploaded_at_jalali: "۱۴۰۴/۰۱/۰۱",
        },
      ],
    });
    expect(created.applicant_type).toBe("HEIR");
    expect(created.heir?.deceased_national_id).toBe("0011223344");
    expect(created.status).toBe("USER_SUBMITTED");
  });

  it("۷) هشدار شباهت برای عنوان نزدیک به منتشرشده", () => {
    const published = useLimsStore
      .getState()
      .inquiries.find((i) => i.status === "PUBLISHED" && !i.is_archived);
    expect(published).toBeTruthy();

    asPersona("persona-teacher");
    const match = useLimsStore
      .getState()
      .findSimilarityMatch(published!.title, published!.question_text);
    expect(match).not.toBeNull();
    expect(match!.inquiry.id).toBe(published!.id);
    expect(match!.score).toBeGreaterThanOrEqual(0.9);
  });

  it("ارسال بدون مرجع قانونی کافی باید fail شود و PENDING نشود", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون اعتبارسنجی مراجع قانونی هنگام ارسال به مدیرکل",
      question_text:
        "این پرونده برای اطمینان از fail شدن ارسال بدون استناد کافی ساخته شده و متن بلند است.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    const failed = useLimsStore.getState().submitExpertToManager(
      expertAnswerFor(created.id, { legal_references: "کوتاه" }),
    );
    expect(failed.ok).toBe(false);
    expect(inquiryById(created.id)?.status).toBe("DRAFT");
    expect(managerPendingIds()).not.toContain(created.id);
  });
});
