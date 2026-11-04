import { useEffect, useState } from 'react';
import { Box, Button, Alert, LinearProgress } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { HqInternshipAnalyticsReportPage } from './HqInternshipAnalyticsReportPage';
import { HqLocationAnalyticsReportPage } from './HqLocationAnalyticsReportPage';
import { HqClassificationAnalyticsReportPage } from './HqClassificationAnalyticsReportPage';
import { HqStaffAssignmentAnalyticsReportPage } from './HqStaffAssignmentAnalyticsReportPage';
import { HqGradeCertificateAnalyticsReportPage } from './HqGradeCertificateAnalyticsReportPage';
import { HqInternshipOverviewReportPage } from './HqInternshipOverviewReportPage';
import { HqInternshipPerformanceReportPage } from './HqInternshipPerformanceReportPage';
import { navigateHqAnalyticsReport, parseHqAnalyticsReportKey, type HqAnalyticsReportKey } from './hqAnalyticsReportNav';
import { HQ_ANALYTICS_ACCESS_REPORTS } from '../../api/hqAnalyticsAccess';
import { analyticsGrant, useHqAnalyticsAccess } from './useHqAnalyticsAccess';

export type HqAnalyticsProcessTab = 'permit' | 'location' | 'classification' | 'staff_assignment' | 'grade_certificate';

const BACK_BTN_SX = {
  gap: 1,
  px: 1.25,
  '& .MuiButton-startIcon': { ml: 1, mr: 0 },
};

function useAnalyticsReportKey(): HqAnalyticsReportKey {
  const [key, setKey] = useState<HqAnalyticsReportKey>(() => parseHqAnalyticsReportKey());
  useEffect(() => {
    const sync = () => setKey(parseHqAnalyticsReportKey());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return key;
}

export function HqInternshipAnalyticsShellPage() {
  const report = useAnalyticsReportKey();
  const access = useHqAnalyticsAccess();
  const grant = analyticsGrant(access, report);
  const fallback = HQ_ANALYTICS_ACCESS_REPORTS.find((key) => analyticsGrant(access, key)?.enabled) ?? null;

  if (!access) {
    return (
      <Box dir="rtl" sx={{ p: 3 }}>
        <LinearProgress />
      </Box>
    );
  }

  if (!grant?.enabled) {
    return (
      <Box dir="rtl" sx={{ p: 3 }}>
        <Alert
          severity="warning"
          action={
            fallback ? (
              <Button color="inherit" size="small" onClick={() => navigateHqAnalyticsReport(fallback)}>
                گزارش باز
              </Button>
            ) : null
          }
        >
          این گزارش برای نقش شما بسته است.
        </Alert>
      </Box>
    );
  }

  return (
    <Box dir="rtl" sx={{ minHeight: '100%', bgcolor: 'transparent' }}>
      {report !== 'overview' && analyticsGrant(access, 'overview')?.enabled ? (
        <Box sx={{ px: { xs: 1.5, md: 2.5 }, pt: { xs: 1.5, md: 2 } }}>
          <Button
            variant="text"
            startIcon={<ArrowForwardIcon fontSize="small" />}
            onClick={() => navigateHqAnalyticsReport('overview')}
            sx={BACK_BTN_SX}
          >
            بازگشت به گزارش جامع
          </Button>
        </Box>
      ) : null}
      {report === 'overview' ? (
        <HqInternshipOverviewReportPage />
      ) : report === 'performance' ? (
        <HqInternshipPerformanceReportPage />
      ) : report === 'permit' ? (
        <HqInternshipAnalyticsReportPage />
      ) : report === 'location' ? (
        <HqLocationAnalyticsReportPage />
      ) : report === 'classification' ? (
        <HqClassificationAnalyticsReportPage />
      ) : report === 'staff_assignment' ? (
        <HqStaffAssignmentAnalyticsReportPage />
      ) : (
        <HqGradeCertificateAnalyticsReportPage />
      )}
    </Box>
  );
}
