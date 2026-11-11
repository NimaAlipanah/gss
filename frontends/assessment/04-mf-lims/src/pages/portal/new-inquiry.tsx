import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/** Bridge: legacy /portal/new-inquiry → /portal/new */
export default function LegacyNewInquiryRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/portal/new", { replace: true });
  }, [navigate]);

  return (
    <div className="rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 text-sm text-[color:var(--color-muted)] shadow-[var(--elevation-card-shadow)]">
      در حال هدایت به فرم ثبت استعلام جدید...
    </div>
  );
}
