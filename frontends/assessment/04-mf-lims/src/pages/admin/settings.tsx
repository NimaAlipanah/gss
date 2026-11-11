import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/** Bridge: legacy /admin/settings → system SLA settings. */
export default function LegacySettingsRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/admin/system/settings", { replace: true });
  }, [navigate]);

  return (
    <div className="rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 text-sm text-[color:var(--color-muted)] shadow-[var(--elevation-card-shadow)]">
      در حال هدایت به تنظیمات سیستم و تایمرهای SLA...
    </div>
  );
}
