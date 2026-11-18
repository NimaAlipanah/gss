"use client";

/** Content-only skeleton — shell already owns sidebar/nav. */
export function DashSkeleton() {
  return (
    <div className="rd-skeleton" aria-busy="true" aria-label="در حال آماده‌سازی داشبورد">
      <div className="rd-kpis" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="sk sk-card rd-sk-kpi" />
        ))}
      </div>
      <div className="rd-row rd-row-12" aria-hidden>
        <div className="sk sk-panel rd-sk-panel rd-span-7" />
        <div className="sk sk-panel rd-sk-panel rd-span-5" />
      </div>
      <div className="rd-row rd-row-12" aria-hidden>
        <div className="sk sk-panel rd-sk-panel rd-span-6" />
        <div className="sk sk-panel rd-sk-panel rd-span-6" />
      </div>
      <div className="rd-catalog-grid" aria-hidden>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="rd-sk-catalog">
            <div className="sk sk-line" />
            <div className="sk sk-line short" />
            <div className="sk sk-line" />
            <div className="sk sk-line short" />
            <div className="sk sk-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
