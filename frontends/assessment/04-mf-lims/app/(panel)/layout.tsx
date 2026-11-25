"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth";
import { loginHref } from "@/src/env";
import { Shell } from "@/components/shell";
import { ShellSkeleton } from "@/components/ui";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  // logout با mock → / (picker). cold بدون session → SSO shell (نه کارت ثابت).
  const hadSession =
    typeof window !== "undefined" && sessionStorage.getItem("lims_user") !== null;

  useEffect(() => {
    if (!ready || user) return;
    if (hadSession) {
      router.replace("/");
      return;
    }
    window.location.assign(loginHref());
  }, [ready, user, hadSession, router]);

  if (!ready || !user) return <ShellSkeleton label="در حال بررسی نشست" />;
  return <Shell>{children}</Shell>;
}
