import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import LoginOutlinedIcon from '@mui/icons-material/LoginOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import {
  closeImpersonationLog,
  getImpersonationConfig,
  getImpersonationLog,
  getSsoAppRoles,
  ImpersonationApiError,
  impersonationEndReasonLabelFa,
  resolveOrganByLocalId,
  resolveImpersonationTarget,
  startImpersonation,
  type ImpersonationConfigDto,
  type ImpersonationLogRow,
  type ImpersonationResolveResult,
} from '../../api/impersonation';
import { APP_NAME } from '../../api/config';
import { useAuth } from '../../context/AuthContext';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../../utils/internshipModuleAccess';
import { syncInternshipAfterImpersonationChange } from '../../legacy/internshipRoleSwitchSync';
import { defaultHashAfterImpersonation, navigateLegacyHash } from '../../utils/legacyHashRoute';
import { HQ_EMBEDDED_HERO_SX, HQ_EMBEDDED_PAGE_SX, HQ_EMBEDDED_STACK_SX } from './hqEmbeddedLayout';
import { hqWorkflowSectionHeaderRowSx, hqWorkflowRtlDataTableSx } from './hqWorkflowUiStyles';

const AUTO_ROLE_PICK = '__auto__';

import { formatPersianDateTimeFromValue } from '../../utils/persianDigits';

function asciiDigitsToFa(s: string): string {
  return s.replace(/[0-9]/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)] ?? ch);
}

function normalizeNationalId(s: string): string {
  return s
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\D/g, '')
    .slice(0, 10);
}

function describeRole(role: string): { branch: string; orgPath: string } {
  const idx = role.indexOf('@');
  if (idx < 0) return { branch: role, orgPath: '' };
  return { branch: role.slice(0, idx), orgPath: role.slice(idx + 1) };
}

function roleBranch(role: string): string {
  return String(role || '').split('@')[0]?.trim() ?? '';
}

function normalizeOrganCode(s: string): string {
  return s
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\s+/g, '')
    .trim();
}

function organPathFromValue(path: string[] | string | null | undefined): string {
  if (Array.isArray(path)) return String(path[0] || '').trim();
  return String(path || '').trim();
}

function formatRelativeFa(iso: string | null | undefined): string {
  return formatPersianDateTimeFromValue(iso);
}

export function HqImpersonationPage() {
  const theme = useTheme();
  const { impersonation, refreshSession, getRoleDisplayLabel } = useAuth();
  const { canWrite } = useInternshipModuleAccess();
  const canEditImpersonate = canWrite('hq_impersonate');

  const [config, setConfig] = useState<ImpersonationConfigDto | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  const [nidInput, setNidInput] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [resolveResult, setResolveResult] = useState<ImpersonationResolveResult | null>(null);
  const [pickedRole, setPickedRole] = useState<string>(AUTO_ROLE_PICK);
  const [pickedOrganCode, setPickedOrganCode] = useState<string>('');
  const [resolvedOrganLabel, setResolvedOrganLabel] = useState<string>('');
  const [ttlOverride, setTtlOverride] = useState<string>('');
  const [startBusy, setStartBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [iamRoleBranches, setIamRoleBranches] = useState<string[]>([]);

  const [logRows, setLogRows] = useState<ImpersonationLogRow[]>([]);
  const [logBusy, setLogBusy] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [closingLogId, setClosingLogId] = useState<number | null>(null);
  const [closeLogError, setCloseLogError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    setConfigError(null);
    try {
      const c = await getImpersonationConfig();
      setConfig(c);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'خطا در خواندن تنظیمات';
      setConfigError(msg);
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  const loadLog = useCallback(async () => {
    setLogBusy(true);
    setLogError(null);
    try {
      const rows = await getImpersonationLog({ limit: 50 });
      const seen = new Set<number>();
      setLogRows(
        rows.filter((row) => {
          if (seen.has(row.id)) return false;
          seen.add(row.id);
          return true;
        }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'خطا در خواندن تاریخچهٔ ممیزی';
      setLogError(msg);
    } finally {
      setLogBusy(false);
    }
  }, []);

  const loadIamRoles = useCallback(async () => {
    try {
      const rows = await getSsoAppRoles(APP_NAME);
      const fromIam = rows.map((r) => roleBranch(r.name)).filter((r): r is string => Boolean(r));
      setIamRoleBranches(Array.from(new Set(fromIam)).sort());
    } catch {
      setIamRoleBranches([]);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
    void loadLog();
    void loadIamRoles();
  }, [loadConfig, loadLog, loadIamRoles]);

  const handleResolve = useCallback(async () => {
    if (!canEditImpersonate) {
      setResolveError(MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
      return;
    }
    const nid = normalizeNationalId(nidInput);
    if (nid.length !== 10) {
      setResolveError('کد ملی باید ۱۰ رقم باشد.');
      return;
    }
    setResolveBusy(true);
    setResolveError(null);
    setResolveResult(null);
    setPickedRole(AUTO_ROLE_PICK);
    setPickedOrganCode('');
    setResolvedOrganLabel('');
    setStartError(null);
    try {
      const r = await resolveImpersonationTarget(nid);
      setResolveResult(r);
    } catch (e) {
      const msg = e instanceof ImpersonationApiError ? e.message : e instanceof Error ? e.message : 'خطا در استعلام';
      setResolveError(msg);
    } finally {
      setResolveBusy(false);
    }
  }, [nidInput, canEditImpersonate]);

  const handleStart = useCallback(async () => {
    if (!canEditImpersonate) {
      setStartError(MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
      return;
    }
    const nid = normalizeNationalId(nidInput);
    if (nid.length !== 10) {
      setStartError('کد ملی باید ۱۰ رقم باشد.');
      return;
    }
    setStartBusy(true);
    setStartError(null);
    try {
      const ttl = Number(ttlOverride);
      let roleForStart: string | null = pickedRole === AUTO_ROLE_PICK ? null : pickedRole;
      if (roleForStart && !roleForStart.includes('@') && roleForStart !== 'roles.student') {
        const organCode = normalizeOrganCode(pickedOrganCode);
        let orgPath = 'IR2O2';
        if (organCode) {
          const organ = await resolveOrganByLocalId(organCode);
          orgPath = organPathFromValue(organ?.path);
          if (!organ || !orgPath) {
            setStartError('کد مدرسه/واحد سازمانی پیدا نشد. کد را از IAM یا base-entity بررسی کنید.');
            return;
          }
          const label = [organ.name, organ.localId ? `کد ${organ.localId}` : null, orgPath].filter(Boolean).join(' — ');
          setResolvedOrganLabel(label);
        } else {
          setResolvedOrganLabel('ستاد — IR2O2');
        }
        roleForStart = `${pickedRole}@${orgPath}`;
      }
      const result = await startImpersonation({
        nationalId: nid,
        activeRole: roleForStart,
        ttlMinutes: Number.isFinite(ttl) && ttl > 0 ? Math.floor(ttl) : undefined,
      });
      await syncInternshipAfterImpersonationChange(refreshSession);
      await loadLog();
      const target = defaultHashAfterImpersonation(result.activeRole);
      navigateLegacyHash(target);
    } catch (e) {
      const msg = e instanceof ImpersonationApiError ? e.message : e instanceof Error ? e.message : 'خطا در شروع تست';
      setStartError(msg);
    } finally {
      setStartBusy(false);
    }
  }, [nidInput, pickedRole, pickedOrganCode, ttlOverride, refreshSession, loadLog, canEditImpersonate]);

  const featureDisabled = !config?.enabled;

  const resolvedRoleOptions = useMemo(() => {
    const actualRoles = Array.isArray(resolveResult?.roles) ? resolveResult!.roles : [];
    const domainBranches = new Set(iamRoleBranches);
    const actualDomainRoles = actualRoles.filter((r) => {
      const branch = roleBranch(r);
      return branch && domainBranches.has(branch);
    });
    const actualBranches = new Set(actualDomainRoles.map(roleBranch).filter(Boolean));
    const iamOnly = iamRoleBranches.filter((r) => !actualBranches.has(r));
    return [...actualDomainRoles, ...iamOnly];
  }, [resolveResult, iamRoleBranches]);

  const handleCloseLogRow = useCallback(
    async (row: ImpersonationLogRow) => {
      if (row.endedAt) return;
      if (!canEditImpersonate) {
        setCloseLogError(MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
        return;
      }
      const label = row.target.displayName || row.target.natcode || String(row.id);
      const ok = window.confirm(
        `آیا ورود نمایشی «${label}» (کد ملی ${asciiDigitsToFa(row.target.natcode)}) بسته شود؟\nدلیل پایان: بستن ادمین`,
      );
      if (!ok) return;
      setClosingLogId(row.id);
      setCloseLogError(null);
      try {
        const result = await closeImpersonationLog(row.id);
        if (result.sessionStopped) {
          await syncInternshipAfterImpersonationChange(refreshSession);
        }
        await loadLog();
      } catch (e) {
        const msg =
          e instanceof ImpersonationApiError ? e.message : e instanceof Error ? e.message : 'خطا در بستن رکورد';
        setCloseLogError(msg);
      } finally {
        setClosingLogId(null);
      }
    },
    [refreshSession, loadLog, canEditImpersonate],
  );

  return (
    <Box dir="rtl" sx={HQ_EMBEDDED_PAGE_SX}>
      <Stack sx={{ ...HQ_EMBEDDED_STACK_SX, gap: 2.25 }}>
        <Paper
          elevation={0}
          sx={{
            ...HQ_EMBEDDED_HERO_SX,
            borderColor: alpha(theme.palette.warning.main, 0.35),
            bgcolor: alpha(theme.palette.warning.main, 0.04),
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems={{ md: 'center' }} justifyContent="space-between">
            <Stack gap={0.75} sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                <VisibilityOutlinedIcon color="warning" fontSize="small" />
                <Typography variant="subtitle1" fontWeight={800}>
                  ورود نمایشی (پایلوت ستاد)
                </Typography>
                <Chip size="small" label="فقط مدیر اپ" color="warning" variant="outlined" />
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                با کد ملی کاربر هدف، سشن شما به‌جای ایشان فعال می‌شود تا فلو مجوز و سایر بخش‌های فعال را با دسترسی
                واقعی همان کاربر بررسی کنید. همهٔ اقدامات در لاگ ممیزی ثبت می‌شوند.
              </Typography>
            </Stack>
            <Button
              size="small"
              variant="text"
              startIcon={<TuneOutlinedIcon />}
              onClick={() => navigateLegacyHash('workflows/hq-runtime')}
              sx={{ flexShrink: 0 }}
            >
              تنظیمات زمان اجرا
            </Button>
          </Stack>
        </Paper>

        {impersonation ? (
          <Alert severity="warning" variant="outlined">
            هم‌اکنون شما در حالت تست به‌جای «{impersonation.target.displayName}» هستید. برای شروع یک تست جدید، ابتدا از
            نوار قرمز بالای صفحه خارج شوید.
          </Alert>
        ) : null}

        {loadingConfig ? <LinearProgress sx={{ borderRadius: 1 }} /> : null}
        {configError ? (
          <Alert
            severity="warning"
            variant="outlined"
            action={
              <Button color="inherit" size="small" onClick={() => void loadConfig()}>
                تلاش مجدد
              </Button>
            }
          >
            خواندن تنظیمات ورود نمایشی ناموفق بود: {configError}
          </Alert>
        ) : null}
        {featureDisabled ? (
          <Alert
            severity="info"
            variant="outlined"
            action={
              <Button color="inherit" size="small" onClick={() => navigateLegacyHash('workflows/hq-runtime')}>
                تنظیمات
              </Button>
            }
          >
            قابلیت ورود نمایشی در SSO غیرفعال است. از صفحهٔ «تنظیمات زمان اجرا» آن را فعال کنید، یا برای
            bootstrap اولیه اسکریپت <code>databases/sso-enable-impersonation-internship.sql</code> را اجرا کنید.
          </Alert>
        ) : null}

        {!canEditImpersonate ? (
          <Alert severity="info" variant="outlined">
            {MODULE_ACCESS_READ_ONLY_MESSAGE_FA} تاریخچهٔ ممیزی فقط برای مشاهده است.
          </Alert>
        ) : null}

        <Box sx={{ pointerEvents: canEditImpersonate ? undefined : 'none', opacity: canEditImpersonate ? 1 : 0.85 }}>
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={hqWorkflowSectionHeaderRowSx(theme, { roundTop: true })}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'inherit' }}>
              جستجوی کاربر هدف
            </Typography>
          </Box>
          <Box sx={{ p: 2 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'flex-end' }}>
              <TextField
                label="کد ملی"
                size="small"
                value={nidInput}
                onChange={(e) => setNidInput(normalizeNationalId(e.target.value))}
                inputProps={{
                  dir: 'ltr',
                  style: { textAlign: 'left', fontFamily: 'monospace', letterSpacing: '0.05em' },
                  inputMode: 'numeric',
                  maxLength: 10,
                }}
                placeholder="مثلاً ۰۰۱۲۳۴۵۶۷۸"
                sx={{ minWidth: 240 }}
                disabled={featureDisabled || resolveBusy || !canEditImpersonate}
                helperText={featureDisabled ? 'برای استفاده ابتدا قابلیت را فعال کنید.' : 'فقط ارقام انگلیسی یا فارسی.'}
              />
              <Button
                variant="contained"
                color="primary"
                disableElevation
                startIcon={<SearchOutlinedIcon />}
                disabled={featureDisabled || resolveBusy || !canEditImpersonate || nidInput.length !== 10}
                onClick={() => void handleResolve()}
              >
                بررسی کاربر
              </Button>
              <Tooltip title="پاک‌سازی نتیجه">
                <span>
                  <Button
                    variant="outlined"
                    color="inherit"
                    startIcon={<RestartAltOutlinedIcon />}
                    onClick={() => {
                      setNidInput('');
                      setResolveResult(null);
                      setResolveError(null);
                      setPickedRole(AUTO_ROLE_PICK);
                      setStartError(null);
                    }}
                  >
                    پاک‌سازی
                  </Button>
                </span>
              </Tooltip>
            </Stack>

            {resolveBusy ? <LinearProgress sx={{ mt: 2 }} /> : null}
            {resolveError ? (
              <Alert severity="error" variant="outlined" sx={{ mt: 2 }}>
                {resolveError}
              </Alert>
            ) : null}

            {resolveResult ? (
              <Box sx={{ mt: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', p: 2 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} gap={3}>
                  <Stack gap={0.5} sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary">
                      مشخصات شخص (از پایگاه اشخاص)
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={700}>
                      {resolveResult.person.displayName}
                    </Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                      <Chip size="small" label={`کد ملی: ${asciiDigitsToFa(resolveResult.person.natcode)}`} />
                      {resolveResult.ssoUser ? (
                        <Chip size="small" color="success" label={`کاربر SSO: ${resolveResult.ssoUser.username}`} />
                      ) : (
                        <Chip size="small" color="warning" label="بدون کاربر SSO (نیاز به لاگین قبلی از مای‌مدیو)" />
                      )}
                    </Stack>
                  </Stack>

                  <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' } }} />

                  <Stack gap={1} sx={{ flex: 1.2, minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary">
                      نقش ورود نمایشی
                    </Typography>
                    <FormControl size="small" fullWidth>
                      <InputLabel id="impersonate-role-label">نقش ورود نمایشی</InputLabel>
                      <Select
                        labelId="impersonate-role-label"
                        label="نقش ورود نمایشی"
                        value={pickedRole}
                        onChange={(e) => setPickedRole(String(e.target.value || AUTO_ROLE_PICK))}
                      >
                        <MenuItem value={AUTO_ROLE_PICK}>
                          <Box sx={{ width: '100%' }}>
                            <Box sx={{ fontWeight: 700, fontSize: 13 }}>نقش پیش‌فرض کاربر (پیشنهادی)</Box>
                            <Box sx={{ fontSize: 11, color: 'text.secondary', lineHeight: 1.4 }}>
                              اولین نقش internship تخصیص‌یافته به این شخص
                            </Box>
                          </Box>
                        </MenuItem>
                        {resolvedRoleOptions.map((r, index) => {
                          const desc = describeRole(r);
                          const isActualTargetRole = Boolean(resolveResult?.roles?.some((actualRole) => actualRole === r));
                          return (
                            <MenuItem key={`${r}-${index}`} value={r} dir="ltr">
                              <Box sx={{ width: '100%' }}>
                                <Box sx={{ fontWeight: 700, fontSize: 13 }}>
                                  {getRoleDisplayLabel(r)}
                                  {!isActualTargetRole ? ' (IAM test)' : ''}
                                </Box>
                                <Box sx={{ fontFamily: 'monospace', fontSize: 11, color: 'text.secondary' }}>
                                  {desc.branch}
                                  {desc.orgPath ? `@${desc.orgPath}` : ''}
                                </Box>
                              </Box>
                            </MenuItem>
                          );
                        })}
                      </Select>
                    </FormControl>
                    {pickedRole &&
                    pickedRole !== AUTO_ROLE_PICK &&
                    !pickedRole.includes('@') &&
                    pickedRole !== 'roles.student' ? (
                      <TextField
                        label="کد مدرسه/واحد سازمانی نقش تستی"
                        size="small"
                        value={pickedOrganCode}
                        onChange={(e) => {
                          setPickedOrganCode(normalizeOrganCode(String(e.target.value || '')));
                          setResolvedOrganLabel('');
                        }}
                        helperText={
                          resolvedOrganLabel ||
                          'برای مدرسه/منطقه کد واحد را وارد کنید. برای نقش ستادی خالی بگذارید تا IR2O2 استفاده شود.'
                        }
                        inputProps={{ dir: 'ltr', style: { textAlign: 'left', fontFamily: 'monospace' } }}
                        sx={{ maxWidth: 520 }}
                      />
                    ) : null}
                    <TextField
                      label={`TTL برای این تست (دقیقه، اختیاری — پیش‌فرض ${asciiDigitsToFa(String(config?.ttlMinutes ?? 30))})`}
                      size="small"
                      type="number"
                      value={ttlOverride}
                      onChange={(e) => setTtlOverride(e.target.value)}
                      inputProps={{ min: 1, max: 240 }}
                      sx={{ maxWidth: 320 }}
                    />
                    <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                      <Button
                        variant="contained"
                        color="error"
                        disableElevation
                        startIcon={<LoginOutlinedIcon />}
                        disabled={startBusy || !resolveResult.canImpersonate || !!impersonation || !canEditImpersonate}
                        onClick={() => void handleStart()}
                      >
                        شروع ورود نمایشی
                      </Button>
                      {!resolveResult.canImpersonate ? (
                        <Typography variant="caption" color="warning.dark">
                          امکان شروع وجود ندارد — کاربر SSO پیدا نشد.
                        </Typography>
                      ) : null}
                    </Stack>
                    {startError ? (
                      <Alert severity="error" variant="outlined" sx={{ mt: 1 }}>
                        {startError}
                      </Alert>
                    ) : null}
                  </Stack>
                </Stack>
              </Box>
            ) : null}
          </Box>
        </Paper>
        </Box>

        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={hqWorkflowSectionHeaderRowSx(theme, { roundTop: true })}>
            <Stack direction="row" alignItems="center" gap={1}>
              <HistoryOutlinedIcon sx={{ fontSize: 18, color: 'inherit', opacity: 0.95 }} />
              <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'inherit', flex: 1 }}>
                تاریخچهٔ ممیزی (۵۰ مورد اخیر)
              </Typography>
              <Button
                size="small"
                variant="text"
                startIcon={<RefreshOutlinedIcon />}
                disabled={logBusy}
                onClick={() => void loadLog()}
                sx={{ color: 'inherit' }}
              >
                به‌روزرسانی
              </Button>
            </Stack>
          </Box>
          <Box sx={{ p: 0 }}>
            {logBusy ? <LinearProgress /> : null}
            {logError ? (
              <Alert severity="error" variant="outlined" sx={{ m: 2 }}>
                {logError}
              </Alert>
            ) : null}
            {closeLogError ? (
              <Alert severity="error" variant="outlined" sx={{ m: 2 }} onClose={() => setCloseLogError(null)}>
                {closeLogError}
              </Alert>
            ) : null}
            <TableContainer sx={{ maxHeight: 460, direction: 'rtl' }}>
              <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
                <TableHead>
                  <TableRow>
                    <TableCell>اکتور (ستاد)</TableCell>
                    <TableCell>هدف</TableCell>
                    <TableCell>کد ملی</TableCell>
                    <TableCell>نقش فعال</TableCell>
                    <TableCell>شروع</TableCell>
                    <TableCell>انقضا</TableCell>
                    <TableCell>پایان</TableCell>
                    <TableCell>دلیل پایان</TableCell>
                    <TableCell align="center">عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {logRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9}>
                        <Typography color="text.secondary" sx={{ py: 2 }} align="center">
                          هیچ ممیزی برای نمایش نیست.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    logRows.map((row) => (
                      <TableRow
                        key={`${row.id}-${row.startedAt}-${row.target.personsUcid}-${row.actor.personsUcid}`}
                        hover
                      >
                        <TableCell>
                          <Box sx={{ fontWeight: 700 }}>{row.actor.displayName || row.actor.username || '—'}</Box>
                          <Box sx={{ fontFamily: 'monospace', fontSize: 11, color: 'text.secondary' }} dir="ltr">
                            {row.actor.personsUcid}
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ fontWeight: 700 }}>{row.target.displayName || row.target.username || '—'}</Box>
                          <Box sx={{ fontFamily: 'monospace', fontSize: 11, color: 'text.secondary' }} dir="ltr">
                            {row.target.personsUcid}
                          </Box>
                        </TableCell>
                        <TableCell sx={{ direction: 'ltr', textAlign: 'right', fontFamily: 'monospace', fontSize: 13 }}>
                          {asciiDigitsToFa(row.target.natcode)}
                        </TableCell>
                        <TableCell sx={{ fontSize: 12 }}>{row.activeRole || '—'}</TableCell>
                        <TableCell sx={{ fontSize: 12, fontFamily: 'monospace' }} dir="ltr">
                          {formatRelativeFa(row.startedAt)}
                        </TableCell>
                        <TableCell sx={{ fontSize: 12, fontFamily: 'monospace' }} dir="ltr">
                          {formatRelativeFa(row.expiresAt)}
                        </TableCell>
                        <TableCell sx={{ fontSize: 12, fontFamily: 'monospace' }} dir="ltr">
                          {formatRelativeFa(row.endedAt)}
                        </TableCell>
                        <TableCell sx={{ fontSize: 12 }}>
                          {impersonationEndReasonLabelFa(row.endReason, row.endedAt)}
                        </TableCell>
                        <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                          {!row.endedAt ? (
                            <Button
                              size="small"
                              variant="outlined"
                              color="warning"
                              startIcon={<CloseOutlinedIcon />}
                              disabled={closingLogId != null || !canEditImpersonate}
                              onClick={() => void handleCloseLogRow(row)}
                            >
                              {closingLogId === row.id ? 'در حال بستن…' : 'بستن'}
                            </Button>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Paper>
      </Stack>
    </Box>
  );
}
