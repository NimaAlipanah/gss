"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { rowNavHandlers } from "@/lib/rowNav";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, Loading } from "@/components/ui";

export default function ManagerComments() {
  const router = useRouter();
  const inbox = useApi<{ id: string; text: string; typeLabel: string; inquiry: { id: string; trackingCode: string } }[]>("/api/comments/inbox?status=PENDING_MANAGER");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function decide(id: string, approve: boolean) {
    setPending(true);
    setError(null);
    const note = notes[id]?.trim();
    try {
      await api(`/api/comments/${id}/decision`, {
        method: "POST",
        body: JSON.stringify({ action: approve ? "MANAGER_APPROVE" : "MANAGER_REJECT", note: approve ? note : note || "قابل انتشار نیست" }),
      });
      await inbox.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت تصمیم انجام نشد.");
    } finally {
      setPending(false);
    }
  }
  if (inbox.loading) return <Loading />;
  if (inbox.error) return <ErrorBox message={inbox.error} onRetry={inbox.reload} />;
  return (
    <>
      <div className="page-head"><div><h2>نظرات ارجاع‌شده</h2><p>تصمیم نهایی انتشار یا رد با مدیرکل است.</p></div></div>
      {error && <ErrorBox message={error} />}
      {inbox.data?.length === 0 ? <Empty title="ارجاعی نیست" text="کارشناس در صورت نیاز نظر را به شما ارجاع می‌دهد." /> : null}
      {inbox.data?.map((item) => {
        const href = `/manager/inquiries/${item.inquiry.id}`;
        const nav = rowNavHandlers(href, (path) => router.push(path));
        return (
          <article key={item.id} {...nav} className="card row-nav" style={{ marginBottom: 10 }}>
            <strong>{item.typeLabel} · </strong><Link href={href}><bdi>{item.inquiry.trackingCode}</bdi></Link>
            <p>{item.text}</p>
            <div className="field" data-no-row-nav>
              <label htmlFor={`note-${item.id}`}>توضیح تصمیم</label>
              <textarea id={`note-${item.id}`} value={notes[item.id] ?? ""} onChange={(e) => setNotes({ ...notes, [item.id]: e.target.value })} />
            </div>
            <div className="row-actions" data-no-row-nav>
              <button className="btn small" disabled={pending} onClick={() => void decide(item.id, true)}>تأیید</button>
              <button className="btn small danger" disabled={pending} onClick={() => void decide(item.id, false)}>رد</button>
            </div>
          </article>
        );
      })}
    </>
  );
}
