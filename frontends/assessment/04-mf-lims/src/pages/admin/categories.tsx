import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLimsStore } from "@/store/lims-store";

export default function AdminCategoriesBridgePage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);

  useEffect(() => {
    if (role === "ROLE_EXPERT") {
      navigate("/admin/expert/categories", { replace: true });
      return;
    }
    navigate("/admin/expert/categories", { replace: true });
  }, [role, navigate]);

  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-6 text-sm text-muted shadow-[var(--elevation-card-shadow)]">
      در حال هدایت به مدیریت دسته‌بندی‌ها...
    </div>
  );
}
