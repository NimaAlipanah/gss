"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth";
import { env, loginHref } from "@/src/env";
import { Shell } from "@/components/shell";
import { ShellSkeleton } from "@/components/ui";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  // فقط وقتی نشست قطعاً موجود بوده و بعداً از دست رفته (مثلاً logout) به / برمی‌گردیم؛
  // در بارگذاری اولیه هرگز redirect نمی‌کنیم تا loop رخ ندهد.
  const [hadSession] = [typeof window !== "undefined" && sessionStorage.getItem("lims_user") !== null];

  useEffect(() => {
    if (ready && !user && hadSession) router.replace("/");
  }, [ready, user, hadSession, router]);

  if (!ready) return <ShellSkeleton label="در حال بررسی نشست" />;
  if (!user) {
    return (
      <div className="state" role="status">
        <h3 style={{ margin: "0 0 8px", color: "var(--navy)" }}>ورود لازم است</h3>
        <p style={{ margin: "0 0 16px" }}>برای دسترسی به این بخش، از پنجره خدمات وارد شوید.</p>
        <a className="btn" href={loginHref()}>
          ورود از پنجره خدمات
        </a>
      </div>
    );
  }
  return <Shell>{children}</Shell>;
}
