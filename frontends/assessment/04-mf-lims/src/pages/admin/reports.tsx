import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLimsStore } from "@/store/lims-store";

/** Bridge: all staff report entry points land on the unified RPT hub. */
export default function AdminReportsBridgePage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);

  useEffect(() => {
    if (role === "ROLE_USER" || role === "GUEST_INACTIVE") {
      navigate("/", { replace: true });
      return;
    }
    // کارشناس به BI ملی مدیرکل دسترسی ندارد — داشبورد عملیاتی خودش
    if (role === "ROLE_EXPERT") {
      navigate("/admin", { replace: true });
      return;
    }
    navigate("/admin/manager/reports", { replace: true });
  }, [role, navigate]);

  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-6 text-sm text-muted shadow-[var(--elevation-card-shadow)]">
      در حال هدایت به مرکز گزارش‌ها...
    </div>
  );
}
