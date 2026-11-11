import { IdCard, MapPin, Phone, UserRound } from "lucide-react";

import { SectionCard } from "@/components/primitives/SectionCard";
import { toPersianDigits } from "@/lib/persian";
import type { HRMProfile } from "@/types";

interface HRMProfileCardProps {
  profile: HRMProfile;
  title?: string;
}

export function HRMProfileCard({ profile, title = "اطلاعات پرسنلی (HRM / SSO)" }: HRMProfileCardProps) {
  return (
    <SectionCard title={title} icon={IdCard} description="واکشی خودکار — فقط خواندنی">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Info icon={UserRound} label="نام کامل" value={profile.full_name} />
        <Info icon={IdCard} label="کد ملی" value={toPersianDigits(profile.national_id)} />
        <Info
          icon={IdCard}
          label="کد پرسنلی"
          value={profile.personnel_code ? toPersianDigits(profile.personnel_code) : "—"}
        />
        <Info icon={MapPin} label="استان" value={profile.province} />
        <Info icon={Phone} label="تلفن" value={toPersianDigits(profile.phone)} />
        <Info icon={UserRound} label="واحد سازمانی" value={profile.org_unit ?? "—"} />
        <Info icon={UserRound} label="وضعیت استخدام" value={profile.employment_status ?? "—"} />
        <Info
          icon={UserRound}
          label="آخرین همگام‌سازی"
          value={profile.last_sync_jalali ? toPersianDigits(profile.last_sync_jalali) : "—"}
        />
      </div>
    </SectionCard>
  );
}

function Info({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserRound;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/70 p-3">
      <div className="mb-1 flex items-center gap-1.5 text-[11px] text-muted">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}
