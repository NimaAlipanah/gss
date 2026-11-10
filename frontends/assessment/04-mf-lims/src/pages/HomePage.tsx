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
    <div className="flex min-h-screen items-center justify-center text-sm text-muted">
      در حال هدایت به فضای کاری نقش فعال...
    </div>
  );
}
