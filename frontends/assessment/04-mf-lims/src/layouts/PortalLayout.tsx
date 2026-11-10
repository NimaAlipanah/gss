import { Outlet } from 'react-router-dom';
import { PortalShell } from '@/components/shells/PortalShell';
import { RoleRouteGuard } from '@/components/shells/RoleRouteGuard';

export default function PortalLayout() {
  return (
    <RoleRouteGuard>
      <PortalShell>
        <Outlet />
      </PortalShell>
    </RoleRouteGuard>
  );
}
