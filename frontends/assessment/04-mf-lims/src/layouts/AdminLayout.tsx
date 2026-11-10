import { Outlet } from 'react-router-dom';
import { AdminShell } from '@/components/shells/AdminShell';
import { RoleRouteGuard } from '@/components/shells/RoleRouteGuard';

export default function AdminLayout() {
  return (
    <RoleRouteGuard>
      <AdminShell>
        <Outlet />
      </AdminShell>
    </RoleRouteGuard>
  );
}
