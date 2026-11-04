import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Box,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import EngineeringOutlinedIcon from '@mui/icons-material/EngineeringOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import type { InternshipClassificationMonitoringCaseDetail } from '../api/monitoring';
import { WorkflowInfoTile } from './InternshipWorkflowTimelineUi';
import { formatPersianDateTime, toPersianDigits } from '../utils/persianDigits';
import { ensureMajorDisplayLoaded } from '../utils/majorDisplay';
import {
  internshipClassificationStatusFa,
  internshipPeriodLocationFa,
} from '../utils/internshipResetLabels';
import {
  monitoringEmbeddedTableSx,
  monitoringTableContainerSx,
} from '../pages/hq/hqWorkflowUiStyles';

function InfoSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: 'action.hover' }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </Box>
        <Typography variant="subtitle2" fontWeight={900}>
          {title}
        </Typography>
      </Stack>
      {children}
    </Paper>
  );
}

function formatClassCapacity(studentCount: number, maxStudents: number | null): string {
  const max = maxStudents != null && maxStudents > 0 ? maxStudents : 30;
  const count = Math.max(0, studentCount);
  return `${toPersianDigits(String(count))} از ${toPersianDigits(String(max))}`;
}

function StaffPersonBlock({
  title,
  icon,
  name,
  nationalId,
}: {
  title: string;
  icon: ReactNode;
  name: string;
  nationalId: string;
}) {
  const nameDisplay = name.trim() || '—';
  const nationalDisplay = nationalId.trim() ? toPersianDigits(nationalId) : '—';
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: 'background.paper', height: '100%' }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </Box>
        <Typography variant="subtitle2" fontWeight={800}>
          {title}
        </Typography>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        <Box sx={{ px: 1.5, py: 1.25, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Typography variant="caption" color="text.secondary" display="block">
            نام
          </Typography>
          <Typography variant="body2" fontWeight={800} sx={{ mt: 0.35 }}>
            {nameDisplay}
          </Typography>
        </Box>
        <Box sx={{ px: 1.5, py: 1.25, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Typography variant="caption" color="text.secondary" display="block">
            کد ملی
          </Typography>
          <Typography variant="body2" fontWeight={800} sx={{ mt: 0.35 }}>
            {nationalDisplay}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
}

export function InternshipClassificationMonitoringDetailPanel({
  detail,
  loading,
  error,
}: {
  detail: InternshipClassificationMonitoringCaseDetail | null;
  loading: boolean;
  error: string | null;
}) {
  const theme = useTheme();
  const [majorDisplay, setMajorDisplay] = useState('');

  useEffect(() => {
    const raw = String(detail?.major ?? '').trim();
    if (!raw) {
      setMajorDisplay('');
      return;
    }
    if (!/^\d+$/.test(raw)) {
      setMajorDisplay(raw);
      return;
    }
    let cancelled = false;
    void ensureMajorDisplayLoaded(raw).then((display) => {
      if (!cancelled) setMajorDisplay(display);
    });
    return () => {
      cancelled = true;
    };
  }, [detail?.major]);

  if (loading) return <LinearProgress sx={{ mb: 2 }} />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!detail) return null;

  const statusFa = internshipClassificationStatusFa(detail.flowBusinessState || detail.status);
  const periodFa = internshipPeriodLocationFa(detail.periodType, detail.locationScope);
  const courseTitle = detail.courseDisplayName || detail.planTitle || '—';
  const majorLabel = majorDisplay || detail.major || '—';
  const classStatusFa = detail.classificationComplete ? 'کلاس‌بندی تکمیل شده' : statusFa;
  const capacityFa = formatClassCapacity(detail.studentCount, detail.maxStudents);
  const isOutside = String(detail.locationScope || '').trim() === 'outside_school';

  return (
    <Stack gap={2}>
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          borderRadius: 3,
          bgcolor: detail.classificationComplete ? 'success.50' : 'info.50',
        }}
      >
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={2} flexWrap="wrap">
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              وضعیت کلاس‌بندی
            </Typography>
            <Typography variant="h6" fontWeight={900} sx={{ mt: 0.25 }}>
              {classStatusFa}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {detail.className ? `کلاس «${detail.className}»` : '—'}
              {detail.trackingCode ? ` · کد پیگیری ${detail.trackingCode}` : ''}
            </Typography>
          </Box>
          {statusFa && statusFa !== '—' && (
            <Chip size="small" color="primary" variant="outlined" label={statusFa} sx={{ fontWeight: 700 }} />
          )}
        </Stack>
      </Paper>

      <InfoSection title="اطلاعات کلاس، مدرسه و مجوز دوره" icon={<SchoolOutlinedIcon sx={{ fontSize: 20 }} />}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
            gap: 1.5,
          }}
        >
          <WorkflowInfoTile label="استان" value={detail.province} />
          <WorkflowInfoTile label="منطقه" value={detail.region} />
          <WorkflowInfoTile label="مدرسه" value={detail.schoolName} />
          <WorkflowInfoTile label="سال تحصیلی" value={detail.academicYear} />
          <WorkflowInfoTile label="نوع دوره / محل" value={periodFa} />
          <WorkflowInfoTile label="کد / مجوز دوره" value={detail.permitNumber} />
          <WorkflowInfoTile label="عنوان مجوز / دوره" value={courseTitle} />
          <WorkflowInfoTile label="نام کلاس" value={detail.className} />
          <WorkflowInfoTile label="وضعیت کلاس" value={classStatusFa} />
          <WorkflowInfoTile label="پایه" value={detail.grade} />
          <WorkflowInfoTile label="رشته" value={majorLabel} />
          <WorkflowInfoTile label="گروه رشته" value={detail.majorGroupLabel || detail.majorGroup} />
          <WorkflowInfoTile
            label="ساعات دوره"
            value={detail.totalHours != null ? toPersianDigits(String(detail.totalHours)) : ''}
          />
          <WorkflowInfoTile label="ظرفیت کلاس" value={capacityFa} />
          <WorkflowInfoTile label="ایجاد" value={formatPersianDateTime(detail.createdAt)} />
          <WorkflowInfoTile label="آخرین تغییر" value={formatPersianDateTime(detail.updatedAt)} />
        </Box>
      </InfoSection>

      <InfoSection
        title={isOutside ? 'مربی ناظر و کارشناس کارگاه' : 'مربی ناظر'}
        icon={<BadgeOutlinedIcon sx={{ fontSize: 20 }} />}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: isOutside ? 'repeat(2, minmax(0, 1fr))' : '1fr' },
            gap: 1.5,
          }}
        >
          <StaffPersonBlock
            title="مربی ناظر"
            icon={<BadgeOutlinedIcon sx={{ fontSize: 20 }} />}
            name={detail.supervisorName}
            nationalId={detail.supervisorNationalId}
          />
          {isOutside ? (
            <>
              <StaffPersonBlock
                title="کارشناس کارگاه"
                icon={<EngineeringOutlinedIcon sx={{ fontSize: 20 }} />}
                name={detail.workshopExpertName || '—'}
                nationalId={detail.workshopExpertNationalId}
              />
              <Typography
                variant="caption"
                sx={{
                  gridColumn: '1 / -1',
                  color: 'warning.dark',
                  bgcolor: 'warning.50',
                  border: 1,
                  borderColor: 'warning.light',
                  borderRadius: 2,
                  px: 1.5,
                  py: 1,
                  display: 'block',
                }}
              >
                وجود کارشناس کارگاه حتمی نیست
              </Typography>
            </>
          ) : null}
        </Box>
      </InfoSection>

      <InfoSection title="هنرجویان کلاس" icon={<GroupsOutlinedIcon sx={{ fontSize: 20 }} />}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {capacityFa} هنرجو
        </Typography>
        {detail.students.length ? (
          <TableContainer sx={monitoringTableContainerSx()}>
            <Table size="small" stickyHeader sx={monitoringEmbeddedTableSx(theme)}>
              <TableHead>
                <TableRow>
                  <TableCell>ردیف</TableCell>
                  <TableCell>نام هنرجو</TableCell>
                  <TableCell>کد ملی</TableCell>
                  <TableCell align="center">پایه</TableCell>
                  <TableCell>رشته</TableCell>
                  <TableCell>گروه رشته</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {detail.students.map((s, idx) => (
                  <TableRow key={s.id} hover>
                    <TableCell>{toPersianDigits(String(idx + 1))}</TableCell>
                    <TableCell>{s.fullName || '—'}</TableCell>
                    <TableCell>{s.nationalCode ? toPersianDigits(s.nationalCode) : '—'}</TableCell>
                    <TableCell align="center">{s.grade ? toPersianDigits(s.grade) : '—'}</TableCell>
                    <TableCell>{s.major || '—'}</TableCell>
                    <TableCell>{s.majorGroupLabel || s.majorGroup || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography variant="body2" color="text.secondary">
            هنوز هنرجویی به این کلاس اختصاص داده نشده است.
          </Typography>
        )}
      </InfoSection>
    </Stack>
  );
}
