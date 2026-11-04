import { useCallback, useMemo, useState, type MouseEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import DoneAllOutlinedIcon from '@mui/icons-material/DoneAllOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import {
  fetchCertificateClassStudents,
  issueAllClassCertificates,
  issueStudentCertificate,
  openInternshipCertificatePrint,
  type CertificateStudentRow,
} from '../api/studentCertificates';
import {
  GroupCertificateDownloadHost,
  type GroupCertificateDownloadJob,
} from '../components/GroupCertificateDownloadHost';
import { useInternshipModuleAccess } from '../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../utils/internshipModuleAccess';
import { toPersianDigits } from '../utils/persianDigits';
import {
  fetchIssuedCertificatePrintData,
  type GroupCertificateDownloadKind,
  sanitizeCertificateFilePart,
} from '../utils/groupCertificateDownload';

function passStatusFa(status: string | null | undefined): string {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'pass') return 'قبول';
  if (s === 'fail') return 'رد';
  return '—';
}

function passChipColor(status: string | null | undefined): 'success' | 'error' | 'default' {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'pass') return 'success';
  if (s === 'fail') return 'error';
  return 'default';
}

const GROUP_DOWNLOAD_OPTIONS: Array<{ id: GroupCertificateDownloadKind; label: string }> = [
  { id: 'single-pdf', label: 'دریافت در یک فایل PDF' },
  { id: 'individual-files', label: 'دریافت به صورت فایل‌های تکی' },
];

export type ManagerGradeCertificateInlinePanelProps = {
  operationalClassId: string;
  classTitle?: string;
  classSubtitle?: string;
  embedded?: boolean;
};

export function ManagerGradeCertificateInlinePanel({
  operationalClassId,
  classTitle,
  classSubtitle,
  embedded = true,
}: ManagerGradeCertificateInlinePanelProps) {
  const qc = useQueryClient();
  const { canWrite } = useInternshipModuleAccess();
  const canIssue = canWrite('certificate_issue');

  const classId = String(operationalClassId || '').trim();
  const [actionErr, setActionErr] = useState('');
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [groupDownloadAnchorEl, setGroupDownloadAnchorEl] = useState<HTMLElement | null>(null);
  const [groupProgress, setGroupProgress] = useState('');
  const [groupJob, setGroupJob] = useState<GroupCertificateDownloadJob | null>(null);
  const groupBusy = Boolean(groupProgress || groupJob);

  const studentsQuery = useQuery({
    queryKey: ['internship', 'certificateClassStudents', classId],
    queryFn: () => fetchCertificateClassStudents(classId),
    enabled: Boolean(classId),
    staleTime: 10_000,
  });

  const students = studentsQuery.data?.students ?? [];

  const issueableCount = useMemo(
    () =>
      students.filter(
        (s) => String(s.passStatus || '').toLowerCase() === 'pass' && !s.certificate,
      ).length,
    [students],
  );

  const issuedRows = useMemo(
    () => students.filter((s) => Boolean(s.certificate?.id)),
    [students],
  );
  const issuedCount = issuedRows.length;

  const issueOneMutation = useMutation({
    mutationFn: ({ studentUserId }: { studentUserId: string }) =>
      issueStudentCertificate(classId, studentUserId),
    onSettled: () => {
      setBusyStudentId(null);
      void qc.invalidateQueries({ queryKey: ['internship', 'certificateClassStudents', classId] });
      void qc.invalidateQueries({ queryKey: ['internship', 'certificateClasses'] });
    },
  });

  const issueAllMutation = useMutation({
    mutationFn: () => issueAllClassCertificates(classId),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['internship', 'certificateClassStudents', classId] });
      void qc.invalidateQueries({ queryKey: ['internship', 'certificateClasses'] });
    },
  });

  const handleIssueOne = async (row: CertificateStudentRow) => {
    if (!canIssue || !classId) return;
    setActionErr('');
    setBusyStudentId(row.studentUserId);
    try {
      await issueOneMutation.mutateAsync({ studentUserId: row.studentUserId });
    } catch (e) {
      setActionErr((e as Error)?.message || 'صدور گواهی ناموفق بود');
    }
  };

  const handleIssueAll = async () => {
    if (!canIssue || !classId || issueableCount === 0) return;
    setActionErr('');
    try {
      await issueAllMutation.mutateAsync();
    } catch (e) {
      setActionErr((e as Error)?.message || 'صدور گروهی گواهی ناموفق بود');
    }
  };

  const openGroupDownloadMenu = (event: MouseEvent<HTMLElement>) => {
    if (issuedCount === 0 || groupBusy) return;
    setGroupDownloadAnchorEl(event.currentTarget);
  };

  const closeGroupDownloadMenu = () => setGroupDownloadAnchorEl(null);

  const handleGroupDownloadSettled = useCallback((error?: string) => {
    setGroupJob(null);
    setGroupProgress('');
    if (error) setActionErr(error);
  }, []);

  const handleGroupProgress = useCallback((message: string) => {
    setGroupProgress(message);
  }, []);

  const handleGroupDownloadOption = async (kind: GroupCertificateDownloadKind) => {
    closeGroupDownloadMenu();
    setActionErr('');
    const ids = issuedRows
      .map((row) => String(row.certificate?.id || '').trim())
      .filter(Boolean);
    if (ids.length === 0) {
      setActionErr('گواهی صادرشده‌ای برای دریافت گروهی نیست.');
      return;
    }

    setGroupProgress('در حال بارگذاری دادهٔ چاپ…');
    try {
      const { ok, failed } = await fetchIssuedCertificatePrintData(ids, (done, total) => {
        setGroupProgress(`در حال بارگذاری دادهٔ چاپ ${toPersianDigits(done)} از ${toPersianDigits(total)}…`);
      });
      if (ok.length === 0) {
        throw new Error('هیچ گواهی برای دریافت گروهی بارگذاری نشد.');
      }
      if (failed > 0) {
        setActionErr(`${toPersianDigits(failed)} گواهی بارگذاری نشد؛ بقیه ادامه پیدا کرد.`);
      }
      const zipBaseName = `certificates-${sanitizeCertificateFilePart(classTitle || classId, 'class')}`;
      setGroupJob({
        nonce: Date.now(),
        kind,
        items: ok,
        zipBaseName,
      });
    } catch (e) {
      setGroupProgress('');
      setActionErr((e as Error)?.message || 'دریافت گروهی گواهی ناموفق بود.');
    }
  };

  if (!classId) return null;

  const cardSx = embedded
    ? { borderRadius: 0, border: 'none', boxShadow: 'none' }
    : { borderRadius: 3 };

  return (
    <Stack spacing={2}>
      {!canIssue ? (
        <Alert severity="info" sx={{ borderRadius: 2 }}>
          {MODULE_ACCESS_READ_ONLY_MESSAGE_FA}
        </Alert>
      ) : null}

      <Card variant="outlined" sx={cardSx}>
        <CardContent sx={embedded ? { px: 0, pt: 0, pb: 1 } : undefined}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1 }}>
            <WorkspacePremiumOutlinedIcon color="primary" />
            <Typography variant="h6" fontWeight={800}>
              صدور گواهی پایان دوره
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.8 }}>
            پس از تأیید نهایی نمرات، برای هنرجویان قبول‌شده می‌توانید گواهی صادر و چاپ کنید.
          </Typography>

          {(classTitle || classSubtitle) && (
            <Box sx={{ mb: 2 }}>
              {classTitle ? (
                <Typography fontWeight={800}>{classTitle}</Typography>
              ) : null}
              {classSubtitle ? (
                <Typography variant="body2" color="text.secondary">
                  {classSubtitle}
                </Typography>
              ) : null}
            </Box>
          )}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            gap={1.25}
            sx={{ mb: 2 }}
          >
            <Typography variant="body2" color="text.secondary">
              {toPersianDigits(issuedCount)} صادرشده
              {issueableCount > 0 ? ` · ${toPersianDigits(issueableCount)} آماده صدور` : ''}
            </Typography>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              gap={1}
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <Button
                variant="outlined"
                size="medium"
                endIcon={<KeyboardArrowDownIcon />}
                disabled={issuedCount === 0 || groupBusy}
                aria-haspopup="menu"
                aria-expanded={Boolean(groupDownloadAnchorEl)}
                aria-controls={groupDownloadAnchorEl ? 'group-certificate-download-menu' : undefined}
                onClick={openGroupDownloadMenu}
                sx={{
                  height: 36,
                  px: 1.5,
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  '& .MuiButton-endIcon': {
                    marginInlineStart: 1.25,
                    marginInlineEnd: 0,
                    '& > *:nth-of-type(1)': { fontSize: 18 },
                  },
                }}
              >
                دریافت گروهی گواهی
              </Button>

              <Menu
                id="group-certificate-download-menu"
                anchorEl={groupDownloadAnchorEl}
                open={Boolean(groupDownloadAnchorEl)}
                onClose={closeGroupDownloadMenu}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{
                  paper: {
                    sx: { minWidth: 260, mt: 0.5 },
                  },
                }}
              >
                {GROUP_DOWNLOAD_OPTIONS.map((option) => (
                  <MenuItem
                    key={option.id}
                    disabled={groupBusy}
                    onClick={() => void handleGroupDownloadOption(option.id)}
                  >
                    {option.label}
                  </MenuItem>
                ))}
              </Menu>

              <Button
                variant="contained"
                color="success"
                size="medium"
                startIcon={<DoneAllOutlinedIcon />}
                disabled={!canIssue || issueAllMutation.isPending || issueableCount === 0 || groupBusy}
                onClick={() => void handleIssueAll()}
                sx={{
                  height: 36,
                  px: 1.5,
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  '& .MuiButton-startIcon': {
                    marginInlineEnd: 1.25,
                    marginInlineStart: 0,
                    '& > *:nth-of-type(1)': { fontSize: 18 },
                  },
                }}
              >
                صدور همه قبول‌شده‌ها ({toPersianDigits(issueableCount)})
              </Button>
            </Stack>
          </Stack>

          {groupProgress ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              {groupProgress}
            </Alert>
          ) : null}

          {actionErr ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {actionErr}
            </Alert>
          ) : null}

          {studentsQuery.isLoading ? (
            <LinearProgress />
          ) : studentsQuery.error ? (
            <Alert severity="error">
              {(studentsQuery.error as Error)?.message || 'خطا در بارگذاری هنرجویان'}
            </Alert>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>نام هنرجو</TableCell>
                    <TableCell align="center">نمره نهایی</TableCell>
                    <TableCell align="center">قبولی</TableCell>
                    <TableCell align="center">وضعیت گواهی</TableCell>
                    <TableCell align="center">عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {students.map((row) => {
                    const issued = Boolean(row.certificate);
                    const isPass = String(row.passStatus || '').toLowerCase() === 'pass';
                    return (
                      <TableRow key={row.studentUserId} hover>
                        <TableCell>{row.studentName}</TableCell>
                        <TableCell align="center">
                          {row.finalScore != null
                            ? toPersianDigits(Number(row.finalScore).toFixed(1))
                            : '—'}
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            size="small"
                            label={passStatusFa(row.passStatus)}
                            color={passChipColor(row.passStatus)}
                          />
                        </TableCell>
                        <TableCell align="center">
                          {issued ? (
                            <Stack spacing={0.25} alignItems="center">
                              <Chip size="small" color="success" label="صادر شده" />
                              <Typography variant="caption" color="text.secondary">
                                {toPersianDigits(row.certificate?.certificateNumber || '')}
                              </Typography>
                            </Stack>
                          ) : (
                            <Chip size="small" variant="outlined" label="صادر نشده" />
                          )}
                        </TableCell>
                        <TableCell align="center">
                          <Stack
                            direction="row"
                            spacing={0.75}
                            justifyContent="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            {!issued && isPass ? (
                              <Button
                                size="small"
                                variant="contained"
                                disabled={
                                  !canIssue ||
                                  busyStudentId === row.studentUserId ||
                                  issueOneMutation.isPending ||
                                  groupBusy
                                }
                                onClick={() => void handleIssueOne(row)}
                              >
                                صدور
                              </Button>
                            ) : null}
                            {issued && row.certificate ? (
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<PrintOutlinedIcon />}
                                disabled={groupBusy}
                                onClick={() => openInternshipCertificatePrint(row.certificate!.id)}
                              >
                                مشاهده و چاپ
                              </Button>
                            ) : null}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!students.length ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                          هنرجویی در این کلاس ثبت نشده است.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <GroupCertificateDownloadHost
        job={groupJob}
        onProgress={handleGroupProgress}
        onSettled={handleGroupDownloadSettled}
      />
    </Stack>
  );
}
