import { beforeEach, describe, expect, it } from "vitest";

import {
  ADMIN_PRIVACY_BADGE,
  displayInquiryTitle,
  isAdminBlockedPrivateInquiryPath,
  isSystemAdminRole,
} from "@/lib/admin-privacy";
import { pickAutoAssignee } from "@/lib/auto-assign";
import {
  EMPTY_EXPERT_FILTERS,
  filterExpertInquiries,
  sortExpertInboxInquiries,
} from "@/lib/expert-queue";
import { filterPeykarLogsForExpert } from "@/lib/peykar-scope";
import {
  ADMIN_NAV_ITEMS,
  canAccessAdminPath,
  getHomePathForRole,
  isNavItemActive,
  parseAdminNavTo,
} from "@/lib/role-routing";
import {
  filterManagerOperationalQueue,
  canManagerManageStaff,
} from "@/lib/manager-scope";
import { downloadCsv } from "@/lib/export-files";
import { buildInquiryCode, dateToJalaliParts } from "@/lib/jalali";
import { searchPersianDocs, stemPersianToken, normalizeForSearch } from "@/lib/persianSearchEngine";
import { findDuplicateNationalIdCategory, textSimilarity } from "@/lib/similarity";
import { useLimsStore } from "@/store/lims-store";
import {
  asPersona,
  expertAnswerFor,
  inquiryById,
  resetLimsStoreForTests,
} from "@/store/limsChecklistHarness";
import type { Inquiry } from "@/types";

beforeEach(() => {
  resetLimsStoreForTests();
});

describe("RFP FIX2 — ROLE_ADMIN privacy", () => {
  it("blocks expert cartable / inquiry detail paths", () => {
    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/expert/inbox")).toBe(false);
    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/expert/inquiry/inq-1")).toBe(false);
    expect(isAdminBlockedPrivateInquiryPath("/admin/manager/inquiry/x")).toBe(true);
    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/system/dashboard")).toBe(true);
    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/system/settings")).toBe(true);
    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/manager/reports")).toBe(true);
  });

  it("masks inquiry title for admin", () => {
    expect(isSystemAdminRole("ROLE_ADMIN")).toBe(true);
    expect(displayInquiryTitle("ROLE_ADMIN", "متن محرمانه")).toBe(ADMIN_PRIVACY_BADGE);
    expect(displayInquiryTitle("ROLE_MANAGER", "متن محرمانه")).toBe("متن محرمانه");
  });
});

describe("RFP FIX3 — manager national scope", () => {
  it("manager can manage experts without province lock", () => {
    expect(
      canManagerManageStaff({ role: "ROLE_MANAGER" }, { role: "ROLE_EXPERT" }),
    ).toBe(true);
    asPersona("persona-manager");
    const manager = useLimsStore.getState().currentUser;
    const otherProvinceExpert = useLimsStore
      .getState()
      .staffDirectory.find((s) => s.role === "ROLE_EXPERT" && s.province !== manager.province);
    if (otherProvinceExpert) {
      const result = useLimsStore.getState().toggleStaffActive(otherProvinceExpert.id);
      expect(result.ok).toBe(true);
      // revert
      useLimsStore.getState().toggleStaffActive(otherProvinceExpert.id);
    }
  });
});

describe("RFP FIX4 — manager operational cartable", () => {
  it("operational filter only PENDING/RETURNED", () => {
    const all = useLimsStore.getState().inquiries;
    const pending = filterManagerOperationalQueue(all, "PENDING");
    const returned = filterManagerOperationalQueue(all, "RETURNED");
    const ops = filterManagerOperationalQueue(all, "ALL_OPS");
    expect(pending.every((i) => i.status === "PENDING")).toBe(true);
    expect(returned.every((i) => i.status === "RETURNED")).toBe(true);
    expect(ops.every((i) => i.status === "PENDING" || i.status === "RETURNED")).toBe(true);
    expect(pending.length + returned.length).toBe(ops.length);
    expect(pending.some((i) => i.status === "RETURNED")).toBe(false);
    expect(returned.some((i) => i.status === "PENDING")).toBe(false);
  });
});

describe("RFP manager menu + path ACL (stages 1–3)", () => {
  it("ROLE_MANAGER nav includes unassigned queue with stage-1 labels", () => {
    const managerNav = ADMIN_NAV_ITEMS.filter((item) => item.roles.includes("ROLE_MANAGER"));
    expect(managerNav.map((item) => ({ href: item.href, label: item.label }))).toEqual([
      { href: "/admin/manager/dashboard", label: "میز کار" },
      { href: "/admin/manager/inbox", label: "کارتابل تأیید" },
      { href: "/admin/unassigned", label: "صف بدون مسئول" },
      { href: "/admin/comments", label: "نظرات برای تأیید نهایی" },
      { href: "/admin/manager/reports", label: "گزارش‌ها" },
    ]);
  });

  it("manager home path stays inbox", () => {
    expect(getHomePathForRole("ROLE_MANAGER")).toBe("/admin/manager/inbox");
  });

  it("manager can open unassigned; denied on categories/system/roles; owners stay open", () => {
    expect(canAccessAdminPath("ROLE_MANAGER", "/admin/unassigned")).toBe(true);
    expect(canAccessAdminPath("ROLE_MANAGER", "/admin/expert/categories")).toBe(false);
    expect(canAccessAdminPath("ROLE_MANAGER", "/admin/system/roles")).toBe(false);

    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/system/roles")).toBe(true);
    expect(canAccessAdminPath("ROLE_ADMIN", "/admin/expert/categories")).toBe(true);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/expert/categories")).toBe(true);
  });

  it("expert has no reports nav; admin keeps masked گزارشات ۱۲گانه", () => {
    const expertHasReports = ADMIN_NAV_ITEMS.some(
      (item) =>
        item.href === "/admin/manager/reports" && item.roles.includes("ROLE_EXPERT"),
    );
    const adminReport = ADMIN_NAV_ITEMS.find(
      (item) =>
        item.href === "/admin/manager/reports" && item.roles.includes("ROLE_ADMIN"),
    );
    expect(expertHasReports).toBe(false);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/manager/reports")).toBe(false);
    expect(adminReport?.label).toBe("گزارشات ۱۲گانه");
  });

  it("expert nav exposes distinct returned + comments badges", () => {
    const expertNav = ADMIN_NAV_ITEMS.filter((item) => item.roles.includes("ROLE_EXPERT"));
    expect(expertNav.some((i) => i.badgeKey === "assignedInbox")).toBe(true);
    expect(expertNav.some((i) => i.badgeKey === "expertReturned")).toBe(true);
    expect(expertNav.some((i) => i.badgeKey === "comments")).toBe(true);
    const returned = expertNav.find((i) => i.badgeKey === "expertReturned")!;
    const comments = expertNav.find((i) => i.badgeKey === "comments")!;
    const inbox = expertNav.find((i) => i.badgeKey === "assignedInbox")!;
    expect(isNavItemActive("/admin/expert/inbox", returned, "?tab=returned")).toBe(true);
    expect(isNavItemActive("/admin/expert/inbox", comments, "?tab=comments")).toBe(true);
    expect(isNavItemActive("/admin/expert/inbox", inbox, "?tab=returned")).toBe(false);
    expect(isNavItemActive("/admin/expert/inbox", inbox, "")).toBe(true);
    expect(parseAdminNavTo("/admin/expert/inbox?tab=returned")).toEqual({
      pathname: "/admin/expert/inbox",
      search: "?tab=returned",
    });
    expect(parseAdminNavTo("/admin/expert/inbox")).toEqual({
      pathname: "/admin/expert/inbox",
      search: "",
    });
    expect(expertNav[0]?.label).toBe("کارتابل کارشناس");
    expect(expertNav[1]?.label).toBe("بازگشتی");
  });
});

describe("RFP manager reject / publish side-effects / CSV", () => {
  it("manager reject on PENDING closes as REJECTED with reason; does not publish", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون رد مدیرکل برای مختومه قطعی استعلام",
      question_text:
        "متن استعلام نمونه برای رد مدیرکل؛ باید بیش از پنجاه کاراکتر باشد تا ثبت شود.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    expect(useLimsStore.getState().submitExpertToManager(expertAnswerFor(created.id)).ok).toBe(
      true,
    );

    asPersona("persona-manager");
    const reason = "پاسخ از نظر سیاست حقوقی قابل تأیید نهایی نیست و مختومه می‌شود.";
    const rejected = useLimsStore.getState().rejectInquiry(created.id, "POLICY_REJECT", reason);
    expect(rejected.ok).toBe(true);
    const row = inquiryById(created.id)!;
    expect(row.status).toBe("REJECTED");
    expect(row.rejection_reason).toBe(reason);
    expect(row.rejection_category).toBe("POLICY_REJECT");
    expect(row.status).not.toBe("PUBLISHED");
    expect(row.status).not.toBe("RETURNED");
  });

  it("expert reject still closes as REJECTED", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون رد کارشناس برای مختومه ماندن وضعیت REJECTED",
      question_text:
        "متن استعلام نمونه برای رد کارشناس؛ باید بیش از پنجاه کاراکتر باشد تا ثبت شود.",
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

  it("PORTAL publish queues one OUTBOUND_RESPONSE and skips duplicate", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون انتشار پورتال برای صف خروجی پرگار یک‌باره",
      question_text:
        "متن استعلام پورتال برای انتشار و ساخت لاگ OUTBOUND_RESPONSE؛ بیش از پنجاه کاراکتر.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    expect(created.source).toBe("PORTAL");
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    expect(useLimsStore.getState().submitExpertToManager(expertAnswerFor(created.id)).ok).toBe(
      true,
    );
    asPersona("persona-manager");
    expect(useLimsStore.getState().managerApprove(created.id).ok).toBe(true);
    expect(useLimsStore.getState().publishInquiry(created.id).ok).toBe(true);

    const outbound = () =>
      useLimsStore
        .getState()
        .peykarLogs.filter(
          (log) => log.inquiry_id === created.id && log.operation === "OUTBOUND_RESPONSE",
        );
    expect(outbound()).toHaveLength(1);
    expect(outbound()[0]?.status).toBe("QUEUED");

    useLimsStore.setState((s) => ({
      inquiries: s.inquiries.map((inq) =>
        inq.id === created.id ? { ...inq, status: "APPROVED" } : inq,
      ),
    }));
    expect(useLimsStore.getState().publishInquiry(created.id).ok).toBe(true);
    expect(outbound()).toHaveLength(1);
  });

  it("remindManagerStep writes at most three reminders per PENDING case", () => {
    const pending = useLimsStore
      .getState()
      .inquiries.find((i) => i.status === "PENDING" && !i.is_archived);
    expect(pending).toBeTruthy();
    const limit = useLimsStore.getState().systemSettings.manager_sla_hours;
    useLimsStore.setState((s) => ({
      inquiries: s.inquiries.map((inq) =>
        inq.id === pending!.id
          ? { ...inq, sla_elapsed_hours: limit + 1, is_archived: false, status: "PENDING" }
          : inq,
      ),
      auditLogs: s.auditLogs.filter(
        (log) =>
          !(
            log.inquiry_id === pending!.id &&
            log.action.startsWith("MANAGER_STEP_REMINDER_")
          ),
      ),
    }));

    for (let i = 0; i < 5; i += 1) {
      useLimsStore.getState().remindManagerStep();
    }
    const reminders = useLimsStore
      .getState()
      .auditLogs.filter(
        (log) =>
          log.inquiry_id === pending!.id && log.action.startsWith("MANAGER_STEP_REMINDER_"),
      );
    expect(reminders).toHaveLength(3);
    expect(reminders.map((r) => r.action).sort()).toEqual([
      "MANAGER_STEP_REMINDER_1",
      "MANAGER_STEP_REMINDER_2",
      "MANAGER_STEP_REMINDER_3",
    ]);
  });

  it("downloadCsv includes column title in output", () => {
    const csv = downloadCsv("sample.csv", [{ عنوان: "نمونه", تعداد: 1 }]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("عنوان");
  });
});

describe("Stage3 — expert inbox sort", () => {
  it("orders RETURNED then near-breach then newest deterministically", () => {
    const base = {
      is_archived: false,
      applicant_type: "TEACHER" as const,
      applicant_name: "x",
      applicant_hrm: {
        national_id: "1",
        full_name: "x",
        province: "تهران",
        phone: "0",
      },
      category_id: "cat-emp",
      category_slug: "employment" as const,
      category_title: "استخدامی",
      province: "تهران",
      source: "PORTAL" as const,
      priority: "NORMAL" as const,
      peykar_sync_status: "NONE" as const,
      answers: [],
      revision_count: 0,
      is_digitally_signed: false,
      attachments: [],
      tags: [],
      view_count: 0,
      useful_count: 0,
      not_useful_count: 0,
      updated_at_jalali: "۱۴۰۴/۰۱/۰۱",
    };
    const rows = [
      {
        ...base,
        id: "a",
        tracking_code: "1",
        title: "safe-new",
        question_text: "q",
        status: "DRAFT" as const,
        sla_elapsed_hours: 10,
        total_days_elapsed: 1,
        created_at_jalali: "۱۴۰۴/۰۶/۱۰",
      },
      {
        ...base,
        id: "b",
        tracking_code: "2",
        title: "breach",
        question_text: "q",
        status: "DRAFT" as const,
        sla_elapsed_hours: 70,
        total_days_elapsed: 2,
        created_at_jalali: "۱۴۰۴/۰۶/۰۱",
      },
      {
        ...base,
        id: "c",
        tracking_code: "3",
        title: "returned-old",
        question_text: "q",
        status: "RETURNED" as const,
        sla_elapsed_hours: 5,
        total_days_elapsed: 1,
        created_at_jalali: "۱۴۰۴/۰۵/۰۱",
      },
      {
        ...base,
        id: "d",
        tracking_code: "4",
        title: "returned-new",
        question_text: "q",
        status: "RETURNED" as const,
        sla_elapsed_hours: 5,
        total_days_elapsed: 1,
        created_at_jalali: "۱۴۰۴/۰۶/۲۰",
      },
    ] as Inquiry[];
    const sorted = sortExpertInboxInquiries(rows);
    expect(sorted.map((r) => r.id)).toEqual(["d", "c", "b", "a"]);
  });
});

describe("RFP FIX5 — similarity hard-block helpers", () => {
  it("score >= 0.9 for near-identical published text", () => {
    const published = useLimsStore
      .getState()
      .inquiries.find((i) => i.status === "PUBLISHED" && !i.is_archived)!;
    const score = textSimilarity(published.title, published.title);
    expect(score).toBeGreaterThanOrEqual(0.9);
    const match = useLimsStore
      .getState()
      .findSimilarityMatch(published.title, published.question_text);
    expect(match).not.toBeNull();
    expect(match!.score).toBeGreaterThanOrEqual(0.9);
  });

  it("detects duplicate national_id + category within 7 days", () => {
    asPersona("persona-teacher");
    const user = useLimsStore.getState().currentUser;
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون تکراری کدملی برای مسدودسازی ثبت مستقیم استعلام",
      question_text:
        "این متن برای تست duplicate national_id و category در بازه هفت‌روزه نوشته شده است.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    const dup = findDuplicateNationalIdCategory(
      user.hrm.national_id,
      "cat-emp",
      useLimsStore.getState().inquiries,
      7,
    );
    expect(dup?.id).toBe(created.id);
  });
});

describe("RFP FIX6 — F01 PENDING requires legal ref + attachment", () => {
  it("rejects PENDING without legal attachment", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون پیوست قانونی الزامی هنگام ارسال به مدیرکل حقوقی",
      question_text:
        "پرونده تست برای اطمینان از fail شدن ارسال PENDING بدون پیوست قانونی کافی است.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    const failed = useLimsStore.getState().submitExpertToManager(
      expertAnswerFor(created.id, { attachments: [] }),
    );
    expect(failed.ok).toBe(false);
    expect(inquiryById(created.id)?.status).toBe("DRAFT");
  });

  it("allows DRAFT without attachment", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون ذخیره پیش‌نویس بدون پیوست قانونی در فرم F01",
      question_text:
        "ذخیره DRAFT باید بدون پیوست قانونی مجاز بماند و فقط PENDING سخت‌گیرانه باشد.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    const draft = useLimsStore.getState().saveExpertDraft(
      expertAnswerFor(created.id, { attachments: [] }),
    );
    expect(draft.ok).toBe(true);
    expect(inquiryById(created.id)?.status).toBe("DRAFT");
  });

  it("rejects PENDING without legal references", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون مرجع قانونی خالی هنگام ارسال به مدیرکل حقوقی",
      question_text:
        "ارسال PENDING بدون مراجع قانونی باید fail-closed بماند حتی با پیوست معتبر.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    const failed = useLimsStore.getState().submitExpertToManager(
      expertAnswerFor(created.id, { legal_references: "" }),
    );
    expect(failed.ok).toBe(false);
    expect(inquiryById(created.id)?.status).toBe("DRAFT");
  });
});

describe("Stage2 — FAQ Mode A createInternalFaqDraft", () => {
  it("creates INTERNAL DRAFT assigned to current expert", () => {
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    const result = useLimsStore.getState().createInternalFaqDraft();
    expect(result.ok).toBe(true);
    expect(result.inquiry?.source).toBe("INTERNAL");
    expect(result.inquiry?.status).toBe("DRAFT");
    expect(result.inquiry?.assigned_expert_id).toBe(expert.id);
    expect(inquiryById(result.inquiry!.id)?.source).toBe("INTERNAL");
  });
});

describe("RFP FIX7 — Jalali tracking code", () => {
  it("uses solar hijri year in new tracking codes", () => {
    asPersona("persona-teacher");
    const [jy] = dateToJalaliParts(new Date());
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون کد رهگیری جلالی پویا برای استعلام جدید پورتال",
      question_text:
        "کد رهگیری باید سال شمسی جاری را داشته باشد و با الگوی seed سازگار بماند.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    expect(created.tracking_code.startsWith(buildInquiryCode(jy, 0).slice(0, 4))).toBe(true);
    expect(created.tracking_code).toContain("/");
    expect(created.tracking_code.includes("2026")).toBe(false);
  });
});

describe("RFP FIX8 — Persian search", () => {
  it("normalizes and stems common suffixes", () => {
    expect(normalizeForSearch("كتاب‌ها")).toContain("کتاب");
    expect(stemPersianToken("کارمندان")).toBe("کارمند");
  });

  it("ranks title higher than description", () => {
    const hits = searchPersianDocs("مرخصی استحقاقی", [
      {
        id: "a",
        title: "سایر موضوعات اداری",
        description: "مرخصی استحقاقی کارکنان",
      },
      {
        id: "b",
        title: "مرخصی استحقاقی فرهنگیان",
        description: "توضیح کوتاه",
      },
    ]);
    expect(hits[0]?.id).toBe("b");
  });
});

describe("RFP PR-04 / A1–A3 — auto-assign + accept + domain", () => {
  it("submit creates assigned USER_SUBMITTED when expert available", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون تخصیص خودکار پس از ثبت استعلام پورتال نمونه",
      question_text:
        "پس از ثبت باید کارشناس استان به‌صورت least-load انتخاب شود و وضعیت USER_SUBMITTED بماند.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    expect(created.status).toBe("USER_SUBMITTED");
    expect(created.assigned_expert_id).toBe("usr-expert-1");
    expect(created.assigned_expert_name).toBeTruthy();

    const inbox = filterExpertInquiries(
      useLimsStore.getState().inquiries,
      "inbox",
      "usr-expert-1",
      EMPTY_EXPERT_FILTERS,
      { province: "تهران" },
    );
    expect(inbox.some((i) => i.id === created.id)).toBe(true);
  });

  it("unassigned fallback when no active expert", () => {
    useLimsStore.setState((s) => ({
      staffDirectory: s.staffDirectory.map((staff) =>
        staff.role === "ROLE_EXPERT" ? { ...staff, is_active: false } : staff,
      ),
    }));
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون صف بدون مسئول وقتی کارشناس فعالی نیست",
      question_text:
        "اگر کارشناس فعالی نباشد پرونده باید بدون assigned در صف عمومی بماند.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    expect(created.status).toBe("USER_SUBMITTED");
    expect(created.assigned_expert_id).toBeUndefined();

    const unassigned = filterExpertInquiries(
      useLimsStore.getState().inquiries,
      "unassigned",
      "usr-expert-1",
      EMPTY_EXPERT_FILTERS,
      { province: "تهران" },
    );
    expect(unassigned.some((i) => i.id === created.id)).toBe(true);
  });

  it("accept from وارده (claim) → DRAFT and in_review only for me", () => {
    asPersona("persona-teacher");
    const created = useLimsStore.getState().submitInquiry({
      title: "آزمون پذیرش از وارده برای ورود به در حال بررسی",
      question_text:
        "claim از تب وارده باید پذیرش صریح باشد و وضعیت را به DRAFT ببرد بدون تغییر semantics.",
      category_id: "cat-emp",
      applicant_type: "TEACHER",
    });
    expect(created.assigned_expert_id).toBe("usr-expert-1");

    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    useLimsStore.getState().claimInquiry(created.id, expert.id, expert.full_name);
    expect(inquiryById(created.id)?.status).toBe("DRAFT");

    const inReview = filterExpertInquiries(
      useLimsStore.getState().inquiries,
      "in_review",
      expert.id,
      EMPTY_EXPERT_FILTERS,
      { province: expert.province },
    );
    expect(inReview.some((i) => i.id === created.id)).toBe(true);

    const otherExpertView = filterExpertInquiries(
      useLimsStore.getState().inquiries,
      "in_review",
      "usr-other-expert",
      EMPTY_EXPERT_FILTERS,
    );
    expect(otherExpertView.some((i) => i.id === created.id)).toBe(false);
  });

  it("unassigned domain scoping hides other provinces", () => {
    const inquiries = useLimsStore.getState().inquiries;
    const tehran = filterExpertInquiries(
      inquiries,
      "unassigned",
      "usr-expert-1",
      EMPTY_EXPERT_FILTERS,
      { province: "تهران" },
    );
    expect(tehran.every((i) => i.province === "تهران")).toBe(true);
  });

  it("pickAutoAssignee prefers same province then least-load", () => {
    const staff = useLimsStore.getState().staffDirectory;
    const inquiries = useLimsStore.getState().inquiries;
    const pick = pickAutoAssignee(staff, inquiries, {
      province: "تهران",
      orgUnit: "اداره کل حقوقی",
    });
    expect(pick?.id).toBe("usr-expert-1");
    expect(pickAutoAssignee(staff, inquiries, { province: "تهران" })?.id).toBe("usr-expert-1");
    expect(pickAutoAssignee([], inquiries, { province: "تهران" })).toBeNull();
  });
});

describe("Stage4 — comments moderation paths", () => {
  it("APPROVE / REJECT / ESCALATE work for PENDING_EXPERT", () => {
    const published = useLimsStore
      .getState()
      .inquiries.find((i) => i.status === "PUBLISHED" && !i.is_archived)!;

    asPersona("persona-teacher");
    const a = useLimsStore.getState().submitComment({
      inquiry_id: published.id,
      type: "GENERAL",
      text: "نظر عمومی تست تأیید مستقیم کارشناس برای مسیر APPROVE.",
    });
    const b = useLimsStore.getState().submitComment({
      inquiry_id: published.id,
      type: "FOLLOW_UP",
      text: "سؤال پیگیری تست برای مسیر رد با علت حداقل ده کاراکتر.",
    });
    const c = useLimsStore.getState().submitComment({
      inquiry_id: published.id,
      type: "SUGGESTION",
      text: "پیشنهاد تست برای ارجاع نظر به کارتابل مدیرکل حقوقی.",
    });
    expect(a.ok && b.ok && c.ok).toBe(true);

    asPersona("persona-expert");
    const approved = useLimsStore.getState().moderateComment(a.comment!.id, "APPROVE", {
      expert_reply: "پاسخ تکمیلی کوتاه برای تأیید.",
    });
    expect(approved.ok).toBe(true);
    expect(
      useLimsStore.getState().comments.find((x) => x.id === a.comment!.id)?.status,
    ).toBe("APPROVED");

    const rejected = useLimsStore.getState().moderateComment(b.comment!.id, "REJECT", {
      rejection_reason: "مغایرت با سیاست محتوایی سامانه حقوقی",
      expert_reply: "پاسخ پیگیری ثبت شد ولی نظر رد می‌شود.",
    });
    expect(rejected.ok).toBe(true);
    const rejectedRow = useLimsStore.getState().comments.find((x) => x.id === b.comment!.id);
    expect(rejectedRow?.status).toBe("REJECTED");
    expect(rejectedRow?.rejection_reason).toContain("مغایرت");

    const shortReject = useLimsStore.getState().moderateComment(c.comment!.id, "REJECT", {
      rejection_reason: "کوتاه",
    });
    expect(shortReject.ok).toBe(false);

    const escalated = useLimsStore.getState().moderateComment(c.comment!.id, "ESCALATE");
    expect(escalated.ok).toBe(true);
    expect(
      useLimsStore.getState().comments.find((x) => x.id === c.comment!.id)?.status,
    ).toBe("PENDING_MANAGER");
  });
});

describe("Stage4 — peykar expert scoping", () => {
  it("hides other-province unassigned and keeps assigned + domain unassigned", () => {
    asPersona("persona-expert");
    const expert = useLimsStore.getState().currentUser;
    const scoped = filterPeykarLogsForExpert(
      useLimsStore.getState().peykarLogs,
      useLimsStore.getState().inquiries,
      expert.id,
      expert.province,
    );
    const ids = scoped.map((l) => l.id);
    expect(ids).toContain("pkr-002"); // unassigned تهران
    expect(ids).toContain("pkr-005"); // assigned expertA FAILED
    expect(ids).not.toContain("pkr-001"); // unassigned قم
    expect(ids).not.toContain("pkr-003"); // SYNCED
  });
});

describe("Stage4 — expert access sweep", () => {
  it("blocks manager inbox, system settings/roles/messengers", () => {
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/manager/inbox")).toBe(false);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/manager/inquiry/x")).toBe(false);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/system/settings")).toBe(false);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/system/roles")).toBe(false);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/system/messengers")).toBe(false);
    expect(canAccessAdminPath("ROLE_EXPERT", "/admin/expert/inbox")).toBe(true);
  });

  it("deleteCategory blocks when active inquiries exist without migrate", () => {
    asPersona("persona-expert");
    // برگ دارای استعلام (نه والد با زیردسته)
    const blocked = useLimsStore.getState().deleteCategory("cat-disc");
    expect(blocked.ok).toBe(false);
    expect(blocked.blockedByInquiries).toBe(true);
  });
});

