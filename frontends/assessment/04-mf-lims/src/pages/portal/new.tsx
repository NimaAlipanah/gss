import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IdCard, Info, ShieldCheck, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { FileUploadBox } from "@/components/portal/FileUploadBox";
import {
  CharacterCounterInput,
  CharacterCounterTextarea,
  SectionCard,
} from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  enterFadeUpVariants,
  enterTransition,
  staggerContainer,
} from "@/components/ui/motion-presets";
import { MultiStepForm } from "@/components/ui/multi-step-form";
import { OnboardingDialog } from "@/components/ui/onboarding-dialog";
import { toast } from "@/components/ui/toast";
import { toPersianDigits } from "@/lib/persian";
import { SIMILARITY_HARD_BLOCK_MESSAGE } from "@/lib/similarity";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { ApplicantType, Attachment, HeirRelation, Inquiry } from "@/types";
import { APPLICANT_TYPE_LABELS, HEIR_RELATION_LABELS } from "@/types";

const APPLICANT_OPTIONS: ApplicantType[] = ["TEACHER", "STUDENT", "HEIR", "PUBLIC"];

const DIFFERENTIATION_PILLS = [
  "شرایط استخدامی متفاوت (رسمی/پیمانی/قراردادی)",
  "بازه زمانی و تاریخ وقوع متفاوت",
  "مرجع قانونی مورد استناد متفاوت",
  "وضعیت خدمت/استان محل خدمت متفاوت",
  "مخاطب حکم یا ذی‌نفع متفاوت",
] as const;

const fieldControl =
  "h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)] shadow-[var(--elevation-card-shadow)] transition-[border-color,box-shadow] duration-[var(--motion-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30";

export default function PortalNewInquiryPage() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const user = useLimsStore((s) => s.currentUser);
  const categories = useLimsStore((s) => s.categories);
  const setApplicantType = useLimsStore((s) => s.setApplicantType);
  const findSimilarityMatch = useLimsStore((s) => s.findSimilarityMatch);
  const findDuplicateRecentInquiry = useLimsStore((s) => s.findDuplicateRecentInquiry);
  const submitInquiry = useLimsStore((s) => s.submitInquiry);

  const [step, setStep] = useState(0);
  const [applicantType, setLocalApplicantType] = useState<ApplicantType>(
    user.applicant_type ?? "TEACHER",
  );
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [captchaA] = useState(() => Math.floor(Math.random() * 8) + 2);
  const [captchaB] = useState(() => Math.floor(Math.random() * 8) + 1);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [deceasedNationalId, setDeceasedNationalId] = useState("");
  const [deceasedFullName, setDeceasedFullName] = useState("");
  const [deceasedPersonnelCode, setDeceasedPersonnelCode] = useState("");
  const [deceasedLastProvince, setDeceasedLastProvince] = useState("");
  const [heirRelation, setHeirRelation] = useState<HeirRelation>("CHILD");
  const [probateFiles, setProbateFiles] = useState<Attachment[]>([]);
  const [deathCertFiles, setDeathCertFiles] = useState<Attachment[]>([]);

  const [similarityOpen, setSimilarityOpen] = useState(false);
  const [similarInquiry, setSimilarInquiry] = useState<Inquiry | null>(null);
  const [similarityStep, setSimilarityStep] = useState(0);
  const [selectedPills, setSelectedPills] = useState<string[]>([]);
  const [submitUnlockedAfterDiff, setSubmitUnlockedAfterDiff] = useState(false);
  const [blockReason, setBlockReason] = useState<"similarity" | "duplicate" | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [createdInquiry, setCreatedInquiry] = useState<Inquiry | null>(null);

  const isHeir = applicantType === "HEIR";

  const step0Valid = Boolean(applicantType) && Boolean(categoryId);
  const step1Valid = isHeir
    ? deceasedNationalId.trim().length === 10 &&
      deceasedFullName.trim().length >= 3 &&
      probateFiles.length > 0
    : true;
  const step2Valid =
    title.trim().length >= 10 &&
    body.trim().length >= 50 &&
    Number(captchaAnswer) === captchaA + captchaB;

  const canSubmit = useMemo(() => {
    const base =
      title.trim().length >= 10 &&
      body.trim().length >= 50 &&
      Boolean(categoryId) &&
      Number(captchaAnswer) === captchaA + captchaB;
    if (!isHeir) return base;
    return (
      base &&
      deceasedNationalId.trim().length === 10 &&
      deceasedFullName.trim().length >= 3 &&
      probateFiles.length > 0
    );
  }, [
    title,
    body,
    categoryId,
    captchaAnswer,
    captchaA,
    captchaB,
    isHeir,
    deceasedNationalId,
    deceasedFullName,
    probateFiles.length,
  ]);

  const onApplicantChange = (type: ApplicantType) => {
    setLocalApplicantType(type);
    setApplicantType(type);
    setStep(0);
  };

  const persistInquiry = (overrideSimilar: boolean) => {
    const inquiry = submitInquiry({
      title,
      question_text: body,
      category_id: categoryId,
      applicant_type: applicantType,
      attachments: [...attachments, ...probateFiles],
      heir: isHeir
        ? {
            deceased_national_id: deceasedNationalId.trim(),
            deceased_full_name: deceasedFullName.trim(),
            deceased_personnel_code: deceasedPersonnelCode.trim() || undefined,
            deceased_last_province: deceasedLastProvince.trim() || undefined,
            heir_relation: heirRelation,
            probate_doc_url: probateFiles[0]?.file_url ?? "#",
            death_certificate_url: deathCertFiles[0]?.file_url,
          }
        : undefined,
      is_similar_override: overrideSimilar || undefined,
      similar_inquiry_id: overrideSimilar ? similarInquiry?.id : undefined,
    });
    setCreatedInquiry(inquiry);
    setSimilarityOpen(false);
    setSuccessOpen(true);
    toast("استعلام با موفقیت ثبت شد.", { tone: "success" });
  };

  const appendDifferentiation = (pills: string[]) => {
    if (!pills.length) return body;
    const block = [
      "",
      "— تمایز ساختاری نسبت به پاسخ موجود —",
      ...pills.map((p) => `• ${p}`),
    ].join("\n");
    if (body.includes("— تمایز ساختاری نسبت به پاسخ موجود —")) {
      return `${body.split("— تمایز ساختاری نسبت به پاسخ موجود —")[0].trim()}\n${block}`;
    }
    return `${body.trim()}\n${block}`;
  };

  const handleSubmit = () => {
    setFormError(null);
    if (!canSubmit) {
      setFormError("لطفاً فیلدهای الزامی و کپچا را به‌درستی تکمیل کنید.");
      return;
    }

    const dup = findDuplicateRecentInquiry(categoryId);
    if (dup && !submitUnlockedAfterDiff) {
      setSimilarInquiry(dup);
      setBlockReason("duplicate");
      setSelectedPills([]);
      setSubmitUnlockedAfterDiff(false);
      setSimilarityStep(0);
      setSimilarityOpen(true);
      return;
    }

    const match = findSimilarityMatch(title, body);
    if (match && !submitUnlockedAfterDiff) {
      setSimilarInquiry(match.inquiry);
      setBlockReason("similarity");
      setSelectedPills([]);
      setSubmitUnlockedAfterDiff(false);
      setSimilarityStep(0);
      setSimilarityOpen(true);
      return;
    }

    persistInquiry(Boolean(submitUnlockedAfterDiff && similarInquiry));
  };

  const togglePill = (pill: string) => {
    setSelectedPills((prev) =>
      prev.includes(pill) ? prev.filter((p) => p !== pill) : [...prev, pill],
    );
    setSubmitUnlockedAfterDiff(false);
  };

  const reEvaluateAfterDifferentiation = () => {
    if (selectedPills.length === 0) {
      setFormError("حداقل یک تمایز ساختاری را انتخاب کنید.");
      return;
    }
    const nextBody = appendDifferentiation(selectedPills);
    setBody(nextBody);
    const match = findSimilarityMatch(title, nextBody);
    if (match && match.score >= 0.9) {
      setSimilarInquiry(match.inquiry);
      setSubmitUnlockedAfterDiff(false);
      setFormError(SIMILARITY_HARD_BLOCK_MESSAGE);
      return;
    }
    setSubmitUnlockedAfterDiff(true);
    setFormError(null);
    setSimilarityStep(1);
  };

  const steps = [
    {
      id: "type",
      title: "نوع و دسته",
      description: "نوع متقاضی و دسته‌بندی حقوقی را مشخص کنید.",
      isValid: step0Valid,
      content: (
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">نوع متقاضی</label>
            <select
              className={fieldControl}
              value={applicantType}
              onChange={(event) => onApplicantChange(event.target.value as ApplicantType)}
            >
              {APPLICANT_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type === "PUBLIC" ? "عموم مردم" : APPLICANT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">دسته‌بندی موضوعی</label>
            <select
              className={fieldControl}
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>
          {isHeir ? (
            <p className="rounded-[var(--radius-control)] border border-[color:var(--color-warn)]/30 bg-[color:var(--color-warn-bg)] px-3 py-2 text-xs leading-5 text-status-warning-fg">
              با انتخاب «وراث»، مرحله احراز وراثت (متوفی، نسبت و مدارک) فعال می‌شود.
            </p>
          ) : null}
        </div>
      ),
    },
    ...(isHeir
      ? [
          {
            id: "heir",
            title: "احراز وراثت",
            description: "مشخصات فرهنگی متوفی و مدارک احراز وراثت را تکمیل کنید.",
            isValid: step1Valid,
            content: (
              <div className="space-y-4">
                <div className="rounded-[var(--radius-card)] border border-border bg-surface-2/70 p-3.5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <UserRound className="h-4 w-4 text-brand" />
                    <p className="text-sm font-semibold">مشخصات متوفی</p>
                    <Badge tone="warning" className="text-[10px]">
                      الزامی برای وراث
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    <CharacterCounterInput
                      label="کد ملی متوفی"
                      required
                      value={deceasedNationalId}
                      onChange={setDeceasedNationalId}
                      maxLength={10}
                      hint="۱۰ رقم معتبر"
                    />
                    <CharacterCounterInput
                      label="نام و نام خانوادگی متوفی"
                      required
                      value={deceasedFullName}
                      onChange={setDeceasedFullName}
                      minLength={3}
                      maxLength={120}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-sm font-medium">
                          کد پرسنلی متوفی (اختیاری)
                        </label>
                        <Input
                          value={deceasedPersonnelCode}
                          onChange={(event) => setDeceasedPersonnelCode(event.target.value)}
                          placeholder="در صورت اطلاع"
                          className="rounded-[var(--radius-control)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium">
                          آخرین استان محل خدمت (اختیاری)
                        </label>
                        <Input
                          value={deceasedLastProvince}
                          onChange={(event) => setDeceasedLastProvince(event.target.value)}
                          placeholder="مثال: تهران"
                          className="rounded-[var(--radius-control)]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-[var(--radius-card)] border border-border bg-surface p-3.5">
                  <p className="mb-2 text-sm font-semibold">نسبت با متوفی</p>
                  <select
                    className={fieldControl}
                    value={heirRelation}
                    onChange={(event) => setHeirRelation(event.target.value as HeirRelation)}
                  >
                    {(Object.keys(HEIR_RELATION_LABELS) as HeirRelation[]).map((key) => (
                      <option key={key} value={key}>
                        {HEIR_RELATION_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3 rounded-[var(--radius-card)] border border-dashed border-border bg-surface-2/40 p-3.5">
                  <p className="text-sm font-semibold">مدارک وراثت</p>
                  <FileUploadBox
                    label="گواهی انحصار وراثت / حکم قیمومیت (الزامی)"
                    files={probateFiles}
                    onChange={setProbateFiles}
                    multiple={false}
                  />
                  <FileUploadBox
                    label="گواهی فوت (اختیاری)"
                    files={deathCertFiles}
                    onChange={setDeathCertFiles}
                    multiple={false}
                  />
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      id: "content",
      title: "متن و پیوست",
      description: "عنوان، شرح کامل و مدارک اختیاری را ثبت کنید.",
      isValid: step2Valid,
      content: (
        <div className="space-y-3">
          <CharacterCounterInput
            label="عنوان استعلام"
            required
            value={title}
            onChange={setTitle}
            minLength={10}
            maxLength={200}
            placeholder="حداقل ۱۰ کاراکتر"
          />
          <CharacterCounterTextarea
            label="شرح کامل استعلام"
            required
            value={body}
            onChange={setBody}
            minLength={50}
            maxLength={15000}
            placeholder="جزئیات پرونده را با دقت بنویسید..."
          />
          <FileUploadBox files={attachments} onChange={setAttachments} label="پیوست اختیاری مدارک" />
          <div className="rounded-[var(--radius-card)] border border-border bg-surface-2 p-3.5">
            <p className="mb-1.5 text-sm font-medium">کپچا</p>
            <p className="mb-2 text-sm text-muted">
              حاصل جمع {toPersianDigits(captchaA)} + {toPersianDigits(captchaB)} را وارد کنید
            </p>
            <Input
              value={captchaAnswer}
              onChange={(event) => setCaptchaAnswer(event.target.value)}
              inputMode="numeric"
              className="max-w-[160px] rounded-[var(--radius-control)]"
              placeholder="پاسخ"
            />
          </div>
          {formError ? <p className="text-sm text-status-danger-fg">{formError}</p> : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <motion.header
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <h1 className="text-xl font-bold sm:text-2xl">ثبت استعلام حقوقی جدید</h1>
        <p className="mt-1 text-sm text-muted">
          اطلاعات هویتی از SSO خوانده می‌شود؛ فقط فیلدهای استعلام را تکمیل کنید.
        </p>
        <div className="mt-3 flex items-start gap-2 rounded-[var(--radius-card)] border border-[color:var(--color-info)]/30 bg-[color:var(--color-info-bg)] px-3 py-2.5 text-xs leading-5 text-status-draft-fg">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            نکته SSO: نام، کد ملی و استان از نشست یکپارچه پر می‌شوند و در این فرم قابل ویرایش نیستند.
          </p>
        </div>
      </motion.header>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard title="اطلاعات کاربر (SSO / فقط خواندنی)" icon={IdCard}>
          <motion.div
            className="grid gap-3 sm:grid-cols-3"
            variants={staggerContainer}
            initial={reduceMotion ? false : "hidden"}
            animate="show"
          >
            <ReadonlyField label="نام و نام خانوادگی" value={user.full_name} />
            <ReadonlyField label="کد ملی" value={toPersianDigits(user.hrm.national_id)} />
            <ReadonlyField label="استان" value={user.province} />
          </motion.div>
        </SectionCard>
      </motion.div>

      <motion.div
        variants={enterFadeUpVariants}
        initial={reduceMotion ? false : "hidden"}
        animate="show"
        transition={enterTransition}
      >
        <SectionCard
          title="فرم چندمرحله‌ای ثبت استعلام"
          description={
            isHeir
              ? "مراحل: نوع‌ودسته → احراز وراثت → متن‌وپیوست"
              : "مراحل: نوع‌ودسته → متن‌وپیوست"
          }
        >
          <MultiStepForm
            steps={steps}
            currentStep={step}
            onStepChange={setStep}
            onSubmit={handleSubmit}
            submitLabel="ثبت و ارسال"
            className="[&_button:disabled]:opacity-45 [&_button:disabled]:saturate-50"
          />
          <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate("/portal")}
              className="disabled:opacity-45"
            >
              انصراف
            </Button>
            <p className="self-center text-[11px] text-muted">
              مرحله بعد / قبل داخل استپر · انصراف به پایگاه دانش بازمی‌گردد
            </p>
          </div>
        </SectionCard>
      </motion.div>

      <OnboardingDialog
        open={similarityOpen}
        tone="warning"
        title="مسدودسازی ثبت به‌دلیل تشابه / تکرار"
        subtitle={SIMILARITY_HARD_BLOCK_MESSAGE}
        steps={[
          {
            id: "warn",
            title:
              blockReason === "duplicate"
                ? "تکرار کدملی + دسته در ۷ روز اخیر"
                : "تشابه محتوایی ≥ ۹۰٪ با بانک دانش",
            description: similarInquiry ? (
              <div className="space-y-3">
                <p className="rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger-bg)] px-3 py-2 text-xs leading-6 text-status-danger-fg">
                  {SIMILARITY_HARD_BLOCK_MESSAGE}
                </p>
                <p className="text-sm leading-7">
                  استعلام «{similarInquiry.title}» — مسیر الف: پذیرش پاسخ موجود · مسیر ب: تمایز ساختاری
                </p>
                <div className="rounded-[var(--radius-card)] border border-[color:var(--color-warn)]/30 bg-[color:var(--color-background)] p-3 text-xs leading-6 shadow-[var(--elevation-card-shadow)]">
                  <p className="mb-1 text-[11px] font-medium text-muted">خلاصه پاسخ موجود</p>
                  {(similarInquiry.answers.at(-1)?.response_text ?? similarInquiry.question_text).slice(
                    0,
                    280,
                  )}
                  …
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-foreground">مسیر ب — تمایز ساختاری</p>
                  <div className="flex flex-wrap gap-1.5">
                    {DIFFERENTIATION_PILLS.map((pill) => {
                      const on = selectedPills.includes(pill);
                      return (
                        <button
                          key={pill}
                          type="button"
                          onClick={() => togglePill(pill)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                            on
                              ? "border-transparent bg-[color:var(--color-action)] text-white"
                              : "border-border bg-surface-2 text-foreground hover:bg-brand-soft",
                          )}
                        >
                          {pill}
                        </button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3"
                    variant="secondary"
                    onClick={reEvaluateAfterDifferentiation}
                  >
                    ارزیابی مجدد تشابه پس از تمایز
                  </Button>
                  {submitUnlockedAfterDiff ? (
                    <p className="mt-2 text-xs text-status-safe-fg">
                      تشابه زیر آستانه · ثبت با metadata تمایز مجاز است.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              SIMILARITY_HARD_BLOCK_MESSAGE
            ),
          },
          {
            id: "decide",
            title: "تصمیم نهایی",
            description: submitUnlockedAfterDiff
              ? "تمایز پذیرفته شد. می‌توانید ثبت را با پرچم is_similar_override ادامه دهید یا پاسخ موجود را بپذیرید."
              : "تا زمان تمایز معتبر، دکمه ثبت نهایی قفل است. مسیر الف: مشاهده/پذیرش پاسخ موجود.",
          },
        ]}
        activeStep={similarityStep}
        onStepChange={(next) => {
          if (next === 1 && !submitUnlockedAfterDiff) return;
          setSimilarityStep(next);
        }}
        secondaryLabel={
          submitUnlockedAfterDiff ? "ثبت با تمایز (override)" : "ثبت مسدود است"
        }
        primaryLabel={similarInquiry ? "پذیرش پاسخ موجود" : "بستن"}
        onSecondary={() => {
          if (!submitUnlockedAfterDiff) return;
          persistInquiry(true);
        }}
        onPrimary={() => {
          if (similarInquiry) navigate(`/portal/inquiry/${similarInquiry.id}`);
          else setSimilarityOpen(false);
        }}
        onClose={() => setSimilarityOpen(false)}
      />

      <OnboardingDialog
        open={successOpen}
        tone="info"
        title="استعلام با موفقیت ثبت شد"
        subtitle="کد رهگیری خود را برای پیگیری وضعیت نزد خود نگه دارید."
        primaryLabel="رفتن به داشبورد استعلام‌های من"
        onPrimary={() => {
          setSuccessOpen(false);
          navigate("/portal/dashboard");
        }}
        onClose={() => {
          setSuccessOpen(false);
          navigate("/portal/dashboard");
        }}
      >
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-status-safe-bg text-status-safe-fg">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <p className="text-sm text-muted">کد رهگیری</p>
          <p className="rounded-[var(--radius-card)] bg-[color:var(--color-background)] px-4 py-3 font-mono text-lg font-bold tracking-wide text-[color:var(--color-foreground)] ring-1 ring-[color:var(--color-border)]">
            {createdInquiry ? toPersianDigits(createdInquiry.tracking_code) : "—"}
          </p>
          {createdInquiry ? (
            <Link to={`/portal/dashboard`} className="text-xs text-brand hover:underline">
              پیگیری در استعلام‌های من
            </Link>
          ) : null}
        </div>
      </OnboardingDialog>
    </div>
  );
}

function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <motion.div
      variants={enterFadeUpVariants}
      className={cn(
        "rounded-[var(--radius-card)] border border-dashed border-border bg-surface-2/80 px-3 py-2.5",
        "shadow-none",
      )}
      aria-readonly="true"
    >
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 select-text text-sm font-semibold text-foreground">{value}</p>
      <p className="mt-1 text-[10px] text-muted">از SSO · غیرقابل ویرایش</p>
    </motion.div>
  );
}
