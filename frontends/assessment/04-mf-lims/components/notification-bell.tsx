"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toFaDigits } from "@lims/shared";
import { api } from "@/lib/api";
import { splitNotifBody } from "@/lib/notifBody";
import { useApi } from "@/lib/use-api";
import { inquiryPath, useAuth } from "./auth";
import { Icon } from "./icon";
import { FaDate } from "./ui";

type NotifItem = {
  id: string;
  title: string;
  body: string;
  sentAt: string;
  readAt: string | null;
  eventCode?: string;
  inquiryId?: string | null;
};
type NotifPayload = { unread: number; items: NotifItem[] };

const PREVIEW = 5;

/** رنگ نقطه/اکسنت از توکن وضعیت طراحی (نه سبز یکدست برای همه). */
function notifTone(eventCode: string | undefined): string {
  const code = eventCode ?? "";
  if (code.includes("REJECT") || code === "PARGAR_FAILED") return "danger";
  if (code.includes("RETURN") || code === "REVISION_THRESHOLD" || code === "SUGGEST_UNPUBLISH") return "return";
  if (code.includes("PENDING") || code === "SLA_REMINDER" || code === "COMMENT_PENDING" || code === "COMMENT_REFERRED")
    return "warn";
  if (code.includes("APPROV") || code.includes("FINAL_ANSWER") || code === "COMMENT_DECIDED") return "ok";
  if (code.includes("EXPIR") || code === "SLA_ESCALATE") return "expired";
  if (code.includes("SUBMIT") || code.includes("REFER")) return "info";
  return "neutral";
}

/** زنگوله + مودال اعلان — کلیک = خواندن + رفتن به پرونده. */
export function NotificationBell() {
  const { user } = useAuth();
  const router = useRouter();
  const data = useApi<NotifPayload>("/api/notifications");
  const [open, setOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = data.data?.unread ?? 0;
  const items = (data.data?.items ?? []).slice(0, PREVIEW);

  function toggle() {
    setOpen((v) => {
      const next = !v;
      if (next) void data.reload();
      return next;
    });
  }

  async function markAllRead() {
    if (!unread || marking) return;
    setMarking(true);
    try {
      await api("/api/notifications/read-all", { method: "POST" });
      await data.reload();
    } finally {
      setMarking(false);
    }
  }

  async function openItem(item: NotifItem) {
    if (openingId) return;
    setOpeningId(item.id);
    try {
      if (!item.readAt) {
        await api(`/api/notifications/${item.id}/read`, { method: "POST" }).catch(() => undefined);
      }
      setOpen(false);
      if (item.inquiryId && user) {
        router.push(inquiryPath(user.role, item.inquiryId));
      } else {
        router.push("/notifications");
      }
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <div className="notif-bell" ref={root}>
      <button
        type="button"
        className="btn icon-ctrl ghost notif-bell-btn"
        aria-label="اعلان‌ها"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggle}
      >
        <Icon name="bell" />
        {unread > 0 ? (
          <span className="notif-bell-count" aria-hidden>
            {toFaDigits(unread > 99 ? 99 : unread)}
            {unread > 99 ? "+" : ""}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="notif-panel" role="dialog" aria-label="اعلان‌ها">
          <div className="notif-panel-head">
            <strong>اعلان‌ها</strong>
            <button type="button" className="notif-close" aria-label="بستن" onClick={() => setOpen(false)}>
              <Icon name="close" />
            </button>
          </div>

          <div className="notif-panel-list">
            {data.loading && !data.data ? <p className="hint notif-empty">در حال دریافت…</p> : null}
            {data.error ? <p className="hint notif-empty">{data.error}</p> : null}
            {!data.loading && !data.error && items.length === 0 ? (
              <p className="hint notif-empty">اعلانی نیست</p>
            ) : null}
            {items.map((item) => {
              const tone = notifTone(item.eventCode);
              const { text, reminder } = splitNotifBody(item.body ?? "");
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`notif-item tone-${tone}${item.readAt ? "" : " is-unread"}`}
                  disabled={openingId === item.id}
                  onClick={() => void openItem(item)}
                >
                  <div className="notif-item-main">
                    <b>{item.title}</b>
                    {text ? <p>{text}</p> : null}
                    <div className="notif-item-meta">
                      <time className="hint">
                        <FaDate value={item.sentAt} time />
                      </time>
                      {reminder ? (
                        <span className="notif-reminder-chip" role="status">
                          {reminder}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span className="notif-dot-slot" aria-hidden={Boolean(item.readAt)}>
                    {!item.readAt ? <span className="notif-dot" aria-label="خوانده‌نشده" /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="notif-panel-foot">
            <button
              type="button"
              className="btn small secondary notif-mark"
              disabled={!unread || marking}
              onClick={() => void markAllRead()}
            >
              <Icon name="check" />
              علامت‌گذاری به‌عنوان خوانده‌شده
            </button>
            <Link className="btn small notif-view-all" href="/notifications" onClick={() => setOpen(false)}>
              مشاهده همه اعلان‌ها
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
