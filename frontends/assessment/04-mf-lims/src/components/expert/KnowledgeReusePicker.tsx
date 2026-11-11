import { useMemo, useState } from "react";
import { BookOpen, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { searchPersianDocs } from "@/lib/persianSearchEngine";
import { toPersianDigits } from "@/lib/persian";
import { useLimsStore } from "@/store/lims-store";
import type { Inquiry } from "@/types";

export type KnowledgeReusePayload = {
  title: string;
  response_text: string;
  legal_references: string;
  sourceId: string;
};

interface KnowledgeReusePickerProps {
  open: boolean;
  onClose: () => void;
  onPick: (payload: KnowledgeReusePayload) => void;
}

/** SR-06: انتخاب FAQ منتشرشده و تزریق به پیش‌نویس F01 بدون ترک editor. */
export function KnowledgeReusePicker({ open, onClose, onPick }: KnowledgeReusePickerProps) {
  const inquiries = useLimsStore((s) => s.inquiries);
  const [query, setQuery] = useState("");

  const published = useMemo(
    () => inquiries.filter((i) => i.status === "PUBLISHED" && !i.is_archived),
    [inquiries],
  );

  const hits = useMemo(() => {
    const docs = published.map((i) => ({
      id: i.id,
      title: i.title,
      tags: i.tags,
      legalRefs: i.answers.at(-1)?.legal_references,
      description: i.question_text,
      response: i.answers.at(-1)?.response_text,
    }));
    if (!query.trim()) {
      return published.slice(0, 8).map((i) => ({ id: i.id, title: i.title, score: 1 }));
    }
    return searchPersianDocs(query, docs, 8);
  }, [published, query]);

  const byId = useMemo(() => {
    const map = new Map<string, Inquiry>();
    published.forEach((i) => map.set(i.id, i));
    return map;
  }, [published]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="بازیابی از بانک دانش"
      description="یک FAQ منتشرشده را انتخاب کنید تا عنوان/پاسخ/مراجع به پیش‌نویس فعلی افزوده شود."
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--color-muted)]" />
          <Input
            className="h-9 bg-[color:var(--color-background)] pr-8"
            placeholder="جستجو در دانش منتشرشده…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ul className="max-h-72 space-y-1.5 overflow-y-auto">
          {hits.length === 0 ? (
            <li className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-3 py-6 text-center text-xs text-[color:var(--color-muted)]">
              موردی یافت نشد.
            </li>
          ) : (
            hits.map((hit) => {
              const item = byId.get(hit.id);
              if (!item) return null;
              const answer = item.answers.at(-1);
              return (
                <li key={hit.id}>
                  <button
                    type="button"
                    className="w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-2.5 text-right transition-colors hover:bg-[color:var(--color-brand-soft)]"
                    onClick={() => {
                      onPick({
                        title: item.title,
                        response_text: answer?.response_text ?? item.question_text,
                        legal_references: answer?.legal_references ?? "",
                        sourceId: item.id,
                      });
                      onClose();
                    }}
                  >
                    <span className="flex items-start gap-2">
                      <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--color-brand)]" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[color:var(--color-foreground)]">
                          {item.title}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-[11px] text-[color:var(--color-muted)]">
                          {(answer?.response_text ?? item.question_text).slice(0, 140)}
                          …
                        </span>
                        <span className="mt-1 block text-[10px] text-[color:var(--color-muted)]">
                          {item.category_title} · {toPersianDigits(item.tracking_code)}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="secondary" onClick={onClose}>
            بستن
          </Button>
        </div>
      </div>
    </Modal>
  );
}
