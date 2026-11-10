import { LockKeyhole, ShieldAlert } from "lucide-react";

import { SectionCard } from "@/components/primitives";
import { RoleSwitcher } from "@/components/shells/RoleSwitcher";
import { useLimsStore } from "@/store/lims-store";

export default function InactiveGuestPage() {
  const user = useLimsStore((s) => s.currentUser);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-200">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <p className="text-sm font-semibold">سامانه استعلامات حقوقی</p>
          <RoleSwitcher />
        </div>
      </header>
      <div className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl">
          <SectionCard
            title="در انتظار تخصیص نقش توسط مدیر سیستم"
            icon={LockKeyhole}
            description="حساب شما در درگاه سها احراز هویت شده اما نقش فعالی ندارد."
          >
            <div className="space-y-4 text-sm leading-7 text-foreground">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <p>
                  کاربر <strong>{user.full_name}</strong> از واحد{" "}
                  <strong>{user.org_unit ?? "نامشخص"}</strong> در وضعیت{" "}
                  <strong>ROLE_GUEST_INACTIVE</strong> قرار دارد. تا زمان تخصیص نقش توسط مدیر سیستم،
                  دسترسی به کارتابل‌ها و محتوا مسدود است.
                </p>
              </div>
              <ul className="list-disc space-y-1 pr-5 text-muted">
                <li>کد پرسنلی: {user.hrm.personnel_code ?? "—"}</li>
                <li>استان: {user.province}</li>
                <li>برای رفع محدودیت با راهبر سامانه حقوقی تماس بگیرید.</li>
              </ul>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
