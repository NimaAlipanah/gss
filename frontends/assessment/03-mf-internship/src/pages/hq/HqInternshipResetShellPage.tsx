import { useState } from 'react';
import { Box, Paper, Tab, Tabs, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import { HqInternshipResetPage } from './HqInternshipResetPage';
import { HqLocationResetPage } from './HqLocationResetPage';
import { HqClassificationResetPage } from './HqClassificationResetPage';
import { HqStaffAssignmentResetPage } from './HqStaffAssignmentResetPage';
import { HqGradeCertificateResetPage } from './HqGradeCertificateResetPage';
import { hqWorkflowCardTopInsetBarSx, hqWorkflowPrimaryTabsSx } from './hqWorkflowUiStyles';

export type HqResetProcessTab = 'permit' | 'location' | 'classification' | 'staffAssignment' | 'gradeCertificate';

export function HqInternshipResetShellPage() {
  const theme = useTheme();
  const [tab, setTab] = useState<HqResetProcessTab>('permit');

  return (
    <Box dir="rtl" sx={{ minHeight: '100%', bgcolor: alpha(theme.palette.error.main, 0.02) }}>
      <Paper
        elevation={0}
        sx={{
          mx: { xs: 1.5, md: 2.5 },
          mt: { xs: 1.5, md: 2.5 },
          mb: 0,
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        <Box sx={hqWorkflowCardTopInsetBarSx(theme)} />
        <Box sx={{ px: 2, pt: 1.5, pb: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <RestartAltOutlinedIcon color="error" />
            <Typography variant="overline" color="error" fontWeight={800}>
              ریست فرایند ستاد
            </Typography>
          </Box>
          <Tabs
            value={tab}
            onChange={(_e, v: HqResetProcessTab) => setTab(v)}
            sx={hqWorkflowPrimaryTabsSx(theme)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab value="permit" label="مجوز دوره کارآموزی" />
            <Tab value="location" label="ثبت محل کارورزی" />
            <Tab value="classification" label="کلاس‌بندی" />
            <Tab value="staffAssignment" label="تخصیص نیروی اداری" />
            <Tab value="gradeCertificate" label="ثبت نمره و گواهینامه" />
          </Tabs>
        </Box>
      </Paper>
      <Box sx={{ pt: 0 }}>
        {tab === 'permit' ? (
          <HqInternshipResetPage embeddedInShell />
        ) : tab === 'location' ? (
          <HqLocationResetPage />
        ) : tab === 'classification' ? (
          <HqClassificationResetPage />
        ) : tab === 'staffAssignment' ? (
          <HqStaffAssignmentResetPage />
        ) : (
          <HqGradeCertificateResetPage />
        )}
      </Box>
    </Box>
  );
}
