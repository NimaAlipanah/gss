import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { APP_API_BASE, APP_NAME, SSO_API_BASE } from '../../api/config';
import { useAuth } from '../../context/AuthContext';
import { useInternshipPermissions } from '../../hooks/useInternshipPermissions';
import {
  INTERNSHIP_ROLE_SCOPE_LABELS,
  modulesForRoleAccessMatrix,
  type InternshipModuleAccessLevel,
  type InternshipRoleScope,
} from '../../config/internshipAccessCatalog';
import {
  buildDefaultAppManagerAccess,
  canManageHqRoleAccess,
  inferRoleScopeFromIamNotation,
  isProtectedModuleAccessRoleSpec,
  isRoleAccessCatalogNotation,
  normalizeModuleAccessConfig,
  resolveRoleMatrixCellLevel,
  roleSpecFromNotation,
  sanitizeModuleAccessDraftForSave,
  type InternshipModuleAccessConfig,
} from '../../utils/internshipModuleAccess';
import { roleLabelFromNotation } from '../../roles';
import {
  dedupeInternshipAccessCatalogRoles,
  roleDisplayLabel,
  type AssignableRoleRow,
} from '../../utils/internshipAssignableRoles';
import { HQ_EMBEDDED_PAGE_SX } from './hqEmbeddedLayout';
import { hqWorkflowCardTopInsetBarSx, hqWorkflowRtlDataTableSx } from './hqWorkflowUiStyles';
import { navigateLegacyHash } from '../../utils/legacyHashRoute';

type IamRoleRow = {
  id: number;
  name: string;
  title: string | null;
  description?: string | null;
};

const ACCESS_OPTIONS: Array<{
  value: InternshipModuleAccessLevel;
  label: string;
  hint: string;
  Icon: typeof BlockOutlinedIcon;
}> = [
  {
    value: 'none',
    label: 'ندارد',
    hint: 'بدون دسترسی — منو و مسیر این ماژول نمایش داده نمی‌شود',
    Icon: BlockOutlinedIcon,
  },
  {
    value: 'read',
    label: 'مشاهده',
    hint: 'فقط مشاهده — بدون امکان تأیید، رد یا ذخیره',
    Icon: VisibilityOutlinedIcon,
  },
  {
    value: 'write',
    label: 'ویرایش',
    hint: 'دسترسی کامل — مشاهده و انجام عملیات',
    Icon: EditOutlinedIcon,
  },
];

function AccessLevelPicker({
  value,
  disabled,
  onChange,
}: {
  value: InternshipModuleAccessLevel;
  disabled?: boolean;
  onChange: (level: InternshipModuleAccessLevel) => void;
}) {
  const theme = useTheme();

  const selectedSx = (level: InternshipModuleAccessLevel) => {
    if (level === 'write') {
      return {
        bgcolor: alpha(theme.palette.success.main, 0.14),
        color: theme.palette.success.dark,
        borderColor: alpha(theme.palette.success.main, 0.5),
        '&.Mui-selected': {
          bgcolor: alpha(theme.palette.success.main, 0.18),
          color: theme.palette.success.dark,
        },
      };
    }
    if (level === 'read') {
      return {
        bgcolor: alpha(theme.palette.info.main, 0.12),
        color: theme.palette.info.dark,
        borderColor: alpha(theme.palette.info.main, 0.45),
        '&.Mui-selected': {
          bgcolor: alpha(theme.palette.info.main, 0.16),
          color: theme.palette.info.dark,
        },
      };
    }
    return {
      bgcolor: alpha(theme.palette.action.hover, 0.45),
      color: theme.palette.text.secondary,
      borderColor: alpha(theme.palette.divider, 0.9),
      '&.Mui-selected': {
        bgcolor: alpha(theme.palette.action.hover, 0.55),
        color: theme.palette.text.secondary,
      },
    };
  };

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      disabled={disabled}
      onChange={(_, next: InternshipModuleAccessLevel | null) => {
        if (next) onChange(next);
      }}
      aria-label="سطح دسترسی ماژول"
      sx={{
        flexWrap: 'wrap',
        gap: 0.25,
        '& .MuiToggleButtonGroup-grouped': {
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: '8px !important',
          mx: 0.25,
          px: { xs: 0.75, sm: 1.25 },
          py: 0.5,
          textTransform: 'none',
          fontSize: '0.78rem',
          fontWeight: 600,
          lineHeight: 1.3,
          whiteSpace: 'nowrap',
        },
      }}
    >
      {ACCESS_OPTIONS.map((opt) => {
        const Icon = opt.Icon;
        const selected = value === opt.value;
        return (
          <ToggleButton
            key={opt.value}
            value={opt.value}
            aria-label={opt.hint}
            sx={selected ? selectedSx(opt.value) : undefined}
          >
            <Tooltip title={opt.hint} arrow placement="top">
              <Stack direction="row" spacing={0.5} alignItems="center" component="span">
                <Icon sx={{ fontSize: 16, opacity: selected ? 1 : 0.65 }} />
                <span>{opt.label}</span>
              </Stack>
            </Tooltip>
          </ToggleButton>
        );
      })}
    </ToggleButtonGroup>
  );
}

function scopeAccent(scope: InternshipRoleScope | 'unknown') {
  switch (scope) {
    case 'hq':
      return 'secondary';
    case 'province':
      return 'primary';
    case 'region':
      return 'info';
    case 'school':
      return 'success';
    case 'supervisor':
      return 'warning';
    default:
      return 'default';
  }
}

async function fetchInternshipIamRoles(): Promise<IamRoleRow[]> {
  const res = await fetch(`${SSO_API_BASE}/app-roles/${encodeURIComponent(APP_NAME)}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || json?.error || 'خطا در دریافت نقش‌ها از IAM');
  const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json?.roles) ? json.roles : [];
  const mapped = rows
    .map((r: Record<string, unknown>) => ({
      id: Number(r.id) || 0,
      name: String(r.name || '').trim(),
      title: r.title != null ? String(r.title) : null,
      description: r.description != null ? String(r.description) : null,
    }))
    .filter((r: IamRoleRow) => r.name && isRoleAccessCatalogNotation(r.name));
  return dedupeInternshipAccessCatalogRoles(mapped);
}

function roleDisplayLabelFromIamRow(role: IamRoleRow): string {
  return roleDisplayLabel(role as AssignableRoleRow) || roleLabelFromNotation(role.name);
}

async function savePermissions(moduleAccess: InternshipModuleAccessConfig): Promise<void> {
  const res = await fetch(`${APP_API_BASE}/config/permissions`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ moduleAccess }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message || json?.error || 'ذخیره دسترسی‌ها ناموفق بود');
  }
}

export function HqInternshipRoleAccessPage() {
  const theme = useTheme();
  const isMdUp = useMediaQuery(theme.breakpoints.up('md'));
  const { appRoles, activeRole } = useAuth();
  const canAccessPage = canManageHqRoleAccess(activeRole ? [activeRole] : appRoles);
  const { moduleAccess, refreshPermissions } = useInternshipPermissions();

  const [iamRoles, setIamRoles] = useState<IamRoleRow[]>([]);
  const [iamBusy, setIamBusy] = useState(false);
  const [iamError, setIamError] = useState('');
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<InternshipRoleScope | 'all'>('all');
  const [selectedRoleName, setSelectedRoleName] = useState<string | null>(null);
  const [draft, setDraft] = useState<InternshipModuleAccessConfig>({ byRoleSpec: {} });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reloadIamRoles = useCallback(async () => {
    setIamBusy(true);
    setIamError('');
    try {
      const rows = await fetchInternshipIamRoles();
      setIamRoles(rows);
      if (!selectedRoleName && rows.length) {
        setSelectedRoleName(rows[0].name);
      }
    } catch (e) {
      setIamError((e as Error).message);
      setIamRoles([]);
    } finally {
      setIamBusy(false);
    }
  }, [selectedRoleName]);

  useEffect(() => {
    void reloadIamRoles();
  }, [reloadIamRoles]);

  useEffect(() => {
    setDraft(
      normalizeModuleAccessConfig({
        byRoleSpec: { ...(moduleAccess?.byRoleSpec ?? {}) },
      }),
    );
  }, [moduleAccess]);

  const configuredRoleCount = useMemo(
    () => Object.keys(draft.byRoleSpec).filter((k) => Object.keys(draft.byRoleSpec[k] ?? {}).length > 0).length,
    [draft],
  );

  const flatFilteredRoles = useMemo(() => {
    const term = search.trim().toLowerCase();
    return iamRoles.filter((r) => {
      const scope = inferRoleScopeFromIamNotation(r.name);
      if (scopeFilter !== 'all' && scope !== scopeFilter) return false;
      if (!term) return true;
      const label = roleDisplayLabelFromIamRow(r).toLowerCase();
      return (
        r.name.toLowerCase().includes(term) ||
        label.includes(term) ||
        String(r.title || '').toLowerCase().includes(term)
      );
    });
  }, [iamRoles, search, scopeFilter]);

  const selectedRole = useMemo(
    () => iamRoles.find((r) => r.name === selectedRoleName) ?? null,
    [iamRoles, selectedRoleName],
  );

  const selectedScope = useMemo(
    () => (selectedRole ? inferRoleScopeFromIamNotation(selectedRole.name) : 'unknown'),
    [selectedRole],
  );

  const selectedRoleSpec = useMemo(
    () => (selectedRole ? roleSpecFromNotation(selectedRole.name) : ''),
    [selectedRole],
  );

  const selectedRoleProtected = isProtectedModuleAccessRoleSpec(selectedRoleSpec);
  const canEditMatrix = canAccessPage && !selectedRoleProtected;

  const scopeModules = useMemo(() => {
    if (selectedScope === 'unknown') return [];
    return modulesForRoleAccessMatrix(selectedScope);
  }, [selectedScope]);

  const roleModuleMap = useMemo(() => {
    if (!selectedRoleSpec) return {};
    return draft.byRoleSpec[selectedRoleSpec] ?? {};
  }, [draft, selectedRoleSpec]);

  const moduleSummary = useMemo(() => {
    let read = 0;
    let write = 0;
    let none = 0;
    let inherited = 0;
    const sampleNotation = selectedRole?.name ?? '';
    for (const mod of scopeModules) {
      const saved = roleModuleMap[mod.id];
      const level = resolveRoleMatrixCellLevel(
        mod.id,
        roleModuleMap,
        draft,
        sampleNotation,
        selectedRoleSpec,
      );
      if (saved === undefined && !selectedRoleProtected) inherited += 1;
      if (level === 'write') write += 1;
      else if (level === 'read') read += 1;
      else none += 1;
    }
    return { read, write, none, inherited, total: scopeModules.length };
  }, [scopeModules, roleModuleMap, draft, selectedRole?.name, selectedRoleSpec, selectedRoleProtected]);

  const setModuleLevel = (moduleId: string, level: InternshipModuleAccessLevel) => {
    if (!selectedRoleSpec || !canEditMatrix) return;
    setDraft((prev) => {
      const next = { ...prev.byRoleSpec };
      const roleMap = { ...(next[selectedRoleSpec] ?? {}) };
      roleMap[moduleId] = level;
      next[selectedRoleSpec] = roleMap;
      return { byRoleSpec: next };
    });
  };

  const applyScopeDefaults = (level: InternshipModuleAccessLevel) => {
    if (!selectedRoleSpec || !canEditMatrix) return;
    setDraft((prev) => {
      const next = { ...prev.byRoleSpec };
      const roleMap: Record<string, InternshipModuleAccessLevel> = {};
      for (const mod of scopeModules) {
        roleMap[mod.id] = mod.defaultReadOnly && level === 'write' ? 'read' : level;
      }
      next[selectedRoleSpec] = roleMap;
      return { byRoleSpec: next };
    });
  };

  const onSave = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const sanitized = normalizeModuleAccessConfig(
        sanitizeModuleAccessDraftForSave(draft, moduleAccess),
      );
      await savePermissions(sanitized);
      await refreshPermissions();
      window.dispatchEvent(new CustomEvent('internship:permissions-updated'));
      setMessage('تغییرات ذخیره شد.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!canAccessPage) {
    return (
      <Box dir="rtl" sx={{ ...HQ_EMBEDDED_PAGE_SX, maxWidth: 560, mx: 'auto', py: 6, px: 2 }}>
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: 'divider',
            textAlign: 'center',
          }}
        >
          <LockOutlinedIcon sx={{ fontSize: 40, color: 'text.disabled', mb: 1.5 }} />
          <Typography fontWeight={700} gutterBottom>
            دسترسی محدود
          </Typography>
          <Typography variant="body2" color="text.secondary">
            این بخش فقط برای{' '}
            <Box component="span" dir="ltr" sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
              app-manager@IR2O2
            </Box>{' '}
            در دسترس است.
          </Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box dir="rtl" sx={{ ...HQ_EMBEDDED_PAGE_SX, maxWidth: 1180, mx: 'auto', pb: 3 }}>
      <Paper
        elevation={0}
        sx={{
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          bgcolor: 'background.paper',
        }}
      >
        <Box sx={hqWorkflowCardTopInsetBarSx(theme, 0)}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ sm: 'center' }}
            justifyContent="space-between"
            spacing={1.5}
            sx={{ px: { xs: 2, md: 2.5 }, py: 1.75 }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
              <ShieldOutlinedIcon sx={{ fontSize: 22, opacity: 0.85 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" fontWeight={800} lineHeight={1.3}>
                  مدیریت دسترسی نقش‌ها
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.78 }}>
                  {configuredRoleCount} نقش پیکربندی‌شده · {iamRoles.length} نقش IAM
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Button size="small" onClick={() => navigateLegacyHash('workflows/hq-runtime')}>
                تنظیمات اجرا
              </Button>
              <Tooltip title="بارگذاری مجدد نقش‌ها">
                <IconButton size="small" onClick={() => void reloadIamRoles()} disabled={iamBusy}>
                  <RefreshOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Button
                size="small"
                variant="contained"
                disableElevation
                disabled={saving || !canEditMatrix}
                startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SaveOutlinedIcon />}
                onClick={() => void onSave()}
                sx={{ px: 2, fontWeight: 700, borderRadius: 1.5 }}
              >
                ذخیره
              </Button>
            </Stack>
          </Stack>
        </Box>

        {(iamError || error) && (
          <Box sx={{ px: 2.5, pt: 2 }}>
            {iamError ? (
              <Alert severity="error" sx={{ borderRadius: 2 }}>
                {iamError}
              </Alert>
            ) : null}
            {error ? (
              <Alert severity="error" sx={{ borderRadius: 2, mt: iamError ? 1 : 0 }} onClose={() => setError(null)}>
                {error}
              </Alert>
            ) : null}
          </Box>
        )}

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          divider={<Divider flexItem orientation={isMdUp ? 'vertical' : 'horizontal'} />}
          sx={{ minHeight: { md: 480 } }}
        >
          <Box
            sx={{
              width: { md: 300 },
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.04 : 0.02),
            }}
          >
            <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
              <TextField
                size="small"
                fullWidth
                placeholder="جستجو…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlinedIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.75, bgcolor: 'background.paper' } }}
              />
              <FormControl size="small" fullWidth sx={{ mt: 1.25 }}>
                <Select
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value as InternshipRoleScope | 'all')}
                  displayEmpty
                  sx={{ borderRadius: 1.75, bgcolor: 'background.paper', fontSize: '0.85rem' }}
                >
                  <MenuItem value="all">همه سطوح</MenuItem>
                  {(Object.keys(INTERNSHIP_ROLE_SCOPE_LABELS) as InternshipRoleScope[]).map((scope) => (
                    <MenuItem key={scope} value={scope}>
                      {INTERNSHIP_ROLE_SCOPE_LABELS[scope]}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            <Box sx={{ flex: 1, overflow: 'auto', py: 0.5 }}>
              {iamBusy ? (
                <Stack alignItems="center" py={5}>
                  <CircularProgress size={24} />
                </Stack>
              ) : flatFilteredRoles.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 3, textAlign: 'center' }}>
                  نقشی یافت نشد
                </Typography>
              ) : (
                flatFilteredRoles.map((role) => {
                  const spec = roleSpecFromNotation(role.name);
                  const configured = Boolean(draft.byRoleSpec[spec]);
                  const selected = selectedRoleName === role.name;
                  const scope = inferRoleScopeFromIamNotation(role.name);
                  const displayLabel = roleDisplayLabelFromIamRow(role);
                  return (
                    <Box
                      key={role.name}
                      component="button"
                      type="button"
                      onClick={() => setSelectedRoleName(role.name)}
                      sx={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'right',
                        border: 'none',
                        cursor: 'pointer',
                        px: 2,
                        py: 1.25,
                        bgcolor: selected ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                        borderRight: selected ? `3px solid ${theme.palette.primary.main}` : '3px solid transparent',
                        '&:hover': {
                          bgcolor: selected
                            ? alpha(theme.palette.primary.main, 0.12)
                            : alpha(theme.palette.action.hover, 0.5),
                        },
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Box
                          sx={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            flexShrink: 0,
                            bgcolor: configured ? 'success.main' : 'action.disabled',
                          }}
                        />
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography variant="body2" fontWeight={selected ? 700 : 600} noWrap title={displayLabel}>
                            {displayLabel}
                          </Typography>
                          {scope !== 'unknown' ? (
                            <Typography variant="caption" color="text.secondary">
                              {INTERNSHIP_ROLE_SCOPE_LABELS[scope]}
                            </Typography>
                          ) : null}
                        </Box>
                      </Stack>
                    </Box>
                  );
                })
              )}
            </Box>
          </Box>

          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {!selectedRole ? (
              <Stack alignItems="center" justifyContent="center" sx={{ flex: 1, p: 4, color: 'text.secondary' }}>
                <Typography variant="body2">یک نقش از فهرست انتخاب کنید</Typography>
              </Stack>
            ) : (
              <>
                <Box sx={{ px: { xs: 2, md: 2.5 }, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    alignItems={{ sm: 'center' }}
                    justifyContent="space-between"
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="subtitle1" fontWeight={800}>
                          {roleDisplayLabelFromIamRow(selectedRole)}
                        </Typography>
                        {selectedScope !== 'unknown' ? (
                          <Chip
                            size="small"
                            label={INTERNSHIP_ROLE_SCOPE_LABELS[selectedScope]}
                            color={scopeAccent(selectedScope)}
                            variant="outlined"
                            sx={{ height: 22, fontSize: '0.7rem' }}
                          />
                        ) : null}
                        {selectedRoleProtected ? (
                          <Chip
                            size="small"
                            icon={<LockOutlinedIcon sx={{ fontSize: '14px !important' }} />}
                            label="غیرقابل ویرایش"
                            variant="outlined"
                            sx={{ height: 22, fontSize: '0.7rem' }}
                          />
                        ) : null}
                      </Stack>
                      <Typography
                        variant="caption"
                        color="text.disabled"
                        dir="ltr"
                        sx={{ display: 'block', mt: 0.5, fontFamily: 'monospace', fontSize: '0.68rem' }}
                      >
                        {selectedRoleSpec}
                      </Typography>
                    </Box>

                    {scopeModules.length > 0 ? (
                      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                        <Typography variant="caption" color="text.secondary">
                          <Box component="span" sx={{ color: 'success.main', fontWeight: 700 }}>
                            {moduleSummary.write}
                          </Box>{' '}
                          ویرایش
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          <Box component="span" sx={{ color: 'info.main', fontWeight: 700 }}>
                            {moduleSummary.read}
                          </Box>{' '}
                          مشاهده
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          <Box component="span" sx={{ fontWeight: 700 }}>
                            {moduleSummary.none}
                          </Box>{' '}
                          بدون دسترسی
                        </Typography>
                      </Stack>
                    ) : null}
                  </Stack>

                  {canEditMatrix && scopeModules.length > 0 ? (
                    <Stack direction="row" spacing={0.75} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                      {(
                        [
                          ['write', 'دسترسی کامل'],
                          ['read', 'فقط مشاهده'],
                          ['none', 'حذف همه'],
                        ] as const
                      ).map(([level, label]) => (
                        <Button
                          key={level}
                          size="small"
                          variant="text"
                          color="inherit"
                          onClick={() => applyScopeDefaults(level)}
                          sx={{
                            minWidth: 0,
                            px: 1,
                            py: 0.25,
                            fontSize: '0.75rem',
                            color: 'text.secondary',
                            '&:hover': { color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.06) },
                          }}
                        >
                          {label}
                        </Button>
                      ))}
                    </Stack>
                  ) : null}
                </Box>

                <Box sx={{ flex: 1, overflow: 'auto' }}>
                  {selectedScope === 'unknown' ? (
                    <Alert severity="info" sx={{ m: 2, borderRadius: 2 }}>
                      سطح سازمانی این نقش شناسایی نشد.
                    </Alert>
                  ) : (
                    <>
                      {selectedRoleProtected ? (
                        <Alert severity="info" sx={{ mx: 2, mt: 2, borderRadius: 2 }}>
                          دسترسی «مدیر اپ ستاد» به‌صورت خودکار و کامل است و از این صفحه قابل ویرایش نیست.
                        </Alert>
                      ) : null}
                      <TableContainer>
                        <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
                          <TableHead>
                            <TableRow>
                              <TableCell sx={{ width: '48%' }}>ماژول</TableCell>
                              <TableCell align="center" sx={{ width: '52%' }}>
                                سطح دسترسی
                              </TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {scopeModules.map((mod) => {
                              const savedLevel = roleModuleMap[mod.id];
                              const level = resolveRoleMatrixCellLevel(
                                mod.id,
                                roleModuleMap,
                                draft,
                                selectedRole?.name ?? '',
                                selectedRoleSpec,
                              );
                              const routeHint = mod.legacyRoutes[0] || mod.id;
                              return (
                                <TableRow
                                  key={mod.id}
                                  hover
                                  sx={{
                                    opacity: level === 'none' ? 0.72 : 1,
                                    '&:last-child td': { borderBottom: 0 },
                                  }}
                                >
                                  <TableCell>
                                    <Typography variant="body2" fontWeight={600}>
                                      {mod.label}
                                    </Typography>
                                    <Typography
                                      variant="caption"
                                      color="text.disabled"
                                      dir="ltr"
                                      sx={{ display: 'block', fontFamily: 'monospace', fontSize: '0.68rem' }}
                                    >
                                      {routeHint}
                                    </Typography>
                                    {savedLevel === undefined && !selectedRoleProtected ? (
                                      <Typography variant="caption" color="warning.main" sx={{ display: 'block' }}>
                                        پیش‌فرض — تا ذخیره نشود، رفتار فعلی سامانه حفظ می‌شود
                                      </Typography>
                                    ) : null}
                                  </TableCell>
                                  <TableCell align="center">
                                    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                                      <AccessLevelPicker
                                        value={level}
                                        disabled={!canEditMatrix}
                                        onChange={(v) => setModuleLevel(mod.id, v)}
                                      />
                                    </Box>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </>
                  )}
                </Box>
              </>
            )}
          </Box>
        </Stack>
      </Paper>

      <Snackbar
        open={Boolean(message)}
        autoHideDuration={3500}
        onClose={() => setMessage(null)}
        message={message ?? ''}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
}
