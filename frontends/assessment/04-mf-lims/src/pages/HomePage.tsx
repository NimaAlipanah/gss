import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLimsStore } from "@/store/lims-store";

export default function HomePage() {
  const navigate = useNavigate();
  const getHomePath = useLimsStore((s) => s.getHomePath);

  useEffect(() => {
    navigate(getHomePath(), { replace: true });
  }, [getHomePath, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[color:var(--color-background)] px-4">
      <div className="rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-6 py-5 text-sm text-[color:var(--color-muted)] shadow-[var(--elevation-card-shadow)]">
        در حال هدایت به فضای کاری نقش فعال...
      </div>
    </div>
  );
}
