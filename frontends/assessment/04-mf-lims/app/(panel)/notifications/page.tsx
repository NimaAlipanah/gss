"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { inquiryPath, useAuth } from "@/components/auth";
import { api } from "@/lib/api";
import { splitNotifBody } from "@/lib/notifBody";
import { notifTimeLine, TIME_GROUP_LABEL, timeGroup, type TimeGroup } from "@/lib/relativeTime";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, FaNum, Loading, Pagination } from "@/components/ui";

type NotifItem = {
  id: string;
  title: string;
  body: string;
  sentAt: string;
  readAt: string | null;
  eventCode?: string;
  inquiryId?: string | null;
};

const PAGE_SIZE = 10;

type Tab = "all" | "unread" | "answers" | "action";

function isTechnicalNoise(item: NotifItem): boolean {
  const blob = `${item.title} ${item.body} ${item.eventCode ?? ""}`;
  if (/\bundefined\b/i.test(blob)) return true;
  if (/PARGAR_FAILED/i.test(item.eventCode ?? "")) return true;
  if (/خطای پرگار|stack|exception/i.test(blob)) return true;
  return false;
}

function notifKind(item: NotifItem): "answer" | "action" | "status" {
  const code = item.eventCode ?? "";
  if (code.includes("RETURN") || /مدرک|اصلاح|بازگشت/.test(item.title + item.body)) return "action";
  if (code.includes("APPROV") || code.includes("FINAL_ANSWER") || code.includes("PUBLISH") || /پاسخ/.test(item.title)) {
    return "answer";
  }
  return "status";
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const data = useApi<{ unread: number; items: NotifItem[] }>("/api/notifications");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [page, setPage] = useState(1);

  const cleaned = useMemo(() => {
    const items = [...(data.data?.items ?? [])]
      .filter((i) => !isTechnicalNoise(i))
      .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
    return items;
  }, [data.data?.items]);

  const filtered = useMemo(() => {
    return cleaned.filter((item) => {
      if (tab === "unread") return !item.readAt;
      if (tab === "answers") return notifKind(item) === "answer";
      if (tab === "action") return notifKind(item) === "action";
      return true;
    });
  }, [cleaned, tab]);

  const unread = data.data?.unread ?? cleaned.filter((i) => !i.readAt).length;
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const groups = useMemo(() => {
    const map = new Map<TimeGroup, NotifItem[]>();
    for (const item of pageItems) {
      const g = timeGroup(item.sentAt);
      const list = map.get(g) ?? [];
      list.push(item);
      map.set(g, list);
    }
    return (["today", "week", "older"] as TimeGroup[])
      .filter((g) => map.has(g))
      .map((g) => ({ key: g, label: TIME_GROUP_LABEL[g], items: map.get(g)! }));
  }, [pageItems]);

  async function markRead() {
    setPending(true);
    setError(null);
    try {
      await api("/api/notifications/read-all", { method: "POST" });
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "به‌روزرسانی اعلان‌ها انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  function openItem(item: NotifItem) {
    if (item.inquiryId && user) {
      router.push(inquiryPath(user.role, item.inquiryId));
      return;
    }
    router.push("/my/inquiries");
  }

  if (data.loading && !data.data) return <Loading />;
  if (data.error || !data.data) return <ErrorBox message={data.error || "اعلان‌ها در دسترس نیست"} onRetry={data.reload} />;

  return (
    <div className="notif-page">
      <div className="notif-page-head">
        <div>
          <h2>اعلان‌ها</h2>
          <p>
            <FaNum value={unread} /> خوانده‌نشده
          </p>
        </div>
      </div>

      <div className="notif-page-toolbar">
        <div className="notif-tabs" role="tablist" aria-label="فیلتر اعلان">
          {(
            [
              ["all", "همه"],
              ["unread", "خوانده‌نشده"],
              ["answers", "پاسخ‌ها"],
              ["action", "نیاز به اقدام"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? "on" : ""}
              onClick={() => { setTab(key); setPage(1); }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn ghost notif-mark-all"
          disabled={pending || unread === 0}
          hidden={unread === 0}
          onClick={() => void markRead()}
        >
          ✓✓ علامت همه خوانده
        </button>
      </div>

      {error && <ErrorBox message={error} />}

      {filtered.length === 0 ? (
        <Empty title="اعلانی نیست" text="رویدادهای پرونده اینجا می‌آید." />
      ) : (
        groups.map((group) => (
          <section key={group.key} className="card notif-group" aria-labelledby={`ng-${group.key}`}>
            <h3 id={`ng-${group.key}`} className="notif-group-title">{group.label}</h3>
            <ul className="notif-group-list">
              {group.items.map((item) => {
                const kind = notifKind(item);
                const { absolute, relative } = notifTimeLine(item.sentAt);
                const { text } = splitNotifBody(item.body ?? "");
                const unreadDot = !item.readAt;
                return (
                  <li key={item.id} className={`notif-row${item.readAt ? " is-read" : ""}`}>
                    <article>
                      <div className="notif-row-main">
                        {unreadDot ? <span className={`notif-dot kind-${kind}`} aria-label="خوانده‌نشده" /> : <span className="notif-dot-spacer" />}
                        <span className={`notif-kind-icon kind-${kind}`} aria-hidden>
                          <Icon name={kind === "answer" ? "check" : kind === "action" ? "form" : "bell"} />
                        </span>
                        <div className="notif-row-text">
                          <strong>{item.title || "اعلان"}</strong>
                          {text ? <p>{text}</p> : null}
                          <span className="hint">{absolute} · {relative}</span>
                        </div>
                        <button
                          type="button"
                          className={`btn small ${kind === "answer" ? "" : kind === "action" ? "warn" : "secondary"}`}
                          onClick={() => openItem(item)}
                        >
                          {kind === "answer" ? "مشاهده پاسخ" : kind === "action" ? "بارگذاری مدرک" : "مشاهده"}
                        </button>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} busy={data.loading} onPage={setPage} />
    </div>
  );
}
