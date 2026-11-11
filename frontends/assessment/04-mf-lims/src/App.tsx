import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { env } from './env';
import { Providers } from '@/components/shells/Providers';
import PortalLayout from './layouts/PortalLayout';
import AdminLayout from './layouts/AdminLayout';

import HomePage from './pages/HomePage';
import InactivePage from './pages/inactive';
import PortalHome from './pages/portal';
import PortalNew from './pages/portal/new';
import PortalDashboard from './pages/portal/dashboard';
import PortalInquiry from './pages/portal/inquiry/$id';
import PortalMyInquiries from './pages/portal/my-inquiries';
import PortalNewInquiry from './pages/portal/new-inquiry';
import PortalSearch from './pages/portal/search';

import AdminHome from './pages/admin';
import AdminInbox from './pages/admin/inbox';
import AdminCategories from './pages/admin/categories';
import AdminComments from './pages/admin/comments';
import AdminDrafts from './pages/admin/drafts';
import AdminOutbound from './pages/admin/outbound';
import AdminUnassigned from './pages/admin/unassigned';
import AdminPeykar from './pages/admin/peykar';
import AdminReports from './pages/admin/reports';
import AdminSettings from './pages/admin/settings';

import ExpertInbox from './pages/admin/expert/inbox';
import ExpertInquiry from './pages/admin/expert/inquiry/$id';
import ExpertCategories from './pages/admin/expert/categories';
import ExpertPeykar from './pages/admin/expert/peykar-errors';
import ExpertKnowledge from './pages/admin/expert/knowledge';
import ExpertFaqProactive from './pages/admin/expert/faq-proactive';

import ManagerDashboard from './pages/admin/manager/dashboard';
import ManagerInbox from './pages/admin/manager/inbox';
import ManagerInquiry from './pages/admin/manager/inquiry/$id';
import ManagerReports from './pages/admin/manager/reports';

import SystemDashboard from './pages/admin/system/dashboard';
import SystemSettings from './pages/admin/system/settings';
import SystemMessengers from './pages/admin/system/messengers';
import SystemAudit from './pages/admin/system/audit';
import SystemRoles from './pages/admin/system/roles';
import SystemTransfer from './pages/admin/system/transfer';

export default function App() {
  return (
    <Providers>
      <BrowserRouter basename={env.APP_BASENAME}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/inactive" element={<InactivePage />} />

          <Route path="/portal" element={<PortalLayout />}>
            <Route index element={<PortalHome />} />
            <Route path="new" element={<PortalNew />} />
            <Route path="new-inquiry" element={<PortalNewInquiry />} />
            <Route path="dashboard" element={<PortalDashboard />} />
            <Route path="my-inquiries" element={<PortalMyInquiries />} />
            <Route path="search" element={<PortalSearch />} />
            <Route path="inquiry/:id" element={<PortalInquiry />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminHome />} />
            <Route path="inbox" element={<AdminInbox />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="comments" element={<AdminComments />} />
            <Route path="drafts" element={<AdminDrafts />} />
            <Route path="outbound" element={<AdminOutbound />} />
            <Route path="unassigned" element={<AdminUnassigned />} />
            <Route path="peykar" element={<AdminPeykar />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="settings" element={<AdminSettings />} />

            <Route path="expert/inbox" element={<ExpertInbox />} />
            <Route path="expert/inquiry/:id" element={<ExpertInquiry />} />
            <Route path="expert/categories" element={<ExpertCategories />} />
            <Route path="expert/peykar-errors" element={<ExpertPeykar />} />
            <Route path="expert/knowledge" element={<ExpertKnowledge />} />
            <Route path="expert/faq-proactive" element={<ExpertFaqProactive />} />

            <Route path="manager/dashboard" element={<ManagerDashboard />} />
            <Route path="manager/inbox" element={<ManagerInbox />} />
            <Route path="manager/inquiry/:id" element={<ManagerInquiry />} />
            <Route path="manager/reports" element={<ManagerReports />} />

            <Route path="system/dashboard" element={<SystemDashboard />} />
            <Route path="system/settings" element={<SystemSettings />} />
            <Route path="system/messengers" element={<SystemMessengers />} />
            <Route path="system/audit" element={<SystemAudit />} />
            <Route path="system/roles" element={<SystemRoles />} />
            <Route path="system/transfer" element={<SystemTransfer />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
