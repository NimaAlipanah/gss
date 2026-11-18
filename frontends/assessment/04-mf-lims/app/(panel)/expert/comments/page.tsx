"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { rowNavHandlers } from "@/lib/rowNav";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, Loading } from "@/components/ui";

export default function ExpertComments() {
  const router = useRouter();
  const inbox = useApi<{ id: string; text: string; type: string; typeLabel: string; inquiry: { id: string; trackingCode: string; status: string } }[]>("/api/comments/inbox");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<string[]>([]);
  async function decide(id: string, action: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const note = notes[id] ?? "";
      await api(`/api/comments/${id}/decision`, {
        method: "POST",
        body: JSON.stringify({ action, note: action === "EXPERT_REJECT" && !note ? "مغایر با ضوابط انتشار است" : note, ...(action === "EXPERT_APPROVE" && { expertReply: note }) }),
      });
      if (action === "SUGGEST_UNPUBLISH") setSuggested((previous) => [...previous, id]);
      else await inbox.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت تصمیم انجام نشد.");
    } finally {
      setBusy(false);
    }
  }
  if (inbox.loading) return <Loading />;
  if (inbox.error) return <ErrorBox message={inbox.error} onRetry={inbox.reload} />;
  return (
    <>
      <div className="page-head"><div><h2>نظرات در انتظار کارشناس</h2><p>تأیید، رد یا ارجاع به مدیرکل.</p></div></div>
      {error ? <ErrorBox message={error} /> : null}
      {inbox.data?.length === 0 ? <Empty title="نظری در کارتابل نیست" text="نظرهای تازه کاربران اینجا می‌آید." /> : null}
      {inbox.data?.map((item) => {
        const href = `/expert/inquiries/${item.inquiry.id}`;
        const nav = rowNavHandlers(href, (path) => router.push(path));
        return (
          <article key={item.id} {...nav} className="card row-nav" style={{ marginBottom: 10 }}>
            <strong>{item.typeLabel} · </strong><Link href={href}><bdi>{item.inquiry.trackingCode}</bdi></Link>
            <p>{item.text}</p>
            <div className="field" data-no-row-nav>
              <input
                aria-label="توضیح این نظر"
                value={notes[item.id] ?? ""}
                onChange={(e) => setNotes({ ...notes, [item.id]: e.target.value })}
                placeholder={item.type === "SUPPLEMENTARY" ? "پاسخ کارشناس به سؤال تکمیلی (اختیاری)" : "دلیل رد یا یادداشت"}
              />
            </div>
            <div className="row-actions" style={{ marginTop: 8 }} data-no-row-nav>
              <button className="btn small" disabled={busy} onClick={() => void decide(item.id, "EXPERT_APPROVE")}>تأیید مستقیم</button>
              <button className="btn small danger" disabled={busy} onClick={() => void decide(item.id, "EXPERT_REJECT")}>رد</button>
              <button className="btn small secondary" disabled={busy} onClick={() => void decide(item.id, "REFER")}>ارجاع به مدیرکل</button>
              {item.type === "ERROR_REPORT" && item.inquiry.status === "PUBLISHED" ? (
                <button className="btn small secondary" disabled={busy || suggested.includes(item.id)} onClick={() => void decide(item.id, "SUGGEST_UNPUBLISH")}>
                  {suggested.includes(item.id) ? "پیشنهاد ارسال شد" : "پیشنهاد خروج از انتشار"}
                </button>
              ) : null}
            </div>
          </article>
        );
      })}
    </>
  );
}
