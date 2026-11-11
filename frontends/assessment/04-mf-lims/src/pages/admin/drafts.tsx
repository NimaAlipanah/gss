import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLimsStore } from "@/store/lims-store";

export default function AdminDraftsPage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);

  useEffect(() => {
    navigate(role === "ROLE_EXPERT" ? "/admin/expert/inbox" : "/admin", { replace: true });
  }, [role, navigate]);

  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-6 text-sm text-muted shadow-[var(--elevation-card-shadow)]">
      در حال هدایت...
    </div>
  );
}
