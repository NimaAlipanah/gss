import { useEffect } from "react";
import { Link2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

/** Bridge route — redirects ADMIN/EXPERT nav to expert peykar-errors (access unchanged). */
export default function AdminPeykarBridgePage() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/admin/expert/peykar-errors", { replace: true });
  }, [navigate]);

  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] bg-slate-100 text-muted">
        <Link2 className="h-5 w-5" />
      </span>
      <p className="text-sm font-medium text-foreground">در حال هدایت به پنل خطاهای پرگار…</p>
      <p className="text-xs text-muted">مسیر مقصد: /admin/expert/peykar-errors</p>
    </div>
  );
}
