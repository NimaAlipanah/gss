import { Skeleton, SkeletonCard, SkeletonLines } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type SkeletonVariant =
  | "dashboard"
  | "inbox"
  | "split"
  | "reports"
  | "form"
  | "portal"
  | "system"
  | "default";

export function resolveSkeletonVariant(pathname: string): SkeletonVariant {
  if (
    pathname.includes("/manager/dashboard") ||
    pathname.includes("/system/dashboard") ||
    pathname === "/admin"
  ) {
    return "dashboard";
  }
  if (pathname.includes("/reports")) return "reports";
  if (pathname.includes("/inquiry/")) return "split";
  if (
    pathname.includes("/inbox") ||
    pathname.includes("/unassigned") ||
    pathname.includes("/drafts") ||
    pathname.includes("/outbound") ||
    pathname.includes("/comments") ||
    pathname.includes("/audit") ||
    pathname.includes("/peykar")
  ) {
    return "inbox";
  }
  if (pathname.includes("/new") || pathname.includes("/categories")) return "form";
  if (pathname.startsWith("/portal")) return "portal";
  if (
    pathname.includes("/system") ||
    pathname.includes("/settings") ||
    pathname.includes("/roles") ||
    pathname.includes("/messengers")
  ) {
    return "system";
  }
  return "default";
}

export function PageSkeleton({
  variant = "default",
  className,
}: {
  variant?: SkeletonVariant;
  className?: string;
}) {
  const body = (() => {
    switch (variant) {
      case "dashboard":
        return <DashboardSkeleton />;
      case "inbox":
        return <InboxSkeleton />;
      case "split":
        return <SplitReviewSkeleton />;
      case "reports":
        return <ReportsSkeleton />;
      case "form":
        return <FormSkeleton />;
      case "portal":
        return <PortalSkeleton />;
      case "system":
        return <SystemSkeleton />;
      default:
        return <DefaultSkeleton />;
    }
  })();

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="در حال بارگذاری صفحه"
      className={cn("opacity-100 transition-opacity duration-300", className)}
    >
      <span className="sr-only">در حال بارگذاری...</span>
      {body}
    </div>
  );
}

function PageHeaderBones({ actions = 1 }: { actions?: number }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56 sm:w-72" />
        <Skeleton className="h-3.5 w-40 sm:w-64" />
      </div>
      {actions > 0 ? (
        <div className="flex gap-2">
          {Array.from({ length: actions }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-28" />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderBones />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-8" />
            </div>
            <Skeleton className="h-8 w-20" />
          </SkeletonCard>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SkeletonCard className="min-h-[280px] space-y-4">
          <Skeleton className="h-4 w-40" />
          <div className="mx-auto flex h-48 w-48 items-center justify-center">
            <Skeleton className="h-44 w-44 !rounded-full" />
          </div>
        </SkeletonCard>
        <SkeletonCard className="min-h-[280px] space-y-4">
          <Skeleton className="h-4 w-48" />
          <div className="space-y-3 pt-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 flex-1" style={{ width: `${70 - i * 8}%` }} />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </div>
      <SkeletonCard className="space-y-3">
        <Skeleton className="h-4 w-52" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-9 flex-1" />
            <Skeleton className="h-9 w-24" />
            <Skeleton pill className="h-7 w-16" />
          </div>
        ))}
      </SkeletonCard>
    </div>
  );
}

export function InboxSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderBones actions={0} />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} pill className="h-9 w-24" />
        ))}
      </div>
      <SkeletonCard padded={false}>
        <div className="border-b border-border/60 bg-surface-2/40 px-4 py-3">
          <div className="grid grid-cols-12 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="col-span-2 h-3" />
            ))}
          </div>
        </div>
        <div className="divide-y divide-border/50">
          {Array.from({ length: 7 }).map((_, row) => (
            <div key={row} className="grid grid-cols-12 items-center gap-3 px-4 py-3.5">
              <Skeleton className="col-span-2 h-3.5" />
              <Skeleton className="col-span-3 h-3.5" />
              <Skeleton className="col-span-3 h-3.5" />
              <Skeleton pill className="col-span-2 h-6 w-20" />
              <Skeleton pill className="col-span-2 h-6 w-16" />
            </div>
          ))}
        </div>
      </SkeletonCard>
    </div>
  );
}

/** Split-view like manager/expert inquiry review — mirrors reference side card + main. */
export function SplitReviewSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <SkeletonCard className="space-y-4">
          <Skeleton className="aspect-[4/3] w-full !rounded-2xl" />
          <Skeleton className="h-4 w-40" />
          <SkeletonLines count={5} />
          <Skeleton className="mt-2 h-11 w-full" />
        </SkeletonCard>
        <div className="space-y-4">
          <SkeletonCard className="min-h-[180px] space-y-4">
            <Skeleton className="h-5 w-48" />
            <SkeletonLines count={4} widths={["100%", "95%", "88%", "72%"]} />
          </SkeletonCard>
          <SkeletonCard className="space-y-4">
            <Skeleton className="h-4 w-36" />
            <SkeletonLines count={6} />
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Skeleton pill className="h-8 w-20" />
              <Skeleton pill className="h-8 w-24" />
              <Skeleton pill className="h-8 w-16" />
            </div>
          </SkeletonCard>
          <div className="flex flex-wrap justify-end gap-2">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-36" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportsSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderBones actions={2} />
      <SkeletonCard className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-28" />
          ))}
        </div>
      </SkeletonCard>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} pill className="h-9 w-24" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SkeletonCard className="min-h-[300px] space-y-4">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-56 w-full !rounded-2xl" />
        </SkeletonCard>
        <SkeletonCard className="min-h-[300px] space-y-3">
          <Skeleton className="h-4 w-40" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </SkeletonCard>
      </div>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderBones actions={0} />
      <SkeletonCard className="mx-auto max-w-3xl space-y-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-36 w-full !rounded-2xl" />
        <div className="flex justify-end gap-2 pt-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-32" />
        </div>
      </SkeletonCard>
    </div>
  );
}

/** Portal home — hero + cards, similar to reference composition. */
export function PortalSkeleton() {
  return (
    <div className="space-y-5">
      <SkeletonCard className="space-y-4 !p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-3.5 w-48" />
          </div>
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} pill className="h-8 w-24" />
          ))}
        </div>
      </SkeletonCard>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <SkeletonCard className="space-y-4">
          <Skeleton className="aspect-square w-full !rounded-2xl" />
          <SkeletonLines count={4} />
          <Skeleton className="h-11 w-full" />
        </SkeletonCard>
        <div className="space-y-4">
          <SkeletonCard className="min-h-[160px] space-y-3">
            <Skeleton className="h-5 w-52" />
            <SkeletonLines count={5} />
          </SkeletonCard>
          <SkeletonCard className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <SkeletonLines count={4} />
            <div className="flex justify-end gap-2">
              <Skeleton pill className="h-8 w-20" />
              <Skeleton pill className="h-8 w-24" />
              <Skeleton pill className="h-8 w-16" />
            </div>
          </SkeletonCard>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonCard key={i} className="space-y-3">
            <Skeleton className="h-28 w-full !rounded-2xl" />
            <Skeleton className="h-4 w-[75%]" />
            <SkeletonLines count={2} />
          </SkeletonCard>
        ))}
      </div>
    </div>
  );
}

export function SystemSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderBones actions={1} />
      <div className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} className="space-y-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <SkeletonLines count={2} />
          </SkeletonCard>
        ))}
      </div>
    </div>
  );
}

export function DefaultSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderBones />
      <SkeletonCard className="space-y-4">
        <SkeletonLines count={8} />
      </SkeletonCard>
      <div className="grid gap-4 md:grid-cols-2">
        <SkeletonCard className="min-h-[160px] space-y-3">
          <Skeleton className="h-4 w-32" />
          <SkeletonLines count={4} />
        </SkeletonCard>
        <SkeletonCard className="min-h-[160px] space-y-3">
          <Skeleton className="h-4 w-36" />
          <SkeletonLines count={4} />
        </SkeletonCard>
      </div>
    </div>
  );
}
