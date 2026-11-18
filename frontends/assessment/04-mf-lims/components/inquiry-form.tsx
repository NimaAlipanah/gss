"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { filesToJsonBase64 } from "@/lib/upload";
import { useAuth } from "./auth";
import { ErrorBox, Field } from "./ui";
import Link from "@/src/shims/link";

type Mode = "applicant" | "f01";

export function InquiryForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { user } = useAuth();
  const [values, setValues] = useState<Record<string, string>>({
    categoryCode: "EMPLOYMENT",
    subject: "",
    description: "",
    applicantType: user?.role === "STUDENT" ? "STUDENT" : user?.role === "PUBLIC" ? "PUBLIC" : "TEACHER",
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
  const [captcha, setCaptcha] = useState<{ id: string; question: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [acknowledgeDifferent, setAcknowledgeDifferent] = useState(false);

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

  useEffect(() => {
    const text = `${values.subject} ${values.description}`.trim();
    if (text.length < 12) {
      setSimilar([]);
      return;
    }
    const controller = new AbortController();
    const handle = setTimeout(() => {
      api<{ id: string; title: string; trackingCode?: string; score: number }[]>(`/api/faq/similar?text=${encodeURIComponent(text)}`, { signal: controller.signal })
        .then((items) => { if (!controller.signal.aborted) setSimilar(items); })
        .catch(() => { if (!controller.signal.aborted) setSimilar([]); });
    }, 400);
    return () => { clearTimeout(handle); controller.abort(); };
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

  return (
    <div className="grid two">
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
                ? "کارشناس حقوقی موضوع، شرح و در صورت آمادگی پاسخ را ثبت می‌کند."
                : "هویت شما از ورود آزمایشی خوانده می‌شود و پس از ثبت قفل می‌گردد."}
            </p>
          </div>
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
          <input id="subject" value={values.subject} maxLength={220} aria-invalid={!!errors.subject} aria-describedby={errors.subject ? "subject-err" : undefined} onChange={(e) => setValues({ ...values, subject: e.target.value })} />
        </Field>
        <div className="section-title"><span className="num">۲</span><strong>شرح و هویت متقاضی</strong></div>
        <Field id="description" label="شرح کامل استعلام" required error={errors.description} hint={`${toFaDigits(descriptionCount)} از ${toFaDigits(LIMITS.bodyMax)}`}>
          <textarea id="description" value={values.description} aria-invalid={!!errors.description} aria-describedby={errors.description ? "description-err" : undefined} onChange={(e) => setValues({ ...values, description: e.target.value })} />
        </Field>
        <div className="grid three">
          <Field id="applicantType" label="نوع متقاضی" required error={errors.applicantType}>
            <select id="applicantType" value={values.applicantType} disabled={mode === "applicant" && user?.role !== "PUBLIC"} onChange={(e) => setValues({ ...values, applicantType: e.target.value })}>
              {Object.entries(APPLICANT_TYPE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </Field>
          <Field id="province" label="استان" required error={errors.province}>
            <select id="province" value={values.province} disabled={mode === "applicant"} onChange={(e) => setValues({ ...values, province: e.target.value })}>
              {PROVINCES.map((name) => <option key={name}>{name}</option>)}
            </select>
          </Field>
          <Field id="phone" label="شماره تماس" required error={errors.phone}>
            <input id="phone" value={mode === "applicant" ? "از پرونده سها" : values.phone} disabled={mode === "applicant"} onChange={(e) => setValues({ ...values, phone: e.target.value })} />
          </Field>
        </div>
        <div className="grid two">
          <Field id="nationalCode" label="کد ملی" required error={errors.nationalCode}>
            <input id="nationalCode" value={mode === "applicant" ? "از پرونده سها" : values.nationalCode} disabled={mode === "applicant"} onChange={(e) => setValues({ ...values, nationalCode: e.target.value })} />
          </Field>
          <Field id="contactEmail" label="ایمیل تماس" error={errors.contactEmail}>
            <input id="contactEmail" value={values.contactEmail} onChange={(e) => setValues({ ...values, contactEmail: e.target.value })} />
          </Field>
        </div>
        <div className="section-title"><span className="num">۳</span><strong>مستندات و پیوست‌ها</strong></div>
        <div className="drop">
          <p>PDF، JPG، PNG، DOC، DOCX یا ZIP · هر فایل تا ۱۰ مگابایت · حداکثر ۱۰ فایل</p>
          <input aria-label="پیوست" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.zip" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          {errors.files ? <div className="err">{errors.files}</div> : null}
          {files.map((file) => (
            <div className="file-row" key={file.name + file.size}>
              <span>{file.name}</span>
              <button type="button" className="btn small ghost" onClick={() => setFiles(files.filter((item) => item !== file))}>حذف</button>
            </div>
          ))}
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
            <ul>{refs.map((item) => <li key={item}>{item}</li>)}</ul>
          </>
        ) : null}
        {acknowledgeDifferent ? (
          <Field id="differentReason" label="دلیل متفاوت بودن سؤال" required error={errors.differentReason}>
            <textarea id="differentReason" value={values.differentReason} onChange={(e) => setValues({ ...values, differentReason: e.target.value })} />
          </Field>
        ) : null}
        {mode === "applicant" ? (
          <Field id="captchaAnswer" label={captcha?.question || "کد امنیتی"} required error={errors.captchaAnswer}>
            <input id="captchaAnswer" value={values.captchaAnswer} aria-invalid={!!errors.captchaAnswer} onChange={(e) => setValues({ ...values, captchaAnswer: e.target.value })} />
          </Field>
        ) : null}
        {mode === "applicant" && !captcha ? <button type="button" className="btn secondary" disabled={busy} onClick={() => void refreshCaptcha()}>دریافت کد امنیتی تازه</button> : null}
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy || (mode === "applicant" && !captcha)} type="submit">{busy ? "در حال ثبت" : mode === "f01" ? "ثبت" : "ثبت استعلام"}</button>
        </div>
      </form>
      <aside className="card">
        <h3>پرسش‌های مشابه</h3>
        <p className="hint">پیشنهاد از بانک پرسش‌های منتشرشده، برای کاهش ثبت تکراری.</p>
        {similar.length === 0 ? <p>مورد نزدیکی پیدا نشد.</p> : (
          <ul className="similar-list">
            {similar.map((item) => (
              <li key={item.id}>
                <Link href={`/bank/${item.id}`}>{item.title}</Link>
                <div className="hint">{item.trackingCode ? <bdi>{item.trackingCode} · </bdi> : null}شباهت {toFaDigits(Math.round(item.score * 100))}٪</div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
