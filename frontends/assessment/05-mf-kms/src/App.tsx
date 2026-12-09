import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthGuard } from "@integrated-systems/shared-ui";
import { env, loginHref } from "./env";
import { KmsAuthLandingGate } from "./auth/KmsAuthLandingGate";
import { RouteSectionGuard } from "./auth/RouteSectionGuard";
import { AppShell } from "./components/AppShell";
import { DashboardPage } from "./pages/DashboardPage";
import { AuthorKartablPage } from "./pages/AuthorKartablPage";
import { ExpertInboxPage } from "./pages/ExpertInboxPage";
import { BranchesPage } from "./pages/BranchesPage";
import { SearchPage } from "./pages/SearchPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TrainingPage } from "./pages/TrainingPage";
import { LifecyclePage } from "./pages/LifecyclePage";
import { UsersAccessPage } from "./pages/UsersAccessPage";
import { ReportsPage } from "./pages/ReportsPage";
import { ProfilePage } from "./pages/ProfilePage";

function guarded(section: string, el: ReactNode) {
  return <RouteSectionGuard section={section}>{el}</RouteSectionGuard>;
}

export default function App() {
  return (
    <BrowserRouter basename={env.APP_BASENAME}>
      <KmsAuthLandingGate>
        <AuthGuard
          env={env}
          loginHref={loginHref()}
          loginMessage="برای ورود به سامانه مدیریت دانش وارد شوید."
        >
          <AppShell>
            <Routes>
              <Route path="/" element={guarded("kms.reports", <DashboardPage />)} />
              <Route path="/author" element={guarded("kms.author.kartabl", <AuthorKartablPage />)} />
              <Route path="/expert" element={guarded("kms.expert.inbox", <ExpertInboxPage />)} />
              <Route path="/branches" element={guarded("kms.branch.inbox", <BranchesPage />)} />
              <Route path="/search" element={guarded("kms.public.search", <SearchPage />)} />
              <Route path="/settings" element={guarded("kms.settings", <SettingsPage />)} />
              <Route path="/training" element={guarded("kms.training", <TrainingPage />)} />
              <Route path="/users" element={guarded("kms.users", <UsersAccessPage />)} />
              <Route path="/lifecycle" element={guarded("kms.manager.lifecycle", <LifecyclePage />)} />
              <Route path="/reports" element={guarded("kms.reports", <ReportsPage />)} />
              <Route path="/profile" element={guarded("kms.author.kartabl", <ProfilePage />)} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        </AuthGuard>
      </KmsAuthLandingGate>
    </BrowserRouter>
  );
}
