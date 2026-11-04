import type { InternshipGuideItem } from '../api/hqRuntime';

const SEVERITY_BOX: Record<
  NonNullable<InternshipGuideItem['severity']>,
  { wrap: string; title: string; icon: string }
> = {
  info: { wrap: 'border-blue-200 bg-blue-50/90 text-blue-950', title: 'text-blue-950', icon: 'info' },
  warning: { wrap: 'border-amber-300 bg-amber-50/95 text-amber-950', title: 'text-amber-950', icon: 'warning' },
  success: { wrap: 'border-emerald-200 bg-emerald-50/90 text-emerald-950', title: 'text-emerald-950', icon: 'check_circle' },
  error: { wrap: 'border-red-200 bg-red-50/90 text-red-950', title: 'text-red-950', icon: 'error' },
};

export function InternshipGuideAlerts({ guides }: { guides: InternshipGuideItem[] }) {
  if (!guides.length) return null;

  return (
    <div className="space-y-3" role="region" aria-label="راهنما و اطلاع‌رسانی">
      {guides.map((guide) => {
        const s = SEVERITY_BOX[guide.severity || 'info'] ?? SEVERITY_BOX.info;
        return (
          <div
            key={guide.id}
            className={`rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4 shadow-sm ${s.wrap}`}
          >
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[22px] shrink-0 mt-0.5 opacity-90" aria-hidden="true">
                {s.icon}
              </span>
              <div className="min-w-0 flex-1 text-right">
                <p className={`text-sm font-bold leading-relaxed ${s.title}`}>{guide.title}</p>
                <p className="mt-1.5 text-sm leading-[1.85] whitespace-pre-line opacity-95">{guide.body}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
