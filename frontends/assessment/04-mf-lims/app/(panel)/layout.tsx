"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth";
import { Shell } from "@/components/shell";
import { Loading } from "@/components/ui";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace("/");
  }, [ready, user, router]);
  if (!ready || !user) return <Loading label="در حال بررسی نشست" />;
  return <Shell>{children}</Shell>;
}
