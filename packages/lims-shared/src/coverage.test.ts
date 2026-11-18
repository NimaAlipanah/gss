import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACTIVE_STATUSES,
  DELIVERED_STATUSES,
  INQUIRY_STATUSES,
  LIMITS,
  ROLES,
  actorKind,
  canViewInquiry,
  capabilities,
  extensionOf,
  fieldAccess,
  slaLevel,
  transition,
  transitionComment,
  validateFiles,
  type ActorKind,
  type CommentAction,
  type CommentStatus,
  type FieldName,
  type InquiryAction,
  type InquiryStatus,
  type Role,
} from "./domain";
import {
  currentJalaliYear,
  formatJalali,
  jalaliYearRange,
  PROVINCES,
  normalizePersian,
  stripHtml,
  toEnDigits,
  toFaDigits,
  toGregorian,
  toJalali,
} from "./persian";
import {
  buildNationalCode,
  findBlockedContent,
  findPii,
  isValidNationalCode,
  jaccard,
  maskNationalCode,
  rankSimilar,
  tokens,
} from "./text";
import {
  assertPublicText,
  categorySchema,
  commentDecisionSchema,
  decisionSchema,
  fieldErrors,
  initialRejectSchema,
  reasonLabel,
  referSchema,
  releaseSchema,
  republishSchema,
  responseDraftSchema,
  submitSchema,
  unpublishSchema,
} from "./validation";

const ACTORS: ActorKind[] = ["APPLICANT", "EXPERT", "DIRECTOR", "ADMIN", "AUDITOR", "SYSTEM"];
const NOTE = "توضیح کافی برای این اقدام";
const ACTIONS: InquiryAction[] = [
  { type: "ACCEPT" },
  { type: "REJECT_INITIAL", reasonCode: "OUT_OF_SCOPE", note: NOTE },
  { type: "REJECT_INITIAL", reasonCode: "OTHER", note: NOTE },
  { type: "REJECT_INITIAL", note: NOTE },
  { type: "REJECT_INITIAL", reasonCode: "OUT_OF_SCOPE", note: "کم" },
  { type: "WITHDRAW" },
  { type: "SUBMIT_FOR_APPROVAL", responseLength: 80, hasLegalReference: true },
  { type: "SUBMIT_FOR_APPROVAL", responseLength: 49, hasLegalReference: true },
  { type: "SUBMIT_FOR_APPROVAL", responseLength: 80, hasLegalReference: false },
  { type: "APPROVE", isAuthor: false, isSubmitter: false },
  { type: "APPROVE", isAuthor: true, isSubmitter: false },
  { type: "APPROVE", isAuthor: false, isSubmitter: true },
  { type: "RETURN", reasonCode: "NEEDS_REVISION", note: NOTE },
  { type: "RETURN", reasonCode: "NEEDS_REVISION", note: "کوتاه" },
  { type: "RETURN", reasonCode: "NOPE", note: NOTE },
  { type: "REJECT_FINAL", reasonCode: "DUPLICATE", note: NOTE },
  { type: "REJECT_FINAL", reasonCode: "DUPLICATE", note: "کوتاه" },
  { type: "PUBLISH", publishToFaq: true },
  { type: "PUBLISH", publishToFaq: false },
  { type: "PUBLISH" },
  { type: "CLOSE_ANSWERED" },
  { type: "UNPUBLISH", note: NOTE },
  { type: "UNPUBLISH", note: "کوتاه" },
  { type: "REPUBLISH", superseded: false },
  { type: "REPUBLISH", superseded: true },
  { type: "EXPIRE" },
];

describe("full inquiry transition matrix", () => {
  it("keeps every status/action/actor pair inside the written rules", () => {
    let legal = 0;
    for (const from of INQUIRY_STATUSES) {
      for (const action of ACTIONS) {
        for (const actor of ACTORS) {
          const result = transition(from, action, actor);
          if (!result.ok) {
            assert.equal(typeof result.error, "string");
            assert.equal(typeof result.code, "string");
          } else {
            legal += 1;
            assert.ok(INQUIRY_STATUSES.includes(result.to));
            assert.notEqual(result.to, from);
          }
          if (from === "REJECTED" || from === "EXPIRED" || from === "CLOSED") {
            assert.equal(result.ok, false);
            if (!result.ok) assert.equal(result.code, "LOCKED");
          }
          if (from === "PUBLISHED" && action.type !== "UNPUBLISH") {
            assert.equal(result.ok, false);
          }
          if (from === "UNPUBLISHED" && action.type !== "REPUBLISH") {
            assert.equal(result.ok, false);
          }
          if (from === "APPROVED" && action.type !== "PUBLISH" && action.type !== "CLOSE_ANSWERED") {
            assert.equal(result.ok, false);
          }
          if (result.ok && action.type === "PUBLISH") {
            assert.equal(actor, "SYSTEM");
            assert.equal(from, "APPROVED");
            assert.equal(result.to, "PUBLISHED");
          }
          if (result.ok && action.type === "CLOSE_ANSWERED") {
            assert.equal(result.to, "CLOSED");
            assert.equal(actor, "SYSTEM");
          }
          if (result.ok && action.type === "EXPIRE") {
            assert.equal(result.to, "EXPIRED");
            assert.ok(ACTIVE_STATUSES.includes(from));
            assert.equal(actor, "SYSTEM");
          }
          if (result.ok && action.type === "WITHDRAW") {
            assert.equal(result.to, "CLOSED");
            assert.equal(from, "SUBMITTED");
            assert.equal(actor, "APPLICANT");
          }
        }
      }
    }
    assert.equal(legal, 19);
  });

  it("names the gates the RFP and the decisions keep separate", () => {
    const other = transition("SUBMITTED", { type: "REJECT_INITIAL", reasonCode: "OTHER", note: "کوتاه" }, "EXPERT");
    assert.equal(other.ok, false);
    if (!other.ok) assert.equal(other.code, "NOTE_REQUIRED");
    const tiny = transition("SUBMITTED", { type: "REJECT_INITIAL", reasonCode: "DUPLICATE", note: "کم" }, "EXPERT");
    assert.equal(tiny.ok, false);
    const withdrawLate = transition("IN_REVIEW", { type: "WITHDRAW" }, "APPLICANT");
    assert.equal(withdrawLate.ok, false);
    const withdrawStaff = transition("SUBMITTED", { type: "WITHDRAW" }, "EXPERT");
    assert.equal(withdrawStaff.ok, false);
    if (!withdrawStaff.ok) assert.equal(withdrawStaff.code, "FORBIDDEN");
    const privateClose = transition("APPROVED", { type: "CLOSE_ANSWERED" }, "SYSTEM");
    assert.equal(privateClose.ok && privateClose.to, "CLOSED");
    const hiddenPublish = transition("APPROVED", { type: "PUBLISH", publishToFaq: false }, "SYSTEM");
    assert.equal(hiddenPublish.ok, false);
    if (!hiddenPublish.ok) assert.equal(hiddenPublish.code, "PUBLISH_GUARD");
    const submitter = transition("PENDING_APPROVAL", { type: "APPROVE", isAuthor: false, isSubmitter: true }, "DIRECTOR");
    assert.equal(submitter.ok, false);
    if (!submitter.ok) assert.equal(submitter.code, "SEGREGATION_OF_DUTIES");
    const unpublish = transition("PUBLISHED", { type: "UNPUBLISH", note: NOTE }, "DIRECTOR");
    assert.equal(unpublish.ok && unpublish.to, "UNPUBLISHED");
    const systemUnpublish = transition("PUBLISHED", { type: "UNPUBLISH", note: NOTE }, "SYSTEM");
    assert.equal(systemUnpublish.ok, true);
    const expertUnpublish = transition("PUBLISHED", { type: "UNPUBLISH", note: NOTE }, "EXPERT");
    assert.equal(expertUnpublish.ok, false);
    const again = transition("UNPUBLISHED", { type: "REPUBLISH" }, "DIRECTOR");
    assert.equal(again.ok && again.to, "PUBLISHED");
    const dead = transition("UNPUBLISHED", { type: "REPUBLISH", superseded: true }, "DIRECTOR");
    assert.equal(dead.ok, false);
    if (!dead.ok) assert.equal(dead.code, "SUPERSEDED");
    const earlyExpire = transition("APPROVED", { type: "EXPIRE" }, "SYSTEM");
    assert.equal(earlyExpire.ok, false);
  });
});

describe("full comment transition matrix", () => {
  const statuses: CommentStatus[] = ["PENDING_EXPERT", "PENDING_MANAGER", "APPROVED", "REJECTED"];
  const actions: CommentAction[] = ["EXPERT_APPROVE", "EXPERT_REJECT", "REFER", "MANAGER_APPROVE", "MANAGER_REJECT", "SUGGEST_UNPUBLISH"];

  it("covers both levels, both terminals, and the no-op suggestion", () => {
    for (const from of statuses) {
      for (const action of actions) {
        for (const actor of ACTORS) {
          const result = transitionComment(from, action, actor, NOTE);
          if (action === "SUGGEST_UNPUBLISH") assert.equal(result.ok, false);
          if (from === "APPROVED" || from === "REJECTED") {
            if (action !== "SUGGEST_UNPUBLISH") {
              assert.equal(result.ok, false);
              if (!result.ok) assert.equal(result.code, "LOCKED");
            }
          }
          if (result.ok) assert.ok(["APPROVED", "REJECTED", "PENDING_MANAGER"].includes(result.to));
        }
      }
    }
    const short = transitionComment("PENDING_EXPERT", "EXPERT_REJECT", "EXPERT", "نه");
    assert.equal(short.ok, false);
    if (!short.ok) assert.equal(short.code, "NOTE_REQUIRED");
    const managerShort = transitionComment("PENDING_MANAGER", "MANAGER_REJECT", "DIRECTOR", "نه");
    assert.equal(managerShort.ok, false);
    assert.equal(transitionComment("PENDING_MANAGER", "MANAGER_REJECT", "DIRECTOR", "دلیل رد مدیرکل").to, "REJECTED");
    assert.equal(transitionComment("PENDING_EXPERT", "MANAGER_APPROVE", "EXPERT").ok, false);
    assert.equal(transitionComment("PENDING_MANAGER", "EXPERT_APPROVE", "DIRECTOR").ok, false);
    assert.equal(transitionComment("PENDING_EXPERT", "REFER", "DIRECTOR").ok, false);
  });
});

describe("field access and view matrix", () => {
  const fields: FieldName[] = [
    "title",
    "description",
    "category",
    "attachments",
    "applicantContact",
    "responseText",
    "legalReferences",
    "returnNote",
    "rejectReason",
    "status",
    "trackingCode",
    "sla",
    "revisionCount",
    "signature",
    "hrm",
    "tags",
  ];

  it("returns only hidden, read, or write for every role and field", () => {
    for (const role of ROLES) {
      for (const field of fields) {
        for (const status of INQUIRY_STATUSES) {
          const access = fieldAccess({ role, field, status, isAssignee: true, responseLocked: false });
          assert.ok(access === "hidden" || access === "read" || access === "write");
        }
      }
    }
  });

  it("keeps delivered answers visible and drafts hidden", () => {
    for (const status of DELIVERED_STATUSES) {
      assert.equal(fieldAccess({ role: "CULTURAL", field: "responseText", status, isAssignee: false, responseLocked: false }), "read");
      assert.equal(fieldAccess({ role: "CULTURAL", field: "signature", status, isAssignee: false, responseLocked: false }), "read");
    }
    assert.equal(fieldAccess({ role: "CULTURAL", field: "responseText", status: "SUBMITTED", isAssignee: false, responseLocked: false }), "hidden");
    assert.equal(fieldAccess({ role: "AUDITOR", field: "responseText", status: "SUBMITTED", isAssignee: false, responseLocked: false }), "hidden");
    assert.equal(fieldAccess({ role: "AUDITOR", field: "responseText", status: "IN_REVIEW", isAssignee: false, responseLocked: false }), "read");
    assert.equal(fieldAccess({ role: "CULTURAL", field: "applicantContact", status: "PUBLISHED", isAssignee: false, responseLocked: false }), "read");
    assert.equal(fieldAccess({ role: "STUDENT", field: "applicantContact", status: "SUBMITTED", isAssignee: false, responseLocked: false }), "read");
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "hrm", status: "IN_REVIEW", isAssignee: false, responseLocked: false }), "hidden");
    assert.equal(fieldAccess({ role: "DIRECTOR_GENERAL", field: "hrm", status: "PUBLISHED", isAssignee: false, responseLocked: false }), "hidden");
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "rejectReason", status: "SUBMITTED", isAssignee: true, responseLocked: false }), "write");
    assert.equal(fieldAccess({ role: "DIRECTOR_GENERAL", field: "rejectReason", status: "PENDING_APPROVAL", isAssignee: false, responseLocked: false }), "write");
    assert.equal(fieldAccess({ role: "LEGAL_EXPERT", field: "returnNote", status: "RETURNED", isAssignee: true, responseLocked: false }), "read");
    assert.equal(fieldAccess({ role: "CULTURAL", field: "tags", status: "SUBMITTED", isAssignee: false, responseLocked: false }), "read");
  });

  it("limits who can open a case", () => {
    const inquiry = {
      submitterId: "owner",
      assignedExpertId: "exp",
      province: "اصفهان",
      status: "IN_REVIEW" as InquiryStatus,
    };
    assert.equal(canViewInquiry({ id: "a", role: "ADMIN", scope: "NATIONAL", province: null }, inquiry), true);
    assert.equal(canViewInquiry({ id: "a", role: "AUDITOR", scope: "NATIONAL", province: null }, inquiry), true);
    assert.equal(canViewInquiry({ id: "a", role: "DIRECTOR_GENERAL", scope: "NATIONAL", province: null }, inquiry), true);
    assert.equal(canViewInquiry({ id: "exp", role: "LEGAL_EXPERT", scope: "PROVINCE", province: "تهران" }, inquiry), true);
    assert.equal(canViewInquiry({ id: "other", role: "LEGAL_EXPERT", scope: "NATIONAL", province: null }, inquiry), false);
    assert.equal(
      canViewInquiry({ id: "other", role: "LEGAL_EXPERT", scope: "NATIONAL", province: null }, { ...inquiry, status: "PUBLISHED" }),
      true,
    );
    assert.equal(
      canViewInquiry({ id: "other", role: "LEGAL_EXPERT", scope: "NATIONAL", province: null }, { ...inquiry, status: "UNPUBLISHED" }),
      true,
    );
    const pool = { ...inquiry, status: "SUBMITTED" as InquiryStatus, assignedExpertId: null };
    assert.equal(canViewInquiry({ id: "other", role: "LEGAL_EXPERT", scope: "NATIONAL", province: null }, pool), true);
    assert.equal(canViewInquiry({ id: "other", role: "LEGAL_EXPERT", scope: "PROVINCE", province: "اصفهان" }, pool), true);
    assert.equal(canViewInquiry({ id: "other", role: "LEGAL_EXPERT", scope: "PROVINCE", province: "تهران" }, pool), false);
    assert.equal(canViewInquiry({ id: "owner", role: "CULTURAL", scope: "PROVINCE", province: "تهران" }, inquiry), true);
    assert.equal(canViewInquiry({ id: "stranger", role: "STUDENT", scope: "PROVINCE", province: "تهران" }, inquiry), false);
  });
});

describe("capability matrix", () => {
  const base = {
    isAssignee: false,
    assignedExpertId: null as string | null,
    inScope: true,
    isOwner: false,
    isAuthor: false,
    responseLocked: false,
    archived: false,
    authenticated: true,
  };

  it("opens each action only on its status and role", () => {
    const owner = capabilities({
      ...base,
      role: "CULTURAL",
      status: "SUBMITTED",
      isOwner: true,
      source: "PORTAL",
      withdrawEnabled: true,
    });
    assert.equal(owner.withdraw, true);
    assert.equal(owner.accept, false);
    assert.equal(
      capabilities({ ...base, role: "CULTURAL", status: "SUBMITTED", isOwner: true, source: "PORTAL", withdrawEnabled: false }).withdraw,
      false,
    );
    assert.equal(
      capabilities({ ...base, role: "CULTURAL", status: "IN_REVIEW", isOwner: true, source: "PORTAL" }).withdraw,
      false,
    );
    assert.equal(capabilities({ ...base, role: "CULTURAL", status: "SUBMITTED", isOwner: true, authenticated: false, source: "PORTAL" }).withdraw, false);

    const assignee = capabilities({
      ...base,
      role: "LEGAL_EXPERT",
      status: "SUBMITTED",
      isAssignee: true,
      assignedExpertId: "exp",
    });
    assert.equal(assignee.rejectInitial, true);
    assert.equal(assignee.release, true);
    assert.equal(assignee.refer, false);
    const referred = capabilities({
      ...base,
      role: "LEGAL_EXPERT",
      status: "IN_REVIEW",
      isAssignee: true,
      assignedExpertId: "exp",
      expertToExpert: true,
    });
    assert.equal(referred.refer, true);
    assert.equal(referred.editResponse, true);
    assert.equal(referred.submitForApproval, true);
    assert.equal(
      capabilities({ ...base, role: "LEGAL_EXPERT", status: "RETURNED", isAssignee: true, expertToExpert: true }).refer,
      true,
    );
    assert.equal(capabilities({ ...base, role: "LEGAL_EXPERT", status: "PENDING_APPROVAL", isAssignee: true, expertToExpert: true }).refer, false);
    assert.equal(capabilities({ ...base, role: "LEGAL_EXPERT", status: "IN_REVIEW", isAssignee: true, inScope: false }).editResponse, false);

    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "IN_REVIEW" }).reassign, true);
    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "RETURNED" }).reassign, true);
    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "PENDING_APPROVAL" }).reassign, false);
    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "PUBLISHED" }).unpublish, true);
    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "UNPUBLISHED" }).republish, true);
    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "UNPUBLISHED", superseded: true }).republish, false);
    for (const status of ["PUBLISHED", "REJECTED", "EXPIRED", "CLOSED"] as InquiryStatus[]) {
      assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status }).archive, true);
      assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status, archived: true }).archive, false);
    }
    assert.equal(capabilities({ ...base, role: "LEGAL_EXPERT", status: "PUBLISHED" }).archive, false);
    assert.equal(
      capabilities({
        ...base,
        role: "CULTURAL",
        status: "CLOSED",
        isOwner: true,
        closeReason: "ANSWERED_NOT_PUBLISHED",
      }).rate,
      true,
    );
    assert.equal(capabilities({ ...base, role: "CULTURAL", status: "CLOSED", isOwner: true, closeReason: "WITHDRAWN" }).rate, false);
    assert.equal(capabilities({ ...base, role: "STUDENT", status: "PUBLISHED" }).comment, true);
    assert.equal(capabilities({ ...base, role: "DIRECTOR_GENERAL", status: "PUBLISHED" }).comment, false);
  });
});

describe("files, calendar, identity, and form gates", () => {
  it("rejects empty, unknown, and oversized files", () => {
    assert.equal(extensionOf("noext"), "");
    assert.equal(extensionOf("Scan.DOCX"), "docx");
    assert.equal(validateFiles([]), null);
    assert.equal(validateFiles([{ name: "empty.pdf", size: 0 }]), "فرمت یا حجم فایل مجاز نیست");
    assert.equal(validateFiles([{ name: "memo.docx", size: 20 }]), null);
  });

  it("round-trips a Jalali year and formats Tehran time", () => {
    for (let month = 1; month <= 12; month += 1) {
      const [gy, gm, gd] = toGregorian(1404, month, 1);
      assert.deepEqual(toJalali(gy, gm, gd), [1404, month, 1]);
    }
    const leap = toGregorian(1403, 12, 30);
    assert.deepEqual(toJalali(leap[0], leap[1], leap[2]), [1403, 12, 30]);
    const range = jalaliYearRange(1404);
    assert.ok(range.start < range.end);
    assert.equal(formatJalali("not-a-date"), "—");
    assert.match(formatJalali(new Date("2025-03-21T00:30:00Z"), true), /۱۴۰۴/);
    assert.equal(currentJalaliYear(new Date("2025-03-20T20:00:00Z")), 1403);
    assert.equal(toEnDigits("۰۱۲٣٤"), "01234");
    assert.equal(toFaDigits(10), "۱۰");
    assert.equal(normalizePersian("ك\u200cي «الف»"), "ک ی الف");
    assert.equal(stripHtml("<p>سلام</p>"), "سلام");
    assert.equal(PROVINCES.length, 31);
    assert.ok(PROVINCES.includes("تهران"));
  });

  it("masks identity, blocks PII, and ranks only close questions", () => {
    assert.throws(() => buildNationalCode("12"), /nine digits/);
    assert.equal(maskNationalCode("123"), "**********");
    const code = buildNationalCode("008457123");
    assert.equal(isValidNationalCode(code), true);
    assert.match(maskNationalCode(code), /^\d{3}\*\*\*\*\d{3}$/);
    assert.equal(jaccard("", "انتقال"), 0);
    assert.equal(tokens("و در به").size, 0);
    assert.equal(findPii("نامه به a@medu.ir", "فاطمه نوری"), "نشانی ایمیل در متن عمومی مجاز نیست");
    assert.equal(findPii("تماس ۰۹۱۲۱۲۳۴۵۶۷", "فاطمه نوری"), "شماره تماس در متن عمومی مجاز نیست");
    assert.equal(findPii(`کد ${code}`, "فاطمه نوری"), "کد ملی در متن عمومی مجاز نیست");
    assert.equal(findPii("پرسش فاطمه نوری درباره انتقال", "فاطمه نوری"), "نام متقاضی در متن عمومی مجاز نیست");
    assert.equal(findPii("شرایط انتقال آزمایشی", "فاطمه نوری"), null);
    assert.ok(findBlockedContent("این لعنتی است"));
    assert.equal(rankSimilar("تعطیلی", [{ id: "x", title: "انتقال فرهنگی بین مناطق", description: "استخدام" }]).length, 0);
    const ranked = rankSimilar(
      "انتقال فرهنگی",
      [
        { id: "a", title: "انتقال فرهنگی", description: "انتقال فرهنگی" },
        { id: "b", title: "انتقال فرهنگی مناطق", description: "انتقال" },
      ],
      1,
    );
    assert.equal(ranked.length, 1);
    assert.equal(ranked[0]?.id, "a");
  });

  it("checks the decision, publication, and category schemas", () => {
    assert.equal(
      decisionSchema.safeParse({ decision: "APPROVE", confirmSign: true, publishToFaq: false, responseVersionId: "v1" }).success,
      true,
    );
    assert.equal(decisionSchema.safeParse({ decision: "APPROVE", confirmSign: false, publishToFaq: true, responseVersionId: "v1" }).success, false);
    const returned = decisionSchema.safeParse({ decision: "RETURN", reasonCode: "OTHER", note: "کوتاه" });
    assert.equal(returned.success, false);
    assert.equal(decisionSchema.safeParse({ decision: "REJECT", reasonCode: "OUT_OF_SCOPE", note: NOTE }).success, true);
    assert.equal(initialRejectSchema.safeParse({ reasonCode: "OTHER" }).success, true);
    assert.equal(referSchema.safeParse({ toExpertId: "", note: NOTE }).success, false);
    assert.equal(releaseSchema.safeParse({ reason: "کوتاه" }).success, false);
    assert.equal(unpublishSchema.safeParse({ reasonCode: "LAW_CHANGED", note: NOTE }).success, true);
    assert.equal(republishSchema.safeParse({ note: "کوتاه" }).success, false);
    const draft = responseDraftSchema.safeParse({ text: "ن".repeat(15001), references: [] });
    assert.equal(draft.success, false);
    const submit = submitSchema.safeParse({});
    assert.equal(submit.success && submit.data.publishProposed, false);
    assert.equal(categorySchema.safeParse({ name: "ا" }).success, false);
    assert.equal(categorySchema.safeParse({ name: "انتقال درون‌استانی" }).success, true);
    const blocked = commentDecisionSchema.safeParse({ action: "EXPERT_APPROVE", expertReply: "این فحش است" });
    assert.equal(blocked.success, false);
    if (!blocked.success) assert.match(fieldErrors(blocked.error).expertReply, /نامناسب/);
    const longReply = commentDecisionSchema.safeParse({ action: "EXPERT_REJECT", expertReply: "ن".repeat(2001) });
    assert.equal(longReply.success, false);
    assert.equal(assertPublicText({ publishProposed: false, publicTitle: "ک" }), null);
    assert.match(assertPublicText({ publishProposed: true, publicTitle: "کوتاه", publicQuestion: NOTE }) ?? "", /عنوان عمومی/);
    assert.match(
      assertPublicText({
        publishProposed: true,
        publicTitle: "عنوان عمومی انتقال",
        publicQuestion: "شرایط انتقال آزمایشی نیروی آموزشی بین مناطق طبق کدام مقرره بررسی می‌شود؟",
      }, "نیرو آموزشی") ?? "",
      /^$/,
    );
    assert.equal(
      assertPublicText({
        publishProposed: true,
        publicTitle: "عنوان عمومی با a@medu.ir",
        publicQuestion: "شرایط انتقال آزمایشی نیروی آموزشی بین مناطق طبق کدام مقرره بررسی می‌شود؟",
      }),
      "نشانی ایمیل در متن عمومی مجاز نیست",
    );
    assert.equal(reasonLabel("reject", "OUT_OF_SCOPE").length > 0, true);
    assert.equal(reasonLabel("return", "MISSING"), "MISSING");
    assert.equal(actorKind("CULTURAL"), "APPLICANT");
    assert.equal(actorKind("STUDENT"), "APPLICANT");
    assert.equal(actorKind("CULTURAL"), "APPLICANT");
    assert.equal(actorKind("AUDITOR"), "AUDITOR");
    assert.equal(LIMITS.commentsPerDay, 3);
    assert.equal(LIMITS.totalDays, 30);
    const now = new Date("2026-11-13T12:00:00Z");
    assert.equal(slaLevel(new Date(now.getTime() - 26 * 86_400_000), "RETURNED", 30, now), "red");
    assert.equal(slaLevel(now, "UNPUBLISHED", 30, now), "closed");
  });
});
