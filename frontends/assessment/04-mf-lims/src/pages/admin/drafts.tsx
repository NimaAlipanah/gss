import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useLimsStore } from "@/store/lims-store";

export default function AdminDraftsPage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);

  useEffect(() => {
    navigate(role === "ROLE_EXPERT" ? "/admin/expert/inbox" : "/admin", { replace: true });
  }, [role, navigate]);

  return <div className="p-6 text-sm text-muted">در حال هدایت...</div>;
}
