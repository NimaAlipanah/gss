/**
 * کارت شناسنامهٔ مدرسه روی داشبورد مدیر هنرستان.
 * فقط هویت organ از بیس‌انتیتی؛ KPI عملیاتی در StatCardهای داشبورد است.
 */
import { useSchoolOrganProfile } from '../hooks/useSchoolOrganProfile';
import { toPersianDigits } from '../utils/persianDigits';

export type SchoolDashboardMetrics = {
  managerName?: string;
};

function Fact({
  label,
  value,
  icon,
  wide = false,
  latin = false,
}: {
  label: string;
  value: string;
  icon: string;
  wide?: boolean;
  latin?: boolean;
}) {
  const text = String(value ?? '').trim();
  const shown = text ? (latin ? text : toPersianDigits(text)) : '—';
  return (
    <div className={wide ? 'school-dash-fact school-dash-fact-wide' : 'school-dash-fact'}>
      <p className="school-dash-fact-label">
        <span className="material-symbols-outlined" aria-hidden>
          {icon}
        </span>
        {label}
      </p>
      <p
        className={latin ? 'school-dash-fact-value school-dash-fact-value-latin' : 'school-dash-fact-value'}
        dir={latin ? 'ltr' : undefined}
        title={text || undefined}
      >
        {shown}
      </p>
    </div>
  );
}

function SchoolProfileCardSkeleton() {
  return (
    <section className="dashboard-hero school-dash-card" aria-busy="true">
      <div className="school-dash-skel-line school-dash-skel-w40" />
      <div className="school-dash-skel-line school-dash-skel-w70" />
      <div className="school-dash-facts school-dash-facts-skel">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={`skel-${i}`} className="school-dash-fact">
            <div className="school-dash-skel-line school-dash-skel-w30" />
            <div className="school-dash-skel-line school-dash-skel-w55" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function SchoolProfileCard({
  orgPath,
  dashboard,
}: {
  orgPath: string | null | undefined;
  dashboard?: SchoolDashboardMetrics | null;
}) {
  const { profile, isLoading, isError, refetch } = useSchoolOrganProfile(orgPath);

  if (isLoading) return <SchoolProfileCardSkeleton />;

  if (isError) {
    return (
      <section className="dashboard-hero school-dash-card school-dash-card-error">
        <p className="school-dash-error-text">
          دریافت شناسنامهٔ مدرسه از سامانهٔ اطلاعات پایه ناموفق بود.
        </p>
        <button type="button" className="school-dash-retry" onClick={refetch}>
          تلاش دوباره
        </button>
      </section>
    );
  }

  if (!profile?.orgPath) return null;

  const managerName = String(dashboard?.managerName || '').trim();

  return (
    <section className="dashboard-hero school-dash-card" dir="rtl">
      <header className="school-dash-head">
        <h1 className="dashboard-hero-title school-dash-title" title={profile.schoolName || undefined}>
          {profile.schoolName || 'مدرسهٔ بدون نام'}
          {managerName ? (
            <span className="school-dash-manager">
              <span className="school-dash-manager-sep" aria-hidden>
                ·
              </span>
              مدیر: {managerName}
            </span>
          ) : null}
        </h1>
      </header>

      <div className="school-dash-facts" aria-label="اطلاعات مدرسه">
        <Fact label="کد مدرسه" value={profile.schoolCode} icon="badge" />
        <Fact label="استان" value={profile.provinceName} icon="map" />
        <Fact label="منطقه" value={profile.regionName} icon="location_city" />
        <Fact label="مقطع" value={profile.stageTypeLabel} icon="school" />
        <Fact label="نوع سازمان" value={profile.organizationTypeLabel} icon="corporate_fare" />
        <Fact label="مدل مدرسه" value={profile.schoolModelTypeLabel} icon="category" />
        <Fact label="جنسیت" value={profile.genderTypeLabel} icon="wc" />
        <Fact label="تلفن" value={profile.phone} icon="call" latin />
        <Fact label="آدرس" value={profile.address} icon="pin_drop" wide />
      </div>
    </section>
  );
}
