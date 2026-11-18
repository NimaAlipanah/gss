"use client";

import { useState } from "react";
import { REJECT_REASONS, RETURN_REASONS, LIMITS, toFaDigits, validateFiles } from "@lims/shared";
import { api, ApiError, downloadFile } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { filesToJsonBase64 } from "@/lib/upload";
import { Badge, Dialog, Empty, ErrorBox, FaDate, Loading, PargarChip, SlaBadge, TrackingCode } from "./ui";
import { Icon } from "./icon";

interface Version {
  id: string;
  version: number;
  text: string;
  references: string[];
  approvalStatus: string;
  returnNote?: string | null;
  returnReason?: string | null;
  expertName: string;
  isLocked: boolean;
  signedAt?: string | null;
  createdAt: string;
  attachments: InquiryFile[];
}
type InquiryFile = { id: string; fileName: string; fileSize: number };
interface Inquiry {
  id: string;
  trackingCode: string;
  status: string;
  statusLabel: string;
  title: string | null;
  description: string | null;
  categoryLabel: string | null;
  province: string | null;
  applicantTypeLabel: string | null;
  phone: string | null;
  nationalCode: string | null;
  submitterName: string | null;
  assigneeName: string | null;
  revisionCount: number | null;
  rowVersion: number;
  publishProposed?: boolean;
  publicationDefault?: boolean;
  assignedExpertId?: string | null;
  publicTitle?: string | null;
  publicQuestion?: string | null;
  closeReason?: string | null;
  createdAt: string;
  publishedAt?: string | null;
  rejectReasonLabel?: string | null;
  rejectNote?: string | null;
  sla: { level: string; label: string; remainingDays: number; remindersSent: number };
  versions: Version[];
  attachments: InquiryFile[];
  hrm?: { orgUnit: string; employmentStatus: string; personnelCode: string; note: string } | null;
  capabilities: Record<string, boolean>;
  fields: Record<string, string>;
  pargarLetterNo?: string | null;
}
interface HistoryItem {
  id: string;
  action: string;
  toLabel?: string | null;
  actorName: string;
  note?: string | null;
  createdAt: string;
}

const ACTION_FA: Record<string, string> = {
  CREATE: "ثبت پرونده",
  ACCEPT: "پذیرش کارشناس",
  REJECT_INITIAL: "رد اولیه",
  SUBMIT_FOR_APPROVAL: "ارسال برای تأیید",
  APPROVE: "تأیید مدیرکل",
  PUBLISH: "انتشار",
  CLOSE_ANSWERED: "ابلاغ بدون انتشار",
  RETURN: "بازگشت برای اصلاح",
  REJECT_FINAL: "رد نهایی",
  REFER: "ارجاع",
  REASSIGN: "ارجاع مجدد",
  RELEASE: "بازگرداندن به صف",
  WITHDRAW: "انصراف متقاضی",
  UNPUBLISH: "خروج از انتشار",
  REPUBLISH: "بازانتشار",
  EXPIRE: "انقضای مهلت",
  ARCHIVE: "بایگانی",
  PARGAR_INBOUND: "دریافت از پرگار",
};

export function InquiryView({ id }: { id: string }) {
  const inquiry = useApi<Inquiry>(`/api/inquiries/${id}`);
  const history = useApi<HistoryItem[]>(`/api/inquiries/${id}/history`);
  const available = inquiry.data?.capabilities;
  const experts = useApi<{ id: string; fullName: string; scope: string; province: string | null }[]>(available?.refer || available?.reassign ? "/api/experts" : null);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("OUT_OF_SCOPE");
  const [returnReason, setReturnReason] = useState("NEEDS_REVISION");
  const [unpublishReason, setUnpublishReason] = useState("LAW_CHANGED");
  const [draft, setDraft] = useState<Partial<{ text: string; references: string; publicTitle: string; publicQuestion: string; publishProposed: boolean }>>({});
  const [target, setTarget] = useState("");
  const [publishFaq, setPublishFaq] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ratingSaved, setRatingSaved] = useState(false);
  const [dialog, setDialog] = useState<"reject" | "return" | "final" | "approve" | "withdraw" | "refer" | "reassign" | "release" | "unpublish" | "republish" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(path: string, body?: Record<string, unknown>, method = "POST") {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const payload = { rowVersion: inquiry.data?.rowVersion, ...body };
      await api(`/api/inquiries/${id}/${path}`, { method, body: JSON.stringify(payload) });
      setDialog(null);
      setDraft({});
      setNote("");
      setTarget("");
      setMessage("اقدام ثبت شد.");
      await Promise.all([inquiry.reload(), history.reload()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "اقدام انجام نشد");
      if (err instanceof ApiError && err.status === 409) await inquiry.reload();
    } finally {
      setBusy(false);
    }
  }

  async function uploadResponseFiles(selected: FileList | null) {
    if (!selected?.length || busy) return;
    const files = Array.from(selected);
    const validationError = validateFiles(files.map((file) => ({ name: file.name, size: file.size })));
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const encodedFiles = await filesToJsonBase64(files);
      await api(`/api/inquiries/${id}/files`, {
        method: "POST",
        headers: { "If-Match": String(inquiry.data?.rowVersion) },
        body: JSON.stringify({ files: encodedFiles }),
      });
      setMessage("پیوست پاسخ ثبت شد.");
      await inquiry.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت پیوست انجام نشد.");
      if (err instanceof ApiError && err.status === 409) await inquiry.reload();
    } finally {
      setBusy(false);
    }
  }

  function files(items: InquiryFile[], asPills = false) {
    if (!items?.length) return null;
    if (asPills) {
      return (
        <div className="attach-pills">
          {items.map((file) => (
            <button
              key={file.id}
              type="button"
              className="attach-pill"
              onClick={() => {
                setError(null);
                void downloadFile(`/api/files/${file.id}`, file.fileName).catch((err: Error) => setError(err.message));
              }}
            >
              <Icon name="form" /> {file.fileName}
            </button>
          ))}
        </div>
      );
    }
    return <ul className="file-list">{items.map((file) => (
      <li key={file.id}>
        <button type="button" className="btn small ghost" onClick={() => {
          setError(null);
          void downloadFile(`/api/files/${file.id}`, file.fileName).catch((err: Error) => setError(err.message));
        }}>{file.fileName}</button>
      </li>
    ))}</ul>;
  }

  if (inquiry.loading) return <Loading />;
  if (inquiry.error) return <ErrorBox message={inquiry.error} onRetry={inquiry.reload} />;
  if (!inquiry.data || !inquiry.data.title && inquiry.data.fields?.applicantContact === "hidden" && !inquiry.data.trackingCode) {
    return <Empty title="پرونده در دسترس نیست" text="برای این نقش محتوای استعلام نمایش داده نمی‌شود." />;
  }
  const row = inquiry.data;
  const { capabilities: cap } = row;
  const titles = { reject: "رد اولیه پرونده", return: "بازگشت جهت اصلاح", final: "رد نهایی پرونده", approve: "تأیید و امضای دیجیتال", withdraw: "انصراف از استعلام", refer: "ارجاع به کارشناس", reassign: "ارجاع مجدد", release: "بازگرداندن به صف ورودی", unpublish: "خروج پاسخ از انتشار", republish: "بازانتشار پاسخ" };
  const needsTarget = dialog === "refer" || dialog === "reassign";
  const unpublishReasons = { LAW_CHANGED: "تغییر مقررات", ERROR_REPORTED: "خطای گزارش‌شده", SUPERSEDED: "جایگزینی پاسخ", OTHER: "سایر" };
  const latest = row.versions[0];
  const publication = {
    publishProposed: draft.publishProposed ?? row.publishProposed ?? false,
    publicTitle: draft.publicTitle ?? row.publicTitle ?? "",
    publicQuestion: draft.publicQuestion ?? row.publicQuestion ?? "",
  };
  const responseText = draft.text ?? latest?.text ?? "";
  const references = draft.references ?? latest?.references.join("\n") ?? "";
  const unsaved = Object.keys(draft).length > 0;

  const escalated = (row.revisionCount ?? 0) > LIMITS.revisionAlertAfter;

  return (
    <div className="case-workspace">
      <div>
        <div className="page-head">
          <div>
            <h2>{row.title || "پرونده بدون دسترسی به متن"}</h2>
            <p>کد رهگیری <TrackingCode value={row.trackingCode} /></p>
          </div>
          <div className="row-actions">
            <Badge status={row.status} label={row.statusLabel} />
            <SlaBadge level={row.sla.level} label={`${row.sla.label} · ${toFaDigits(row.sla.remainingDays)} روز`} />
            <PargarChip letterNo={row.pargarLetterNo} />
          </div>
        </div>
        {row.status === "RETURNED" || (latest?.returnNote && row.status !== "PENDING_APPROVAL") ? (
          <div className="return-banner" role="status">
            <div>
              <strong>بازگشت جهت اصلاح</strong>
              <div>
                {latest?.returnNote || "پرونده برای اصلاح به کارشناس برگشته است."}
                {row.revisionCount != null ? ` · شمارنده بازگشت: ${toFaDigits(row.revisionCount)}` : ""}
                {escalated ? " · هشدار آستانه بازگشت فعال است." : ""}
              </div>
            </div>
            <Icon name="form" />
          </div>
        ) : null}
        {row.status === "CLOSED" && row.closeReason === "ANSWERED_NOT_PUBLISHED" ? (
          <div className="banner" role="status">پاسخ ابلاغ‌شده (منتشر نشده) · وضعیت مختومه (S9)</div>
        ) : null}
        {message ? <div className="banner good" role="status">{message}</div> : null}
        {error && !dialog ? <ErrorBox message={error} /> : null}
        <section className="card">
          <h3>شرح استعلام <Icon name="shield" /></h3>
          <p className="long-text">{row.description || "متن استعلام برای این نقش نمایش داده نمی‌شود."}</p>
          <div className="hint">
            <span>{row.categoryLabel} · {row.province} · {row.applicantTypeLabel}</span>
            <span>ثبت <FaDate value={row.createdAt} time /></span>
          </div>
          {row.submitterName ? (
            <p>
              متقاضی: {row.submitterName} · کد ملی <bdi className="tabular">{row.nationalCode}</bdi> · <bdi className="tabular">{row.phone}</bdi>
            </p>
          ) : null}
          {row.hrm ? <p>پرسنلی (نمونه HRM): {row.hrm.personnelCode} · {row.hrm.orgUnit} · {row.hrm.employmentStatus}</p> : null}
          {row.rejectReasonLabel ? <div className="banner bad">علت رد: {row.rejectReasonLabel}. {row.rejectNote}</div> : null}
          {files(row.attachments, true)}
        </section>
        <section className="card" style={{ marginTop: 12 }}>
          <h3>پاسخ کارشناسی</h3>
          {row.fields.responseText === "hidden" ? <p>پاسخ پس از ابلاغ در این بخش نمایش داده می‌شود.</p> : null}
          {row.versions.length === 0 && row.fields.responseText !== "hidden" ? <Empty title="پاسخی ثبت نشده" text="کارشناس هنوز متن پاسخ را ذخیره نکرده است." /> : null}
          {row.versions.map((version) => (
            <article key={version.id} style={{ marginBottom: 12 }}>
              <strong>نسخه {toFaDigits(version.version)} · {version.expertName}</strong>
              <p className="long-text">{version.text}</p>
              {files(version.attachments)}
              {version.references?.length ? <p>مراجع: {version.references.join("؛ ")}</p> : null}
              {version.returnNote ? <div className="banner warn">توضیح اصلاح: {version.returnNote}</div> : null}
              {version.signedAt ? <p>امضای آزمایشی در <FaDate value={version.signedAt} time /></p> : null}
            </article>
          ))}
          {cap.rate && row.closeReason === "ANSWERED_NOT_PUBLISHED" ? (
            <div className="row-actions">
              {[true, false].map((helpful) => (
                <button key={String(helpful)} className="btn small secondary" disabled={busy} onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await api(`/api/faq/${id}/ratings`, { method: "POST", body: JSON.stringify({ helpful }) });
                    setRatingSaved(true);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "ثبت ارزیابی انجام نشد.");
                  } finally {
                    setBusy(false);
                  }
                }}>{helpful ? "مفید بود" : "مفید نبود"}</button>
              ))}
              {ratingSaved ? <span role="status">ارزیابی ثبت شد.</span> : null}
            </div>
          ) : null}
          {cap.editResponse ? (
            <form onSubmit={(e) => {
              e.preventDefault();
              void act("response", { text: responseText, references: references.split("\n").map((value) => value.trim()).filter(Boolean), tags: [], ...publication }, "PUT");
            }}>
              <fieldset className="action-fieldset" disabled={busy}>
                <div className="field">
                  <label htmlFor="response">متن پاسخ</label>
                  <div className="editor-chrome">
                    <div className="editor-toolbar" aria-hidden>
                      <span>B</span><span>I</span><span>•</span><span>1.</span><span>⟷</span><span>🔗</span>
                    </div>
                    <textarea id="response" value={responseText} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="ref">منابع قانونی، هر منبع در یک خط</label>
                  <textarea id="ref" rows={2} value={references} onChange={(e) => setDraft({ ...draft, references: e.target.value })} />
                  {references.trim() ? (
                    <div className="attach-pills">
                      {references.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => (
                        <span key={line} className="ref-pill">{line}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <label className="check"><input type="checkbox" checked={publication.publishProposed} onChange={(e) => setDraft({ ...draft, publishProposed: e.target.checked })} /> پیشنهاد انتشار در بانک پرسش‌ها</label>
                {publication.publishProposed ? (
                  <>
                    <div className="field">
                      <label htmlFor="publicTitle">عنوان عمومی برای بانک پرسش‌ها</label>
                      <input id="publicTitle" value={publication.publicTitle} onChange={(e) => setDraft({ ...draft, publicTitle: e.target.value })} placeholder="عنوان بی‌نام، ۱۰ تا ۲۰۰ نویسه" />
                    </div>
                    <div className="field">
                      <label htmlFor="publicQuestion">متن عمومی سؤال</label>
                      <textarea id="publicQuestion" value={publication.publicQuestion} onChange={(e) => setDraft({ ...draft, publicQuestion: e.target.value })} placeholder="شرح بی‌نام، ۵۰ تا ۵۰۰۰ نویسه" />
                    </div>
                  </>
                ) : null}
                {latest?.approvalStatus === "DRAFT" ? (
                  <div className="field">
                    <label htmlFor="response-files">پیوست مستندات پاسخ</label>
                    <input id="response-files" type="file" multiple onChange={(e) => {
                      void uploadResponseFiles(e.target.files);
                      e.target.value = "";
                    }} />
                  </div>
                ) : null}
                <div className="row-actions">
                  <button className="btn secondary" type="submit">ذخیره پیش‌نویس</button>
                  {cap.submitForApproval ? (
                    <button className="btn" type="button" disabled={unsaved || latest?.approvalStatus !== "DRAFT"} onClick={() => act("submit", publication)}>ارسال برای تأیید مدیرکل</button>
                  ) : null}
                </div>
                {unsaved || latest?.approvalStatus !== "DRAFT" ? <p className="hint">پیش از ارسال، پیش‌نویس را ذخیره کنید.</p> : null}
              </fieldset>
            </form>
          ) : null}
        </section>
        {(cap.approve || cap.returnForFix || cap.rejectFinal) && (
          <div className="fitts-bar no-print" role="toolbar" aria-label="اقدامات مدیرکل">
            <div className="cluster">
              <button className="btn danger" onClick={() => setDialog("final")}>رد نهایی</button>
            </div>
            <div className="cluster">
              <button className="btn outline-gold" onClick={() => setDialog("return")}>بازگشت جهت اصلاح</button>
              <button className="btn teal" onClick={() => { setPublishFaq(Boolean(row.publicationDefault && row.publicTitle && row.publicQuestion)); setDialog("approve"); }}>تأیید و انتشار</button>
            </div>
          </div>
        )}
        <div className="row-actions" style={{ marginTop: 12 }}>
          {cap.accept ? <button className="btn" disabled={busy} onClick={() => act("accept")}>پذیرش</button> : null}
          {cap.rejectInitial ? <button className="btn danger" onClick={() => setDialog("reject")}>رد اولیه</button> : null}
          {(["refer", "reassign", "release", "withdraw", "unpublish", "republish"] as const).map((action) => cap[action] ? (
            <button key={action} className="btn secondary" onClick={() => { setError(null); setNote(""); setTarget(""); setDialog(action); }}>{titles[action]}</button>
          ) : null)}
          {cap.archive ? <button className="btn ghost" disabled={busy} onClick={() => act("archive")}>بایگانی</button> : null}
        </div>
      </div>
      <aside className="card case-timeline">
        <h3>خط زمان پرونده</h3>
        {history.loading ? <Loading label="تاریخچه" /> : null}
        {history.error ? <ErrorBox message={history.error} onRetry={history.reload} /> : null}
        {history.data && history.data.length === 0 ? <Empty title="تاریخچه‌ای نیست" text="هنوز اقدامی روی این پرونده ثبت نشده است." /> : null}
        <ol className="timeline">
          {history.data?.map((item, index) => {
            const last = index === 0;
            return (
              <li key={item.id}>
                <div className="dotwrap">
                  <span className={`dot ${last ? "current" : "done"}`} />
                  {index < (history.data?.length || 0) - 1 ? <span className="stem" /> : null}
                </div>
                <div>
                  <strong>{ACTION_FA[item.action] || item.action}</strong>
                  {item.toLabel ? <span> · {item.toLabel}</span> : null}
                  <div className="when"><FaDate value={item.createdAt} time />{item.actorName ? ` · ${item.actorName}` : ""}</div>
                  {item.note ? <p>{item.note}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="hint">{row.revisionCount != null ? `شمارنده بازگشت: ${toFaDigits(row.revisionCount)}${escalated ? " (آستانه)" : ""} · ` : ""}مسئول: {row.assigneeName || "تخصیص‌نیافته"}</p>
        <PargarChip letterNo={row.pargarLetterNo} />
      </aside>
      {dialog ? (
        <Dialog
          title={titles[dialog]}
          icon={dialog === "approve" || dialog === "republish" ? "check" : dialog === "refer" || dialog === "reassign" ? "send" : dialog === "withdraw" || dialog === "release" ? "exit" : "shield"}
          flush
          onClose={() => { if (!busy) { setDialog(null); setError(null); } }}
        >
          <div className="dialog-body">
            {error ? <ErrorBox message={error} /> : null}
            <fieldset className="action-fieldset" disabled={busy}>
              {needsTarget ? (
                <div className="field">
                  <label htmlFor="referral-target">کارشناس مقصد</label>
                  <select id="referral-target" value={target} onChange={(e) => setTarget(e.target.value)}>
                    <option value="">انتخاب کنید</option>
                    {experts.data?.filter((expert) => expert.id !== row.assignedExpertId && (expert.scope === "NATIONAL" || expert.province === row.province)).map((expert) => <option key={expert.id} value={expert.id}>{expert.fullName}</option>)}
                  </select>
                  {experts.error ? <ErrorBox message={experts.error} onRetry={experts.reload} /> : null}
                </div>
              ) : null}
              {dialog === "unpublish" ? (
                <div className="field">
                  <label htmlFor="unpublish-reason">علت خروج از انتشار</label>
                  <select id="unpublish-reason" value={unpublishReason} onChange={(e) => setUnpublishReason(e.target.value)}>
                    {Object.entries(unpublishReasons).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                  </select>
                </div>
              ) : null}
              {dialog === "reject" || dialog === "final" ? (
                <div className="field">
                  <label htmlFor="reason">علت رد</label>
                  <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                    {Object.entries(REJECT_REASONS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                  </select>
                </div>
              ) : null}
              {dialog === "return" ? (
                <div className="field">
                  <label htmlFor="rreason">علت بازگشت</label>
                  <select id="rreason" value={returnReason} onChange={(e) => setReturnReason(e.target.value)}>
                    {Object.entries(RETURN_REASONS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                  </select>
                </div>
              ) : null}
              {dialog === "withdraw" ? <p>با تأیید انصراف، رسیدگی به این استعلام متوقف می‌شود.</p> : dialog !== "approve" ? (
                <div className="field">
                  <label htmlFor="note">توضیح</label>
                  <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              ) : (
                <>
                  <p>با تأیید و امضای آزمایشی، پاسخ به متقاضی ابلاغ می‌شود.</p>
                  <div className="card" style={{ boxShadow: "none", marginBottom: 10 }}>
                    <h3>پیش‌نمایش امن انتشار</h3>
                    <p className="hint">فقط متن عمومی بانک — بدون نام، کد ملی یا تماس متقاضی.</p>
                    {row.publicTitle ? <p><strong>{row.publicTitle}</strong></p> : <p>متن عمومی برای بانک ثبت نشده است.</p>}
                    {row.publicQuestion ? <p className="long-text">{row.publicQuestion}</p> : null}
                    {latest?.text ? <p className="long-text clamp-2" title={latest.text}>{latest.text}</p> : null}
                  </div>
                  <label className="check"><input type="checkbox" checked={publishFaq} disabled={!row.publicTitle || !row.publicQuestion} onChange={(e) => setPublishFaq(e.target.checked)} /> انتشار در بانک پرسش‌ها</label>
                </>
              )}
            </fieldset>
          </div>
          <div className="dialog-foot">
            <div className="row-actions">
              {dialog === "approve" ? (
                <button className="btn" disabled={busy} onClick={() => act("decision", { decision: "APPROVE", confirmSign: true, publishToFaq: publishFaq, responseVersionId: latest?.id })}>
                  {publishFaq ? "تأیید و انتشار" : "تأیید بدون انتشار"}
                </button>
              ) : null}
              {dialog === "return" ? <button className="btn warn" disabled={busy} onClick={() => act("decision", { decision: "RETURN", reasonCode: returnReason, note })}>بازگشت</button> : null}
              {dialog === "final" ? <button className="btn danger" disabled={busy} onClick={() => act("decision", { decision: "REJECT", reasonCode: reason, note })}>رد نهایی</button> : null}
              {dialog === "reject" ? <button className="btn danger" disabled={busy} onClick={() => act("reject", { reasonCode: reason, note })}>ثبت رد</button> : null}
              {needsTarget ? <button className="btn" disabled={busy || !target || note.trim().length < 10} onClick={() => act(dialog, { toExpertId: target, note })}>ثبت ارجاع</button> : null}
              {dialog === "withdraw" ? <button className="btn danger" disabled={busy} onClick={() => act("withdraw")}>تأیید انصراف</button> : null}
              {dialog === "release" ? <button className="btn" disabled={busy || note.trim().length < 10} onClick={() => act("release", { reason: note })}>{titles[dialog]}</button> : null}
              {dialog === "unpublish" || dialog === "republish" ? <button className="btn" disabled={busy || note.trim().length < 10} onClick={() => act(dialog, { reasonCode: unpublishReason, note })}>{titles[dialog]}</button> : null}
            </div>
            <button className="btn ghost" type="button" disabled={busy} onClick={() => { setDialog(null); setError(null); }}>انصراف</button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
