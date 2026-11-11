import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, FolderTree, Plus, Power, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { FormAlert, RequiredMark } from "@/components/ui/form-alert";
import { enterTransition, TAP_SCALE, tapTransition } from "@/components/ui/motion-presets";
import { Modal } from "@/components/ui/modal";
import { PersianTextField } from "@/components/ui/persian-text-field";
import { toast } from "@/components/ui/toast";
import { isAllowedPersianAdminText } from "@/lib/input-sanitize";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import type { LegalCategory, LegalCategorySlug } from "@/types";

const fieldSelectClass =
  "h-10 w-full rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 text-sm text-[color:var(--color-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-action)]/30";

const panelHeaderClass =
  "flex items-center gap-3 border-b border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-4 py-3";

export default function ExpertCategoriesPage() {
  const categories = useLimsStore((s) => s.categories);
  const inquiries = useLimsStore((s) => s.inquiries);
  const createCategory = useLimsStore((s) => s.createCategory);
  const updateCategory = useLimsStore((s) => s.updateCategory);
  const deactivateCategory = useLimsStore((s) => s.deactivateCategory);
  const deleteCategory = useLimsStore((s) => s.deleteCategory);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({ "cat-emp": true, "cat-adm": true });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newParentId, setNewParentId] = useState<string>("");
  const [newSlug, setNewSlug] = useState<LegalCategorySlug>("other");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reassignTo, setReassignTo] = useState("");
  const [confirmToggle, setConfirmToggle] = useState(false);

  const roots = useMemo(
    () => categories.filter((c) => !c.parent_id).sort((a, b) => a.title.localeCompare(b.title, "fa")),
    [categories],
  );

  const selected = categories.find((c) => c.id === selectedId) ?? null;
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const linkedCount = selected
    ? inquiries.filter((i) => i.category_id === selected.id).length
    : 0;

  const selectCategory = (cat: LegalCategory) => {
    setSelectedId(cat.id);
    setEditTitle(cat.title);
    setEditDescription(cat.description);
    setFormErrors([]);
    setMessage(null);
  };

  const childrenOf = (parentId: string) =>
    categories.filter((c) => c.parent_id === parentId).sort((a, b) => a.title.localeCompare(b.title, "fa"));

  return (
    <div className="space-y-5">
      <PageHeader
        title="مدیریت درخت دسته‌بندی حقوقی"
        description="فعال/غیرفعال‌سازی نرم و حذف ایمن با مهاجرت استعلام‌های مرتبط"
      />

      {message ? (
        <div className="rounded-[var(--radius-control)] border border-[color:var(--color-ok)]/25 bg-[color:var(--color-ok-bg)] px-3 py-2 text-sm text-[color:var(--color-ok-fg)]">
          {message}
        </div>
      ) : null}
      <FormAlert errors={formErrors} />

      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Create / edit panel — 360px */}
        <div className="space-y-4 xl:order-1">
          <SurfaceCard as="section" padded={false}>
            <header className={panelHeaderClass}>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
                <Plus className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                  ایجاد دسته‌بندی
                </h2>
                <p className="text-xs text-[color:var(--color-muted)]">ریشه یا زیرشاخه</p>
              </div>
            </header>
            <div className="space-y-3 p-4">
              <PersianTextField
                label="عنوان"
                required
                value={newTitle}
                onChange={setNewTitle}
                placeholder="عنوان دسته‌بندی"
              />
              <PersianTextField
                label="توضیح"
                value={newDescription}
                onChange={setNewDescription}
                placeholder="توضیح کوتاه"
              />
              <label className="block space-y-1 text-sm">
                <span className="font-medium">
                  حوزه <RequiredMark />
                </span>
                <select
                  className={fieldSelectClass}
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value as LegalCategorySlug)}
                >
                  <option value="employment">استخدامی</option>
                  <option value="administrative">اداری</option>
                  <option value="disciplinary">انضباطی</option>
                  <option value="real-estate">املاک</option>
                  <option value="private-schools">مدارس غیردولتی</option>
                  <option value="other">سایر</option>
                </select>
              </label>
              <select
                className={fieldSelectClass}
                value={newParentId}
                onChange={(e) => setNewParentId(e.target.value)}
              >
                <option value="">بدون والد (ریشه)</option>
                {roots.map((root) => (
                  <option key={root.id} value={root.id}>
                    زیر {root.title}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  const errs: string[] = [];
                  if (newTitle.trim().length < 3) errs.push("عنوان حداقل ۳ کاراکتر باشد.");
                  if (!isAllowedPersianAdminText(newTitle)) errs.push("عنوان حاوی نویسه غیرمجاز است.");
                  if (newDescription && !isAllowedPersianAdminText(newDescription)) {
                    errs.push("توضیح حاوی نویسه غیرمجاز است.");
                  }
                  if (errs.length) {
                    setFormErrors(errs);
                    return;
                  }
                  const result = createCategory({
                    title: newTitle,
                    description: newDescription,
                    parent_id: newParentId || undefined,
                    slug: newSlug,
                  });
                  if (!result.ok) {
                    setFormErrors([result.message]);
                    return;
                  }
                  setFormErrors([]);
                  setMessage(result.message);
                  toast(result.message);
                  setNewTitle("");
                  setNewDescription("");
                  setNewParentId("");
                }}
              >
                ایجاد
              </Button>
            </div>
          </SurfaceCard>

          <SurfaceCard as="section" padded={false}>
            <header className={panelHeaderClass}>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
                <FolderTree className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                  ویرایش انتخاب‌شده
                </h2>
                <p className="text-xs text-[color:var(--color-muted)]">
                  {selected ? selected.title : "گره‌ای انتخاب نشده"}
                </p>
              </div>
            </header>
            <div className="p-4">
              {!selected ? (
                <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-8 text-center text-sm text-[color:var(--color-muted)]">
                  یک گره از درخت را انتخاب کنید.
                </p>
              ) : (
                <div className="space-y-3">
                  <PersianTextField label="عنوان" required value={editTitle} onChange={setEditTitle} />
                  <PersianTextField label="توضیح" value={editDescription} onChange={setEditDescription} />

                  <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-3 py-2">
                    <span className="text-sm">وضعیت نمایش در ثبت جدید</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={selected.is_active}
                      className={cn(
                        "relative h-7 w-12 rounded-full transition-colors duration-[var(--motion-hover)]",
                        selected.is_active ? "bg-[color:var(--color-ok)]" : "bg-[color:var(--color-border)]",
                      )}
                      onClick={() => setConfirmToggle(true)}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 h-6 w-6 rounded-full bg-[color:var(--color-brand-foreground)] shadow transition-[left,right] duration-[var(--motion-hover)]",
                          selected.is_active ? "left-0.5" : "right-0.5",
                        )}
                      />
                    </button>
                  </div>
                  <p className="text-xs text-[color:var(--color-muted)]">
                    {selected.is_active ? "فعال" : "غیرفعال"} · استعلام‌های مرتبط:{" "}
                    {toPersianDigits(linkedCount)}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      onClick={() => {
                        const result = updateCategory(selected.id, {
                          title: editTitle.trim(),
                          description: editDescription.trim(),
                        });
                        setMessage(result.message);
                        toast(result.message, {
                          undo: () =>
                            updateCategory(selected.id, {
                              title: selected.title,
                              description: selected.description,
                            }),
                        });
                      }}
                    >
                      ذخیره تغییرات
                    </Button>
                    <Button type="button" variant="danger" onClick={() => setDeleteOpen(true)}>
                      <Trash2 className="h-4 w-4" />
                      حذف
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* Tree — 1fr */}
        <SurfaceCard as="section" padded={false} className="xl:order-2">
          <header className={panelHeaderClass}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
              <FolderTree className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
                درخت دسته‌بندی‌ها
              </h2>
              <p className="text-xs text-[color:var(--color-muted)]">
                انتخاب گره برای ویرایش · badge کنار عنوان
              </p>
            </div>
          </header>

          <div className="bg-[color:var(--color-background)]/35 p-3">
            {roots.length === 0 ? (
              <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]/60 px-3 py-10 text-center text-sm text-[color:var(--color-muted)]">
                هنوز دسته‌بندی‌ای ثبت نشده است.
              </p>
            ) : (
              <ul className="space-y-1">
                {roots.map((root) => {
                  const children = childrenOf(root.id);
                  const isOpen = expanded[root.id];
                  return (
                    <li key={root.id}>
                      <div className="flex items-center gap-1">
                        <motion.button
                          type="button"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-2)]"
                          onClick={() =>
                            setExpanded((prev) => ({ ...prev, [root.id]: !prev[root.id] }))
                          }
                          whileTap={{ scale: TAP_SCALE }}
                          transition={tapTransition}
                          aria-expanded={Boolean(isOpen)}
                          aria-label={isOpen ? "بستن زیرشاخه‌ها" : "باز کردن زیرشاخه‌ها"}
                        >
                          {children.length > 0 ? (
                            <motion.span
                              animate={{ rotate: isOpen ? 0 : 90 }}
                              transition={enterTransition}
                              className="inline-flex"
                            >
                              <ChevronDown className="h-4 w-4" />
                            </motion.span>
                          ) : (
                            <span className="h-4 w-4" />
                          )}
                        </motion.button>

                        <CategoryNodeButton
                          cat={root}
                          selected={selectedId === root.id}
                          onSelect={() => selectCategory(root)}
                        />
                      </div>

                      <AnimatePresence initial={false}>
                        {isOpen && children.length > 0 ? (
                          <motion.ul
                            key={`children-${root.id}`}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={enterTransition}
                            className="mr-10 overflow-hidden border-r border-[color:var(--color-border)] pr-3"
                          >
                            <div className="mt-1 space-y-1 pb-1">
                              {children.map((child) => (
                                <li key={child.id}>
                                  <CategoryNodeButton
                                    cat={child}
                                    selected={selectedId === child.id}
                                    onSelect={() => selectCategory(child)}
                                    nested
                                  />
                                </li>
                              ))}
                            </div>
                          </motion.ul>
                        ) : null}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </SurfaceCard>
      </div>

      <ConfirmModal
        open={confirmToggle && Boolean(selected)}
        title={selected?.is_active ? "غیرفعال‌سازی دسته‌بندی" : "فعال‌سازی دسته‌بندی"}
        description="تغییر وضعیت نمایش دسته در فرم‌های ثبت استعلام جدید"
        confirmLabel={selected?.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}
        onClose={() => setConfirmToggle(false)}
        onConfirm={() => {
          if (!selected) return;
          if (selected.is_active) {
            const result = deactivateCategory(selected.id);
            setMessage(result.message);
            if (!result.ok) setFormErrors([result.message]);
            else toast(result.message);
          } else {
            const result = updateCategory(selected.id, { is_active: true });
            setMessage(result.message);
            toast(result.message);
          }
        }}
      />

      <Modal
        open={deleteOpen && Boolean(selected)}
        title="حذف ایمن دسته‌بندی"
        description="حذف آبشاری ممنوع است. یکی از گزینه‌های زیر را انتخاب کنید."
        onClose={() => setDeleteOpen(false)}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (!selected) return;
                const result = deactivateCategory(selected.id);
                setMessage(result.message);
                setDeleteOpen(false);
                toast(result.message);
              }}
            >
              <Power className="h-4 w-4" />
              غیرفعال‌سازی به‌جای حذف
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={linkedCount > 0 && !reassignTo}
              onClick={() => {
                if (!selected) return;
                const result = deleteCategory(
                  selected.id,
                  linkedCount > 0 ? { reassignToCategoryId: reassignTo } : undefined,
                );
                if (!result.ok) {
                  setFormErrors([result.message]);
                  return;
                }
                setMessage(result.message);
                setSelectedId(null);
                setDeleteOpen(false);
                toast(result.message);
              }}
            >
              {linkedCount > 0 ? "مهاجرت و حذف" : "حذف قطعی"}
            </Button>
          </div>
        }
      >
        {linkedCount > 0 ? (
          <div className="space-y-3 text-sm">
            <p className="leading-7 text-[color:var(--color-muted)]">
              این دسته دارای {toPersianDigits(linkedCount)} استعلام مرتبط است. برای حذف، دسته مقصد را
              مشخص کنید تا پرونده‌ها منتقل شوند.
            </p>
            <label className="block space-y-1">
              <span className="font-medium">دسته مقصد فعال</span>
              <select
                className={fieldSelectClass}
                value={reassignTo}
                onChange={(e) => setReassignTo(e.target.value)}
              >
                <option value="">انتخاب کنید...</option>
                {categories
                  .filter((c) => c.is_active && c.id !== selected?.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        ) : (
          <p className="text-sm leading-7 text-[color:var(--color-muted)]">
            استعلام مرتبطی یافت نشد؛ حذف قطعی بدون مهاجرت امکان‌پذیر است.
          </p>
        )}
      </Modal>
    </div>
  );
}

function CategoryNodeButton({
  cat,
  selected,
  onSelect,
  nested = false,
}: {
  cat: LegalCategory;
  selected: boolean;
  onSelect: () => void;
  nested?: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: TAP_SCALE }}
      transition={tapTransition}
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm transition-colors duration-[var(--motion-hover)]",
        selected
          ? "bg-[color:var(--color-action)] text-white shadow-[0_4px_12px_rgb(59_130_246_/_0.28)]"
          : "bg-[color:var(--color-surface)] text-[color:var(--color-foreground)] hover:bg-[color:var(--color-surface-2)]",
        nested && "w-full",
      )}
    >
      <span className="truncate font-medium">{cat.title}</span>
      <Badge
        tone={cat.is_active ? "safe" : "neutral"}
        className={cn(
          "shrink-0",
          selected && "border-white/25 bg-white/15 text-white",
        )}
      >
        {cat.is_active ? "فعال" : "غیرفعال"}
      </Badge>
      <span
        className={cn(
          "ms-auto shrink-0 tabular-nums text-[11px]",
          selected ? "text-white/80" : "text-[color:var(--color-muted)]",
        )}
      >
        {toPersianDigits(cat.inquiry_count)}
      </span>
    </motion.button>
  );
}
