// import { Box, Tab, Tabs, Typography } from '@mui/material';
// import { useEffect, useMemo } from 'react';
// import { useNavigate, useParams } from 'react-router-dom';
// import { useAuth } from '@integrated-systems/shared-ui';
// import { ROLE_BUILD_TABS, type RoleBuildTabSlug } from '../config/iamSectionPaths';
// import { IamAppsPage } from './IamAppsPage';
// import { IamPackagesPage } from './IamPackagesPage';
// import { IamRoleNamesPage } from './IamRoleNamesPage';
// import { IamOrganPathsPage } from './IamOrganPathsPage';
// import { IamTagsPage } from './IamTagsPage';

// const VALID_TAB_SLUGS = new Set<string>(ROLE_BUILD_TABS.map((t) => t.slug));

// export function RoleBuildSettingsPage() {
//   const { tab: tabParam } = useParams<{ tab: string }>();
//   const navigate = useNavigate();
//   const { hasSectionAccess } = useAuth();

//   const visibleTabs = useMemo(
//     () => ROLE_BUILD_TABS.filter((t) => hasSectionAccess(t.spaPath)),
//     [hasSectionAccess]
//   );

//   const currentSlug = (tabParam && VALID_TAB_SLUGS.has(tabParam) ? tabParam : 'apps') as RoleBuildTabSlug;

//   useEffect(() => {
//     if (!visibleTabs.length) return;
//     if (!visibleTabs.some((t) => t.slug === currentSlug)) {
//       navigate(`/role-build-settings/${visibleTabs[0].slug}`, { replace: true });
//     }
//   }, [currentSlug, visibleTabs, navigate]);

//   const rawIndex = visibleTabs.findIndex((t) => t.slug === currentSlug);
//   const tabIndex = rawIndex >= 0 ? rawIndex : 0;

//   const setTabBySlug = (slug: RoleBuildTabSlug) => {
//     navigate(`/role-build-settings/${slug}`, { replace: true });
//   };

//   return (
//     <Box>
//       <Typography variant="h6" sx={{ mb: 2 }}>
//         تنظیمات ساخت نقش
//       </Typography>

//       {visibleTabs.length === 0 ? (
//         <Typography color="text.secondary">هیچ تب مجازی برای نقش شما تعریف نشده است.</Typography>
//       ) : (
//         <>
//           <Tabs value={tabIndex} onChange={(_, v) => setTabBySlug(visibleTabs[v].slug)} sx={{ mb: 2 }}>
//             {visibleTabs.map((t) => (
//               <Tab key={t.slug} label={t.label} {...{ 'data-spa-path': t.spaPath }} />
//             ))}
//           </Tabs>

//           {visibleTabs[tabIndex]?.slug === 'apps' && <IamAppsPage />}
//           {visibleTabs[tabIndex]?.slug === 'packages' && <IamPackagesPage />}
//           {visibleTabs[tabIndex]?.slug === 'role-names' && <IamRoleNamesPage />}
//           {visibleTabs[tabIndex]?.slug === 'organ-paths' && <IamOrganPathsPage />}
//           {visibleTabs[tabIndex]?.slug === 'tags' && <IamTagsPage />}
//         </>
//       )}
//     </Box>
//   );
// }
