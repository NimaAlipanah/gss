import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthGuard, DefaultIndexRedirect, RequireAccess } from '@integrated-systems/shared-ui';
import { Layout } from './Layout';
import { env } from './env';
import { PersonsList } from './pages/PersonsList';
import { PersonDetail } from './pages/PersonDetail';
import { OrgansList } from './pages/OrgansList';
import { OrganDetail } from './pages/OrganDetail';
import { OrganClassesList } from './pages/OrganClassesList';
import { OrganClassDetail } from './pages/OrganClassDetail';
import { RolesList } from './pages/RolesList';
import { RoleDetail } from './pages/RoleDetail';
import { ProfilesList } from './pages/ProfilesList';
import { ProfileDetail } from './pages/ProfileDetail';
import { PacksList } from './pages/PacksList';
import { PackDetail } from './pages/PackDetail';
import { GeneralPacksList } from './pages/GeneralPacksList';
import { GeneralPackDetail } from './pages/GeneralPackDetail';
import { PacksConfigList } from './pages/PacksConfigList';
import { PacksConfigDetail } from './pages/PacksConfigDetail';
import { UnitsList } from './pages/UnitsList';
import { UnitDetail } from './pages/UnitDetail';

const { SHELL_ORIGIN } = env;

function RedirectPersonToSummary() {
  return <Navigate to="summary" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<DefaultIndexRedirect fallbackIfEmptyNav="persons" />} />
        <Route
          path="persons"
          element={
            <RequireAccess rule={{ sectionPath: '/persons' }}>
              <PersonsList />
            </RequireAccess>
          }
        />
        <Route
          path="persons/:personId"
          element={
            <RequireAccess rule={{ sectionPath: '/persons' }}>
              <RedirectPersonToSummary />
            </RequireAccess>
          }
        />
        <Route
          path="persons/:personId/:tabSlug"
          element={
            <RequireAccess rule={{ sectionPath: '/persons' }}>
              <PersonDetail />
            </RequireAccess>
          }
        />
        <Route
          path="organs"
          element={
            <RequireAccess rule={{ sectionPath: '/organs' }}>
              <OrgansList />
            </RequireAccess>
          }
        />
        <Route
          path="organs/:organId"
          element={
            <RequireAccess rule={{ sectionPath: '/organs' }}>
              <OrganDetail />
            </RequireAccess>
          }
        />
        <Route
          path="organ-classes"
          element={
            <RequireAccess rule={{ sectionPath: '/organ-classes' }}>
              <OrganClassesList />
            </RequireAccess>
          }
        />
        <Route
          path="organ-classes/:organClassId"
          element={
            <RequireAccess rule={{ sectionPath: '/organ-classes' }}>
              <OrganClassDetail />
            </RequireAccess>
          }
        />
        <Route
          path="roles"
          element={
            <RequireAccess rule={{ sectionPath: '/roles' }}>
              <RolesList />
            </RequireAccess>
          }
        />
        <Route
          path="roles/:roleId"
          element={
            <RequireAccess rule={{ sectionPath: '/roles' }}>
              <RoleDetail />
            </RequireAccess>
          }
        />
        <Route
          path="profiles"
          element={
            <RequireAccess rule={{ sectionPath: '/profiles' }}>
              <ProfilesList />
            </RequireAccess>
          }
        />
        <Route
          path="profiles/:profileId"
          element={
            <RequireAccess rule={{ sectionPath: '/profiles' }}>
              <ProfileDetail />
            </RequireAccess>
          }
        />
        <Route
          path="packs"
          element={
            <RequireAccess rule={{ sectionPath: '/packs' }}>
              <PacksList />
            </RequireAccess>
          }
        />
        <Route
          path="packs/:packId"
          element={
            <RequireAccess rule={{ sectionPath: '/packs' }}>
              <PackDetail />
            </RequireAccess>
          }
        />
        <Route
          path="general-packs"
          element={
            <RequireAccess rule={{ sectionPath: '/general-packs' }}>
              <GeneralPacksList />
            </RequireAccess>
          }
        />
        <Route
          path="general-packs/:generalPackId"
          element={
            <RequireAccess rule={{ sectionPath: '/general-packs' }}>
              <GeneralPackDetail />
            </RequireAccess>
          }
        />
        <Route
          path="packs-config"
          element={
            <RequireAccess rule={{ sectionPath: '/packs-config' }}>
              <PacksConfigList />
            </RequireAccess>
          }
        />
        <Route
          path="packs-config/:configId"
          element={
            <RequireAccess rule={{ sectionPath: '/packs-config' }}>
              <PacksConfigDetail />
            </RequireAccess>
          }
        />
        <Route
          path="units"
          element={
            <RequireAccess rule={{ sectionPath: '/units' }}>
              <UnitsList />
            </RequireAccess>
          }
        />
        <Route
          path="units/:unitId"
          element={
            <RequireAccess rule={{ sectionPath: '/units' }}>
              <UnitDetail />
            </RequireAccess>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  const loginHref = `${SHELL_ORIGIN}/login?returnUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '/base-entity')}`;
  return (
    <AuthGuard env={env} loginHref={loginHref} loginMessage="برای ادامه وارد شوید.">
      <AppRoutes />
    </AuthGuard>
  );
}
