import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, type ReactNode } from "react";

import {
  canAccessAdmin,
  canAccessAdminPath,
  canAccessPortal,
  getHomePathForRole,
} from "@/lib/role-routing";
import { useLimsStore } from "@/store/lims-store";

export function RoleRouteGuard({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);
  const expireStaleInquiries = useLimsStore((s) => s.expireStaleInquiries);
  const remindManagerStep = useLimsStore((s) => s.remindManagerStep);
  const homePath = getHomePathForRole(role);

  useEffect(() => {
    expireStaleInquiries();
    remindManagerStep();
  }, [expireStaleInquiries, remindManagerStep]);

  useEffect(() => {
    if (!pathname) return;

    const onPortal = pathname.startsWith("/portal");
    const onAdmin = pathname.startsWith("/admin");
    const onInactive = pathname.startsWith("/inactive");
    const onRoot = pathname === "/";

    if (onRoot) {
      navigate(homePath, { replace: true });
      return;
    }

    if (role === "GUEST_INACTIVE" && !onInactive) {
      navigate("/inactive", { replace: true });
      return;
    }

    if (role !== "GUEST_INACTIVE" && onInactive) {
      navigate(homePath, { replace: true });
      return;
    }

    if (onPortal && !canAccessPortal(role)) {
      navigate(homePath, { replace: true });
      return;
    }

    if (onAdmin) {
      if (!canAccessAdmin(role) || !canAccessAdminPath(role, pathname)) {
        navigate(homePath, { replace: true });
      }
    }
  }, [pathname, role, homePath, navigate]);

  return <>{children}</>;
}
