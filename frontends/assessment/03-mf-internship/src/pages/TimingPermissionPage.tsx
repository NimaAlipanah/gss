import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../../utils/internshipModuleAccess';
import { cancelCase, listMyCases, type PermissionItem, type TimingPermissionCase } from '../api/internship';
import { enrichRowsWithSchoolLocalId } from '../utils/enrichSchoolLocalIds';
import { formatSchoolNameWithLocalId } from '../utils/schoolDisplayName';
import {
  BRANCH_LABELS,
  itemStateMeta,
  LOCATION_LABELS,
  PERIOD_LABELS,
} from '../constants';

const CASE_STATUS_LABELS: Record<string, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال شده',
  in_progress: 'در حال بررسی',
  approved: 'تایید نهایی',
  rejected: 'رد شده',
  cancelled: 'لغو شده',
};

const CASE_STATUS_COLOR: Record<string, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  draft: 'default',
  submitted: 'info',
  in_progress: 'warning',
  approved: 'success',
  rejected: 'error',
  cancelled: 'default',
};

function ItemRow({ it }: { it: PermissionItem }) {
  const meta = itemStateMeta(String(it.state));
  const plan = it.operationalPlan || {};
  return (
    <TableRow hover>
      <TableCell>{plan.title || it.major || '—'}</TableCell>
      <TableCell>{PERIOD_LABELS[it.periodType] || it.periodType || '—'}</TableCell>
      <TableCell>{LOCATION_LABELS[it.locationScope] || it.locationScope || '—'}</TableCell>
      <TableCell>
        {`${BRANCH_LABELS[String(it.majorBranch)] || it.majorBranch || '—'} / ${
          it.major || '—'
        } / ${it.grade ? `پایه ${it.grade}` : '—'}`}
      </TableCell>
      <TableCell>
        {plan.startDate && plan.endDate ? `${plan.startDate} تا ${plan.endDate}` : '—'}
      </TableCell>
      <TableCell>
        <Chip size="small" label={meta.label} color={meta.color} variant="outlined" />
      </TableCell>
    </TableRow>
  );
}

export function TimingPermissionPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { canWrite } = useInternshipModuleAccess();
  const canEditPermits = canWrite('timing_permission');
  const { data, isLoading, error } = useQuery({
    queryKey: ['internship', 'my-cases'],
    queryFn: async () => enrichRowsWithSchoolLocalId(await listMyCases()),
  });
  const [busyId, setBusyId] = useState<string | null>(null);

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelCase(id),
    onSettled: () => {
      setBusyId(null);
      void qc.invalidateQueries({ queryKey: ['internship', 'my-cases'] });
    },
  });

  const cases = (data ?? []) as (TimingPermissionCase & { schoolLocalId?: string })[];

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>
            مجوز زمان‌بندی کارورزی و کارآموزی
          </Typography>
          <Typography variant="body2" color="text.secondary">
            پرونده‌های مجوز ثبت‌شده توسط شما
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/timing-permission/create')}
          disabled={!canEditPermits}
        >
          ایجاد پرونده
        </Button>
      </Stack>

      {!canEditPermits ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {MODULE_ACCESS_READ_ONLY_MESSAGE_FA}
        </Alert>
      ) : null}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Typography color="error">{(error as Error).message}</Typography>
      ) : cases.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
          <Typography sx={{ mb: 2 }}>هنوز پرونده‌ای ثبت نشده است.</Typography>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => navigate('/timing-permission/create')}
            disabled={!canEditPermits}
          >
            ایجاد اولین پرونده
          </Button>
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {cases.map((c: TimingPermissionCase) => {
            const isDraft = c.status === 'draft';
            return (
              <Accordion key={c.id} disableGutters>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1.5}
                    sx={{ flex: 1, flexWrap: 'wrap' }}
                  >
                    <Typography fontWeight={700}>{c.case_title || '—'}</Typography>
                    <Chip
                      size="small"
                      label={CASE_STATUS_LABELS[c.status] || c.status}
                      color={CASE_STATUS_COLOR[c.status] || 'default'}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {formatSchoolNameWithLocalId(c.school, c.schoolLocalId) || '—'} • {Array.isArray(c.items) ? c.items.length : 0} مجوز •
                      {' '}
                      {new Date(c.updated_at).toLocaleDateString('fa-IR')}
                    </Typography>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  {c.case_description && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                      {c.case_description}
                    </Typography>
                  )}
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>عنوان</TableCell>
                        <TableCell>شیوه اجرای دوره</TableCell>
                        <TableCell>محل اجرا</TableCell>
                        <TableCell>شاخه / رشته / پایه</TableCell>
                        <TableCell>زمان‌بندی</TableCell>
                        <TableCell>وضعیت</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(c.items || []).map((it) => (
                        <ItemRow key={it.id} it={it} />
                      ))}
                    </TableBody>
                  </Table>

                  <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                    {isDraft && canEditPermits && (
                      <Button
                        size="small"
                        startIcon={<EditOutlinedIcon />}
                        onClick={() => navigate(`/timing-permission/create?caseId=${c.id}`)}
                      >
                        ادامهٔ ویرایش
                      </Button>
                    )}
                    {canEditPermits && (c.status === 'in_progress' || c.status === 'submitted') && (
                      <Tooltip title="لغو پرونده">
                        <span>
                          <Button
                            size="small"
                            color="error"
                            startIcon={<CancelOutlinedIcon />}
                            disabled={busyId === c.id}
                            onClick={() => {
                              setBusyId(c.id);
                              cancelMutation.mutate(c.id);
                            }}
                          >
                            لغو پرونده
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                  </Stack>
                </AccordionDetails>
              </Accordion>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}
