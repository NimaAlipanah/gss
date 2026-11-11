import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLimsStore } from "@/store/lims-store";

export default function AdminInboxBridgePage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);

  useEffect(() => {
    if (role === "ROLE_EXPERT") {
      navigate("/admin/expert/inbox", { replace: true });
      return;
    }
    navigate("/admin/manager/inbox", { replace: true });
  }, [role, navigate]);

  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-6 text-sm text-muted shadow-[var(--elevation-card-shadow)]">
      در حال هدایت به کارتابل نقش فعال...
    </div>
  );
}
