import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import { fetchCertificateClasses } from '../api/studentCertificates';
import { ManagerGradeCertificateInlinePanel } from './ManagerGradeCertificateInlinePanel';
import { useInternshipModuleAccess } from '../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../utils/internshipModuleAccess';
import { toPersianDigits } from '../utils/persianDigits';

export function ManagerCertificateIssuePage() {
  const { canWrite } = useInternshipModuleAccess();
  const canIssue = canWrite('certificate_issue');

  const [selectedClassId, setSelectedClassId] = useState('');

  const classesQuery = useQuery({
    queryKey: ['internship', 'certificateClasses'],
    queryFn: fetchCertificateClasses,
    staleTime: 15_000,
  });

  const classes = classesQuery.data?.classes ?? [];

  const selectedClass = useMemo(
    () => classes.find((c) => c.operationalClassId === selectedClassId) ?? null,
    [classes, selectedClassId],
  );

  return (
    <Stack spacing={2}>
      {!canIssue ? (
        <Alert severity="info" sx={{ borderRadius: 2 }}>
          {MODULE_ACCESS_READ_ONLY_MESSAGE_FA}
        </Alert>
      ) : null}

      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1 }}>
            <WorkspacePremiumOutlinedIcon color="primary" />
            <Typography variant="h6" fontWeight={800}>
              صدور گواهی پایان دوره کارورزی
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.8 }}>
            فقط کلاس‌هایی که نمرات آن‌ها تأیید نهایی مدیر شده‌اند در این فهرست نمایش داده می‌شوند.
            برای صدور سریع‌تر، از همان صفحه «ارزیابی و نمرات» پس از تأیید نهایی استفاده کنید.
          </Typography>

          {classesQuery.isLoading ? (
            <LinearProgress />
          ) : classesQuery.error ? (
            <Alert severity="error">{(classesQuery.error as Error)?.message || 'خطا در بارگذاری کلاس‌ها'}</Alert>
          ) : classes.length === 0 ? (
            <Alert severity="info">کلاسی با وضعیت تأیید نهایی نمرات یافت نشد.</Alert>
          ) : (
            <FormControl size="small" sx={{ minWidth: 320, maxWidth: '100%' }}>
              <InputLabel>انتخاب کلاس</InputLabel>
              <Select
                label="انتخاب کلاس"
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(String(e.target.value));
                }}
              >
                {classes.map((c) => (
                  <MenuItem key={c.operationalClassId} value={c.operationalClassId}>
                    {c.className} — {c.courseDisplayName} ({toPersianDigits(c.certificateCount)}/
                    {toPersianDigits(c.passCount)} صادرشده)
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </CardContent>
      </Card>

      {selectedClass ? (
        <ManagerGradeCertificateInlinePanel
          operationalClassId={selectedClass.operationalClassId}
          classTitle={selectedClass.className}
          classSubtitle={`${selectedClass.major} — پایه ${selectedClass.grade} — ${selectedClass.courseDisplayName}`}
          embedded={false}
        />
      ) : null}
    </Stack>
  );
}
