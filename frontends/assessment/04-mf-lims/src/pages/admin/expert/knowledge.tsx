import PortalSearchPage from "@/pages/portal/search";

/**
 * بانک دانش داخل AdminShell برای کارشناس —
 * PortalSearch با staffMode: فقط دانش منتشرشده، بدون CTAهای پورتال کاربر.
 */
export default function ExpertKnowledgePage() {
  return (
    <div className="space-y-3">
      <p className="rounded-[var(--radius-control)] border border-[color:var(--color-info)]/25 bg-[color:var(--color-info-bg)] px-3 py-2 text-xs leading-6 text-[color:var(--color-info-fg)]">
        نمای ستادی بانک دانش — فقط FAQ/استعلام‌های منتشرشده؛ بدون ثبت استعلام جدید یا «استعلام‌های من».
      </p>
      <PortalSearchPage staffMode />
    </div>
  );
}
