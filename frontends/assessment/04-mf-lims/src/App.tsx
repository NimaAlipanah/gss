import { Navigate, Outlet, Route, BrowserRouter, Routes } from "react-router-dom";
import { ProductAccessShell } from "@integrated-systems/shared-ui";
import { env } from "@/src/env";
import { AuthProvider } from "@/components/auth";
import PanelLayout from "@/app/(panel)/layout";
import LoginPage from "@/app/page";
import BankPage from "@/app/bank/page";
import BankDetailPage from "@/app/bank/[id]/page";
import TrackPage from "@/app/track/page";
import DashboardPage from "@/app/(panel)/dashboard/page";
import NewInquiryPage from "@/app/(panel)/inquiries/new/page";
import SuccessPage from "@/app/(panel)/inquiries/new/success/page";
import MyInquiriesPage from "@/app/(panel)/my/inquiries/page";
import MyInquiryPage from "@/app/(panel)/my/inquiries/[id]/page";
import ExpertInboxPage from "@/app/(panel)/expert/inbox/page";
import ExpertOutboxPage from "@/app/(panel)/expert/outbox/page";
import ExpertNewPage from "@/app/(panel)/expert/inquiries/new/page";
import ExpertInquiryPage from "@/app/(panel)/expert/inquiries/[id]/page";
import ExpertCommentsPage from "@/app/(panel)/expert/comments/page";
import CategoriesPage from "@/app/(panel)/expert/categories/page";
import ManagerInboxPage from "@/app/(panel)/manager/inbox/page";
import ManagerInquiryPage from "@/app/(panel)/manager/inquiries/[id]/page";
import ManagerCommentsPage from "@/app/(panel)/manager/comments/page";
import NotificationsPage from "@/app/(panel)/notifications/page";
import ReportsPage from "@/app/(panel)/reports/page";
import ReportPage from "@/app/(panel)/reports/[code]/page";
import SettingsPage from "@/app/(panel)/admin/settings/page";
import UsersPage from "@/app/(panel)/admin/users/page";
import PargarPage from "@/app/(panel)/admin/pargar/page";
import AuditPage from "@/app/(panel)/admin/audit/page";
import HealthPage from "@/app/(panel)/admin/health/page";

function PanelRoute() {
  return (
    <PanelLayout>
      <Outlet />
    </PanelLayout>
  );
}

export function App() {
  return (
    <ProductAccessShell homeHref={env.APP_BASENAME + "/"}>
      <AuthProvider>
        <BrowserRouter basename="/legal-inquiry">
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route path="/new" element={<Navigate to="/inquiries/new" replace />} />
            <Route path="/bank" element={<BankPage />} />
            <Route path="/bank/:id" element={<BankDetailPage />} />
            <Route path="/track" element={<TrackPage />} />
            <Route element={<PanelRoute />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/inquiries/new" element={<NewInquiryPage />} />
              <Route path="/inquiries/new/success" element={<SuccessPage />} />
              <Route path="/my/inquiries" element={<MyInquiriesPage />} />
              <Route path="/my/inquiries/:id" element={<MyInquiryPage />} />
              <Route path="/expert/inbox" element={<ExpertInboxPage />} />
              <Route path="/expert/outbox" element={<ExpertOutboxPage />} />
              <Route path="/expert/inquiries/new" element={<ExpertNewPage />} />
              <Route path="/expert/inquiries/:id" element={<ExpertInquiryPage />} />
              <Route path="/expert/comments" element={<ExpertCommentsPage />} />
              <Route path="/expert/categories" element={<CategoriesPage />} />
              <Route path="/manager/inbox" element={<ManagerInboxPage />} />
              <Route path="/manager/inquiries/:id" element={<ManagerInquiryPage />} />
              <Route path="/manager/comments" element={<ManagerCommentsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/reports/:code" element={<ReportPage />} />
              <Route path="/admin/settings" element={<SettingsPage />} />
              <Route path="/admin/users" element={<UsersPage />} />
              <Route path="/admin/pargar" element={<PargarPage />} />
              <Route path="/admin/audit" element={<AuditPage />} />
              <Route path="/admin/health" element={<HealthPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ProductAccessShell>
  );
}
