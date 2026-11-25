"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  APPLICANT_TYPE_LABELS,
  CATEGORY_LABELS,
  LIMITS,
  PROVINCES,
  applicantInquirySchema,
  f01Schema,
  fieldErrors,
  toFaDigits,
  validateFiles,
} from "@lims/shared";
import { ApiError, api } from "@/lib/api";
import { completedWordCount } from "@/lib/completedWordCount";
import { filesToJsonBase64 } from "@/lib/upload";
import { useAuth } from "./auth";
import { Icon } from "./icon";
import { ErrorBox, Field } from "./ui";
import Link from "@/src/shims/link";

type Mode = "applicant" | "f01";

export function InquiryForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const seedSubject = (params.get("subject") || params.get("q") || "").trim();
  const [values, setValues] = useState<Record<string, string>>({
    categoryCode: "EMPLOYMENT",
    subject: seedSubject.slice(0, 220),
    description: "",
    applicantType: user?.role === "STUDENT" ? "STUDENT" : "CULTURAL",
    province: user?.province || "تهران",
    phone: "",
    nationalCode: "",
    personnelCode: "",
    contactEmail: "",
    answer: "",
    reference: "",
    captchaAnswer: "",
    differentReason: "",
  });
  const [refs, setRefs] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [similar, setSimilar] = useState<{ id: string; title: string; trackingCode?: string; score: number }[]>([]);
  const [similarDegraded, setSimilarDegraded] = useState(false);
  const [captcha, setCaptcha] = useState<{ id: string; question: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [acknowledgeDifferent, setAcknowledgeDifferent] = useState(false);
  const similarAbort = useRef<AbortController | null>(null);
  const similarWords = useRef(0);

  async function refreshCaptcha() {
    setCaptcha(null);
    setValues((prev) => ({ ...prev, captchaAnswer: "" }));
    try {
      setCaptcha(await api<{ id: string; question: string }>("/api/auth/captcha"));
    } catch {
      setBanner("دریافت کد امنیتی ناموفق بود. دوباره تلاش کنید.");
    }
  }

  useEffect(() => {
    if (mode === "applicant") void refreshCaptcha();
  }, [mode]);

  function runSimilarCheck(force = false) {
    const combined = `${values.subject} ${values.description}`;
    const text = combined.trim();
    const words = completedWordCount(combined);
    if (words < similarWords.current) similarWords.current = words;
    if (!force && words <= similarWords.current) return;
    // blur: کلمهٔ ناتمام آخر هم چک می‌شود تا دوباره با همان مرز تکرار نشود
    similarWords.current = force
      ? Math.max(words, text.split(/[\s\u200c]+/).filter(Boolean).length)
      : words;
    similarAbort.current?.abort();
    if (text.length < 12) {
      setSimilar([]);
      setSimilarDegraded(false);
      return;
    }
    const controller = new AbortController();
    similarAbort.current = controller;
    type SimilarItem = { id: string; title: string; trackingCode?: string; score: number };
    type SimilarPayload =
      | SimilarItem[]
      | { items: SimilarItem[]; meta?: { degraded?: boolean } };
    void api<SimilarPayload>(
      `/api/faq/similar?text=${encodeURIComponent(text)}`,
      { signal: controller.signal },
    )
      .then((payload) => {
        if (controller.signal.aborted) return;
        const items = Array.isArray(payload) ? payload : payload.items ?? [];
        const degraded = !Array.isArray(payload) && Boolean(payload.meta?.degraded);
        setSimilar(items);
        setSimilarDegraded(degraded);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSimilar([]);
          setSimilarDegraded(false);
        }
      });
  }

  useEffect(() => {
    runSimilarCheck(false);
    return () => similarAbort.current?.abort();
  }, [values.subject, values.description]);

  const subjectCount = values.subject.trim().length;
  const descriptionCount = values.description.trim().length;
  const answerCount = values.answer.trim().length;

  const payload = useMemo(() => {
    const base = {
      categoryCode: values.categoryCode,
      subject: values.subject,
      description: values.description,
      applicantType: values.applicantType,
      province: values.province,
      phone: values.phone || "09120000000",
      nationalCode: values.nationalCode || "0000000000",
      personnelCode: values.personnelCode,
      contactEmail: values.contactEmail,
      confirmDuplicate,
      acknowledgeDifferent,
      differentReason: values.differentReason,
      captchaId: captcha?.id || "x",
      captchaAnswer: values.captchaAnswer || "0",
    };
    if (mode === "f01") {
      return {
        ...base,
        answer: values.answer,
        references: refs,
      };
    }
    return base;
  }, [values, refs, mode, confirmDuplicate, acknowledgeDifferent, captcha]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)];
    const message = validateFiles(next.map((file) => ({ name: file.name, size: file.size })));
    if (message) {
      setErrors((prev) => ({ ...prev, files: message }));
      return;
    }
    setErrors((prev) => ({ ...prev, files: "" }));
    setFiles(next);
  }

  async function submit(extra?: { confirmDuplicate?: boolean; acknowledgeDifferent?: boolean }) {
    setBanner(null);
    if (mode === "applicant" && !captcha) return;
    const schema = mode === "f01" ? f01Schema : applicantInquirySchema.omit({ phone: true, nationalCode: true, personnelCode: true });
    const body = {
      ...payload,
      confirmDuplicate: extra?.confirmDuplicate ?? confirmDuplicate,
      acknowledgeDifferent: extra?.acknowledgeDifferent ?? acknowledgeDifferent,
    };
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const fields = fieldErrors(parsed.error);
      setErrors(fields);
      setBanner("لطفاً تمام فیلدهای الزامی را تکمیل کنید");
      const first = Object.keys(fields)[0];
      document.getElementById(first)?.focus();
      return;
    }
    const fileError = validateFiles(files.map((file) => ({ name: file.name, size: file.size })));
    if (fileError) {
      setErrors((prev) => ({ ...prev, files: fileError }));
      return;
    }
    setBusy(true);
    try {
      // JSON+Base64 — Gateway stock multipart را خراب می‌کند؛ مسیر GREEN.
      const encodedFiles = await filesToJsonBase64(files);
      const path = mode === "f01" ? "/api/inquiries/f01" : "/api/inquiries";
      const result = await api<{ message: string; inquiry: { trackingCode: string } }>(path, {
        method: "POST",
        body: JSON.stringify({ ...parsed.data, files: encodedFiles }),
      });
      router.push(`/inquiries/new/success?code=${encodeURIComponent(result.inquiry.trackingCode)}&message=${encodeURIComponent(result.message)}`);
    } catch (error) {
      if (mode === "applicant") await refreshCaptcha();
      if (error instanceof ApiError && error.code === "DUPLICATE_WARNING") {
        setConfirmDuplicate(true);
        setBanner("در ۷ روز گذشته استعلام مشابهی ثبت شده است. اگر ادامه می‌دهید دوباره ارسال کنید.");
      } else if (error instanceof ApiError && error.code === "SIMILAR_BLOCK") {
        setAcknowledgeDifferent(true);
        setSimilar((error.payload?.similar as typeof similar) || similar);
        setBanner("پرسش مشابهی در بانک وجود دارد. اگر سؤال شما متفاوت است، دلیل را بنویسید و دوباره ارسال کنید.");
      } else {
        setBanner(error instanceof Error ? error.message : "ثبت ناموفق بود");
      }
    } finally {
      setBusy(false);
    }
  }

  const step = mode === "f01" ? 4 : acknowledgeDifferent ? 4 : files.length || values.description.length > 40 ? 3 : values.subject.length >= 10 ? 2 : 1;
  const highSimilar = similar.filter((item) => item.score > 0.9);

  return (
    <div className="form-layout">
      <form
        className="card form-sheet"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        noValidate
      >
        <div className="page-head">
          <div>
            <h2>{mode === "f01" ? "فرم ثبت استعلام F01" : "ثبت استعلام حقوقی"}</h2>
            <p>
              {mode === "f01"
                ? "کارشناس حقوقی موضوع، شرح و در صورت آمادگی پاسخ را ثبت می‌کند. وضعیت اولیه ثبت‌شده (SUBMITTED) می‌ماند."
                : "هویت شما از ورود آزمایشی خوانده می‌شود و پس از ثبت قفل می‌گردد."}
            </p>
          </div>
        </div>
        {mode === "applicant" ? (
          <div className="sso-lock identity-strip" role="status">
            <span aria-hidden>🔒</span>
            <div>
              <strong>هویت تأییدشده (سها)</strong>
              <div className="hint">
                {user?.fullName || "کاربر"} · متقاضی · کد ملی و تماس از پرونده سازمانی
              </div>
            </div>
          </div>
        ) : (
          <div className="sso-lock" role="status">
            <span aria-hidden>🔒</span>
            <div>
              <strong>هویت از سامانه ورود</strong>
              <div className="hint">{user?.fullName || "کاربر"} · نقش نشست تأییدشده</div>
            </div>
          </div>
        )}
        <div className="stepper stepper-labeled" aria-label="مراحل ثبت">
          {(mode === "f01"
            ? ["موضوع", "شرح", "پیوست‌ها", "پاسخ"]
            : ["موضوع", "شرح", "پیوست‌ها", "ثبت نهایی"]
          ).map((label, idx) => {
            const n = idx + 1;
            return (
              <span key={label} style={{ display: "contents" }}>
                {n > 1 ? <span className={`rail ${step >= n ? "on" : ""}`} /> : null}
                <span className={`step-wrap ${step === n ? "on" : step > n ? "done" : ""}`}>
                  <span className={`step ${step === n ? "on" : step > n ? "done" : ""}`}>{toFaDigits(n)}</span>
                  <span className="step-label">{label}</span>
                </span>
              </span>
            );
          })}
        </div>
        {banner ? <div className="banner bad">{banner}</div> : null}
        <div className="section-title"><span className="num">۱</span><strong>موضوع و دسته‌بندی</strong></div>
        <Field id="categoryCode" label="دسته‌بندی موضوعی" required error={errors.categoryCode}>
          <select id="categoryCode" value={values.categoryCode} aria-invalid={!!errors.categoryCode} aria-describedby={errors.categoryCode ? "categoryCode-err" : undefined} onChange={(e) => setValues({ ...values, categoryCode: e.target.value })}>
            {Object.entries(CATEGORY_LABELS).map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </Field>
        <Field id="subject" label="موضوع استعلام" required error={errors.subject} hint={`${toFaDigits(subjectCount)} از ${toFaDigits(LIMITS.subjectMax)}`}>
          <input
            id="subject"
            value={values.subject}
            maxLength={220}
            aria-invalid={!!errors.subject}
            aria-describedby={errors.subject ? "subject-err" : undefined}
            onChange={(e) => setValues({ ...values, subject: e.target.value })}
            onBlur={() => runSimilarCheck(true)}
          />
        </Field>
        <div className="section-title"><span className="num">۲</span><strong>شرح استعلام</strong></div>
        <div className="field-label-row">
          <label htmlFor="description">شرح کامل استعلام <span className="req">*</span></label>
          <button type="button" className="btn small ghost" title="پایلوت صوتی">
            <Icon name="comment" /> پایلوت صوتی
          </button>
        </div>
        <Field id="description" label="" required error={errors.description} hint={`${toFaDigits(descriptionCount)} از ${toFaDigits(LIMITS.bodyMax)}`}>
          <textarea
            id="description"
            value={values.description}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? "description-err" : undefined}
            onChange={(e) => setValues({ ...values, description: e.target.value })}
            onBlur={() => runSimilarCheck(true)}
          />
        </Field>
        {mode === "applicant" ? (
          <div className="grid two">
            <Field id="province" label="استان" required error={errors.province}>
              <select id="province" value={values.province} onChange={(e) => setValues({ ...values, province: e.target.value })}>
                {PROVINCES.map((name) => <option key={name}>{name}</option>)}
              </select>
            </Field>
            <Field id="contactEmail" label="ایمیل تماس (اختیاری)" error={errors.contactEmail}>
              <input id="contactEmail" value={values.contactEmail} onChange={(e) => setValues({ ...values, contactEmail: e.target.value })} />
            </Field>
          </div>
        ) : (
          <>
            <div className="grid three">
              <Field id="applicantType" label="نوع متقاضی" required error={errors.applicantType}>
                <select id="applicantType" value={values.applicantType} onChange={(e) => setValues({ ...values, applicantType: e.target.value })}>
                  {Object.entries(APPLICANT_TYPE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </Field>
              <Field id="province" label="استان" required error={errors.province}>
                <select id="province" value={values.province} onChange={(e) => setValues({ ...values, province: e.target.value })}>
                  {PROVINCES.map((name) => <option key={name}>{name}</option>)}
                </select>
              </Field>
              <Field id="phone" label="شماره تماس" required error={errors.phone}>
                <input id="phone" value={values.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} />
              </Field>
            </div>
            <div className="grid two">
              <Field id="nationalCode" label="کد ملی" required error={errors.nationalCode}>
                <input id="nationalCode" value={values.nationalCode} onChange={(e) => setValues({ ...values, nationalCode: e.target.value })} />
              </Field>
              <Field id="contactEmail" label="ایمیل تماس" error={errors.contactEmail}>
                <input id="contactEmail" value={values.contactEmail} onChange={(e) => setValues({ ...values, contactEmail: e.target.value })} />
              </Field>
            </div>
          </>
        )}
        <div className="section-title"><span className="num">۳</span><strong>مستندات و پیوست‌ها</strong></div>
        <div className="drop drop-zone">
          <div className="drop-illus" aria-hidden>☁</div>
          <p>فایل را بکشید و رها کنید یا انتخاب کنید</p>
          <p className="hint">PDF، JPG، PNG، DOC، DOCX یا ZIP · هر فایل تا ۱۰ مگابایت · حداکثر ۱۰ فایل</p>
          <input aria-label="پیوست" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.zip" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          {errors.files ? <div className="err">{errors.files}</div> : null}
          <div>
            {files.map((file) => (
              <span className="file-chip" key={file.name + file.size}>
                {file.name}
                <button type="button" className="btn small ghost" aria-label={`حذف ${file.name}`} onClick={() => setFiles(files.filter((item) => item !== file))}>×</button>
              </span>
            ))}
          </div>
        </div>
        {mode === "f01" ? (
          <>
            <div className="section-title"><span className="num">۴</span><strong>پاسخ و مراجع</strong></div>
            <Field id="answer" label="پاسخ استعلام" required error={errors.answer} hint={`${toFaDigits(answerCount)} از ${toFaDigits(LIMITS.bodyMax)}`}>
              <textarea id="answer" value={values.answer} aria-invalid={!!errors.answer} onChange={(e) => setValues({ ...values, answer: e.target.value })} />
            </Field>
            <Field id="reference" label="مراجع پاسخ" error={errors.references} hint="هر مرجع ۱۰ تا ۲۰۰ نویسه">
              <textarea id="reference" value={values.reference} onChange={(e) => setValues({ ...values, reference: e.target.value })} />
            </Field>
            <button
              type="button"
              className="btn small secondary"
              onClick={() => {
                const item = values.reference.trim();
                if (item.length < 10 || item.length > 200) {
                  setErrors((prev) => ({ ...prev, references: "هر مرجع باید بین ۱۰ تا ۲۰۰ کاراکتر باشد" }));
                  return;
                }
                setRefs([...refs, item]);
                setValues({ ...values, reference: "" });
              }}
            >
              افزودن مرجع
            </button>
            <div className="attach-pills">{refs.map((item) => <span className="ref-pill" key={item}>{item}</span>)}</div>
          </>
        ) : null}
        {acknowledgeDifferent ? (
          <Field id="differentReason" label="دلیل متفاوت بودن سؤال" required error={errors.differentReason}>
            <textarea id="differentReason" value={values.differentReason} onChange={(e) => setValues({ ...values, differentReason: e.target.value })} />
          </Field>
        ) : null}
        <div className="form-footer-bar">
          {mode === "applicant" ? (
            <div className="captcha-inline">
              <label htmlFor="captchaAnswer">{captcha?.question || "کد امنیتی"}</label>
              <input
                id="captchaAnswer"
                className="captcha-input"
                value={values.captchaAnswer}
                aria-invalid={!!errors.captchaAnswer}
                onChange={(e) => setValues({ ...values, captchaAnswer: e.target.value })}
              />
              {errors.captchaAnswer ? <span className="err">{errors.captchaAnswer}</span> : null}
              {!captcha ? (
                <button type="button" className="btn small secondary" disabled={busy} onClick={() => void refreshCaptcha()}>تازه</button>
              ) : null}
            </div>
          ) : <span />}
          <div className="row-actions">
            <button className="btn secondary" type="button" onClick={() => router.back()}>انصراف</button>
            <button className="btn" disabled={busy || (mode === "applicant" && !captcha)} type="submit">{busy ? "در حال ثبت" : mode === "f01" ? "ثبت F01" : "ثبت استعلام"}</button>
          </div>
        </div>
      </form>
      <aside className="similar-rail card">
        <h3>پرسش‌های مشابه در بانک</h3>
        <p className="hint">با تایپ موضوع، موارد نزدیک نشان داده می‌شود.</p>
        {similarDegraded ? (
          <p className="hint" role="status">جستجوی تقریبی دیتابیس در دسترس نیست؛ مقایسهٔ متنی ساده فعال است.</p>
        ) : null}
        {highSimilar.length ? (
          <div className="similar-warn" role="alert">
            شباهت بالای ۹۰٪ با پاسخ منتشرشده — پیش از ثبت، بانک را ببینید.
          </div>
        ) : null}
        {similar.length === 0 ? (
          <p>{similarDegraded ? "مورد نزدیکی با مقایسهٔ متنی ساده پیدا نشد." : "مورد نزدیکی پیدا نشد."}</p>
        ) : (
          similar.map((item) => (
            <Link key={item.id} href={`/bank/${item.id}`} className="similar-card">
              <strong className="clamp-2">{item.title}</strong>
              <div className="score">
                {item.trackingCode ? <bdi className="tabular">{item.trackingCode} · </bdi> : null}
                شباهت {toFaDigits(Math.round(item.score * 100))}٪
                {item.score > 0.9 ? " · هشدار تکرار" : ""}
              </div>
            </Link>
          ))
        )}
      </aside>
    </div>
  );
}
