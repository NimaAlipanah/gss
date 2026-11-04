import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  ArrowForward as ArrowForwardIcon,
  AssignmentInd as AssignmentIndIcon,
  BadgeOutlined as BadgeOutlinedIcon,
  CheckCircle as CheckCircleIcon,
  ChevronLeft as ChevronLeftIcon,
  Delete as DeleteIcon,
  Fingerprint as FingerprintIcon,
  Groups as GroupsIcon,
  LocationCity as LocationCityIcon,
  Map as MapIcon,
  Person as PersonIcon,
  PersonAdd as AssignIcon,
  PersonSearch as PersonSearchIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { BASE_ENTITY_API_BASE } from '../../api/config';
import { getSsoAppRoles } from '../../api/impersonation';
import { useTerritoryReportModuleAccess } from '../../hooks/useInternshipModuleAccess';
import {
  filterRolesForOrganAssignment,
  isInternshipRoleNotation,
  mergeAssignableRoles,
  INTERNSHIP_PROFILE_BRANCH_BASE,
  resolveUproBranch,
  roleDisplayLabel,
  type AssignableRoleRow,
  type OrganLevel,
} from '../../utils/internshipAssignableRoles';
import { iranNationalIdDigitsOnly } from '../../utils/nationalIdForm';
import { getInternshipRoleDisplayLabel } from '../../utils/internshipRoleDisplay';
import { organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function toPersianDigits(s: string): string {
  return String(s).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

interface HierarchyItem {
  randId: string;
  localId: string | null;
  name: string | null;
  path: string | null;
}

interface ProfileItem {
  row_id?: number;
  rowId?: number;
  pr_rand_id?: string | null;
  prRandId?: string | null;
  or_path?: string[] | null;
  orPath?: string[] | null;
  branch: string;
  status: number | null;
}

interface PersonItem {
  rand_id: string | null;
  natcode: string;
  fname: string | null;
  lname: string | null;
}

const ROOT_ORGAN_PATH = 'IR2O2';

/** سطحی که جدول نقش‌ها و تخصیص بر اساس آن است */
type ProfileScope = 'province' | 'district';

const panelPaperSx = {
  borderRadius: 2.5,
  border: '1px solid',
  borderColor: 'divider',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
  overflow: 'hidden',
} as const;

/** ارتفاع ثابت ناحیهٔ دو ستونه — اسکرول داخل هر ستون، نه کل صفحه (دسکتاپ) */
const hqUsersPanelsHeightSx = {
  md: 'calc(100vh - 240px)' as const,
};
const hqUsersOrganListMaxHeightSx = {
  md: '100%' as const,
};
const hqUsersProfilesPanelMaxHeightSx = {
  md: '100%' as const,
};

/** پوستهٔ موبایل: تقریباً تمام viewport زیر هدر و padding لایهٔ اصلی */
const hqUsersMobileShellHeightSx = 'calc(100dvh - 128px)';

function personDisplayName(person: PersonItem): string {
  return [person.fname, person.lname].filter(Boolean).join(' ').trim() || person.natcode;
}

const ASSIGN_WIZARD_STEPS = [
  { label: 'شناسایی کاربر', icon: PersonSearchIcon },
  { label: 'انتخاب نقش', icon: AssignmentIndIcon },
] as const;

function AssignRoleWizardStepper({
  activeStep,
  primaryColor,
}: {
  activeStep: 1 | 2;
  primaryColor: string;
}) {
  const stepIndex = activeStep - 1;
  return (
    <Paper
      variant="outlined"
      dir="rtl"
      role="group"
      aria-label="پیشرفت ویزارد تخصیص نقش"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        width: '100%',
        p: 2,
        mb: 3,
        borderRadius: 2.5,
        bgcolor: 'background.paper',
        borderColor: alpha(primaryColor, 0.15),
      }}
    >
      {ASSIGN_WIZARD_STEPS.map((step, index) => {
        const done = index < stepIndex;
        const active = index === stepIndex;
        const isLast = index === ASSIGN_WIZARD_STEPS.length - 1;
        const StepIcon = step.icon;
        return (
          <Box
            key={step.label}
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              flex: isLast ? '0 0 auto' : '1 1 0',
              minWidth: 0,
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 100, px: 0.5 }}>
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  bgcolor: done ? alpha(primaryColor, 0.12) : active ? primaryColor : 'grey.100',
                  color: done ? primaryColor : active ? 'common.white' : 'text.disabled',
                  border: '2px solid',
                  borderColor: done || active ? primaryColor : 'grey.300',
                  boxShadow: active ? `0 4px 14px ${alpha(primaryColor, 0.35)}` : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {done ? (
                  <CheckCircleIcon sx={{ fontSize: 22 }} />
                ) : active ? (
                  <StepIcon sx={{ fontSize: 20 }} />
                ) : (
                  toPersianDigits(String(index + 1))
                )}
              </Box>
              <Typography
                variant="caption"
                fontWeight={active ? 800 : done ? 600 : 500}
                color={active || done ? 'primary.main' : 'text.secondary'}
                sx={{ mt: 1, textAlign: 'center', lineHeight: 1.35, fontSize: '0.8rem' }}
              >
                {step.label}
              </Typography>
            </Box>
            {!isLast && (
              <Box
                sx={{
                  flex: 1,
                  height: 2,
                  borderRadius: 1,
                  bgcolor: done ? primaryColor : 'grey.200',
                  mt: '20px',
                  mx: { xs: 0.5, sm: 1.5 },
                  minWidth: 16,
                  opacity: done ? 1 : 0.7,
                }}
                aria-hidden
              />
            )}
          </Box>
        );
      })}
    </Paper>
  );
}

function normalizeProfileList(json: unknown): ProfileItem[] {
  const data = (json as { data?: unknown; items?: unknown } | null)?.data ?? (json as { items?: unknown } | null)?.items ?? [];
  return Array.isArray(data) ? (data as ProfileItem[]) : [];
}

function normalizePersonList(json: unknown): PersonItem[] {
  const data = (json as { data?: unknown; items?: unknown } | null)?.data ?? (json as { items?: unknown } | null)?.items ?? [];
  const toItem = (r: unknown): PersonItem => {
    const row = r as Record<string, unknown>;
    return {
      rand_id: (row.rand_id ?? row.randId ?? null) as string | null,
      natcode: String(row.natcode ?? row.nationalCode ?? ''),
      fname: (row.fname ?? row.firstName ?? null) as string | null,
      lname: (row.lname ?? row.lastName ?? null) as string | null,
    };
  };
  if (Array.isArray(data)) return data.map(toItem);
  if (data && typeof data === 'object') return [toItem(data)];
  return [];
}

async function fetchOrgansByPaths(paths: string[]): Promise<HierarchyItem[]> {
  const unique = [...new Set(paths.map((p) => String(p || '').trim()).filter(Boolean))];
  if (!unique.length) return [];
  const qs = unique.map((p) => encodeURIComponent(p)).join(',');
  const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/details-by-paths?paths=${qs}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return [];
  const data = json?.data && typeof json.data === 'object' ? json.data : {};
  return unique.map((path) => {
    const row = data[path] as Record<string, unknown> | undefined;
    return {
      randId: String(row?.randId ?? row?.rand_id ?? ''),
      localId: row?.localId == null ? null : String(row.localId),
      name: row?.name == null ? null : String(row.name),
      path,
    };
  });
}

type MobilePanel = 'territory' | 'users';

export function HqInternshipUsersManagementPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const territoryAccess = useTerritoryReportModuleAccess('workflows/hq-users');
  const territoryScope = territoryAccess.scope;
  const isTerritoryLocked = territoryScope.actor !== 'hq';
  const canViewUsersPage = territoryAccess.canView;
  const canAssignUsers = territoryAccess.canWrite;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [hierarchyItems, setHierarchyItems] = useState<HierarchyItem[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<HierarchyItem | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<HierarchyItem | null>(null);
  /** پس از انتخاب استان: نقش‌های استان یا یک منطقه */
  const [profileScope, setProfileScope] = useState<ProfileScope>('province');
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('territory');
  const [organSearch, setOrganSearch] = useState('');

  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [roles, setRoles] = useState<AssignableRoleRow[]>([]);
  const [personNames, setPersonNames] = useState<Record<string, string>>({});
  const [togglingProfileId, setTogglingProfileId] = useState<number | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [assignStep, setAssignStep] = useState<1 | 2>(1);
  const [personSearch, setPersonSearch] = useState('');
  const [personResults, setPersonResults] = useState<PersonItem[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonItem | null>(null);
  const [selectedRole, setSelectedRole] = useState<AssignableRoleRow | null>(null);
  const [personSearching, setPersonSearching] = useState(false);
  const [personSearchAttempted, setPersonSearchAttempted] = useState(false);
  /** کد ملی که آخرین جستجوی موفق/ناموفق برای آن از سرور برگشته */
  const [personSearchCompletedNatcode, setPersonSearchCompletedNatcode] = useState<string | null>(null);
  const [personSearchReuseHint, setPersonSearchReuseHint] = useState(false);
  const personSearchInFlightRef = useRef(false);
  const [assigning, setAssigning] = useState(false);
  const assignInFlightRef = useRef(false);

  const currentOrgan =
    profileScope === 'district' && selectedDistrict ? selectedDistrict : selectedProvince;
  const organLevel: OrganLevel | null =
    profileScope === 'district' && selectedDistrict
      ? 'district'
      : selectedProvince
        ? 'province'
        : null;

  const filteredHierarchyItems = useMemo(() => {
    const q = organSearch.trim();
    if (!q) return hierarchyItems;
    return hierarchyItems.filter((item) => {
      const hay = `${item.name ?? ''} ${item.localId ?? ''}`.toLowerCase();
      return hay.includes(q.toLowerCase());
    });
  }, [hierarchyItems, organSearch]);

  const rolesForCurrentLevel = useMemo(() => {
    if (!organLevel || !currentOrgan?.path) return [];
    return filterRolesForOrganAssignment(roles, currentOrgan.path, organLevel);
  }, [organLevel, currentOrgan?.path, roles]);

  const fetchHierarchy = useCallback(async (parentPath: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('userLevel', 'hq');
      params.set('userPath', ROOT_ORGAN_PATH);
      if (parentPath) params.set('parentPath', parentPath);

      const res = await fetch(`${BASE_ENTITY_API_BASE}/organs/hierarchy?${params}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'خطا در دریافت ساختار سازمانی');
      const data = json?.data ?? {};
      const items: HierarchyItem[] = (Array.isArray(data.items) ? data.items : []).map((r: Record<string, unknown>) => ({
        randId: String(r.randId ?? r.rand_id ?? ''),
        localId: r.localId == null ? null : String(r.localId),
        name: r.name == null ? null : String(r.name),
        path: r.path == null ? null : String(r.path),
      }));
      items.sort((a, b) => String(a.localId ?? '').localeCompare(String(b.localId ?? ''), 'fa', { numeric: true }));
      setHierarchyItems(items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در دریافت ساختار سازمانی');
      setHierarchyItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchProfiles = useCallback(
    async (orRandId: string, organPath: string | null, level: OrganLevel) => {
      const params = new URLSearchParams({
        or_rand_id: orRandId,
        branch_base: INTERNSHIP_PROFILE_BRANCH_BASE,
        organ_scope: level,
        limit: '100',
      });
      if (organPath) params.set('organ_path', organPath);

      const res = await fetch(`${BASE_ENTITY_API_BASE}/profiles?${params}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfiles([]);
        return;
      }
      setProfiles(normalizeProfileList(json));
    },
    [],
  );

  const fetchRoles = useCallback(async () => {
    try {
      const rows = await getSsoAppRoles();
      const iamRoles = rows
        .map((r, index) => ({
          id: Number(r.id ?? -(index + 1)),
          name: String(r.name ?? '').trim(),
          title: r.title == null ? null : String(r.title),
          description: r.description == null ? null : String(r.description),
        }))
        .filter((r: AssignableRoleRow) => isInternshipRoleNotation(r.name));
      setRoles(mergeAssignableRoles(iamRoles));
    } catch {
      setRoles([]);
    }
  }, []);

  useEffect(() => {
    void fetchRoles();
    if (territoryScope.actor === 'hq') {
      void fetchHierarchy(null);
      return;
    }
    if (territoryScope.actor === 'province' && territoryScope.provincePath) {
      void (async () => {
        const [province] = await fetchOrgansByPaths([territoryScope.provincePath!]);
        if (!province?.path) return;
        setSelectedProvince(province);
        setSelectedDistrict(null);
        setProfileScope('province');
        await fetchHierarchy(province.path);
      })();
      return;
    }
    if (territoryScope.actor === 'region' && territoryScope.regionPath) {
      void (async () => {
        const paths = [territoryScope.provincePath, territoryScope.regionPath].filter(Boolean) as string[];
        const organs = await fetchOrgansByPaths(paths);
        const province = organs.find((o) => o.path === territoryScope.provincePath) ?? null;
        const district = organs.find((o) => o.path === territoryScope.regionPath) ?? null;
        if (province) setSelectedProvince(province);
        if (district) {
          setSelectedDistrict(district);
          setProfileScope('district');
        }
      })();
    }
  }, [fetchHierarchy, fetchRoles, territoryScope.actor, territoryScope.provincePath, territoryScope.regionPath]);

  useEffect(() => {
    if (currentOrgan?.randId && organLevel) {
      fetchProfiles(currentOrgan.randId, currentOrgan.path, organLevel);
    } else {
      setProfiles([]);
    }
  }, [currentOrgan?.randId, currentOrgan?.path, organLevel, fetchProfiles]);

  useEffect(() => {
    const ids = Array.from(
      new Set(profiles.map((p) => p.prRandId ?? p.pr_rand_id).filter((id): id is string => Boolean(id))),
    );
    if (ids.length === 0) {
      setPersonNames({});
      return undefined;
    }
    let cancelled = false;
    const params = new URLSearchParams({ ids: ids.join(',') });
    fetch(`${BASE_ENTITY_API_BASE}/persons/display-names?${params}`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const data = Array.isArray(json?.data) ? json.data : [];
        const next: Record<string, string> = {};
        for (const row of data) {
          const rid = String(row?.randId ?? row?.rand_id ?? '');
          if (!rid) continue;
          const display =
            String(row?.displayName ?? row?.display_name ?? '').trim() ||
            [row?.firstName, row?.lastName].filter(Boolean).join(' ').trim() ||
            rid;
          next[rid] = display;
        }
        setPersonNames(next);
      })
      .catch(() => {
        if (!cancelled) setPersonNames({});
      });
    return () => {
      cancelled = true;
    };
  }, [profiles]);

  const resetDialog = () => {
    setDialogOpen(false);
    setAssignStep(1);
    setPersonSearch('');
    setPersonResults([]);
    setSelectedPerson(null);
    setSelectedRole(null);
    setPersonSearchAttempted(false);
    setPersonSearchCompletedNatcode(null);
    setPersonSearchReuseHint(false);
    personSearchInFlightRef.current = false;
    assignInFlightRef.current = false;
  };

  const personSearchLocked =
    personSearch.length === 10 &&
    personSearchAttempted &&
    personSearchCompletedNatcode === personSearch;

  const selectProvince = (item: HierarchyItem) => {
    setSelectedProvince(item);
    setSelectedDistrict(null);
    setProfileScope('province');
    setOrganSearch('');
    setMobilePanel('territory');
    fetchHierarchy(item.path);
  };

  const backToProvinces = () => {
    if (isTerritoryLocked) return;
    setSelectedProvince(null);
    setSelectedDistrict(null);
    setProfileScope('province');
    setOrganSearch('');
    setMobilePanel('territory');
    fetchHierarchy(null);
  };

  const selectProvinceScope = () => {
    setProfileScope('province');
    setSelectedDistrict(null);
    if (isMobile) setMobilePanel('users');
  };

  const selectDistrict = (item: HierarchyItem) => {
    setSelectedDistrict(item);
    setProfileScope('district');
    if (isMobile) setMobilePanel('users');
  };

  const changeProfileScope = (scope: ProfileScope) => {
    setProfileScope(scope);
    if (!isMobile) return;
    if (scope === 'district') {
      setSelectedDistrict(null);
      setMobilePanel('territory');
    } else {
      setMobilePanel('users');
    }
  };

  const canShowUsersPanel =
    Boolean(currentOrgan && organLevel) &&
    !(profileScope === 'district' && !selectedDistrict);

  const mobileTerritoryTabLabel = !selectedProvince
    ? 'انتخاب استان'
    : profileScope === 'district'
      ? 'انتخاب منطقه'
      : 'استان';

  const searchPerson = async () => {
    if (personSearch.length < 10) return;
    if (personSearchInFlightRef.current) return;

    if (personSearchLocked) {
      setPersonSearchReuseHint(true);
      return;
    }

    personSearchInFlightRef.current = true;
    setPersonSearchReuseHint(false);
    setPersonSearching(true);
    setSelectedPerson(null);
    setPersonResults([]);
    try {
      const nat = personSearch.replace(/\D/g, '').slice(0, 12);
      const res = await fetch(`${BASE_ENTITY_API_BASE}/persons/by-natcode?natcode=${encodeURIComponent(nat)}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setPersonResults([]);
        setSelectedPerson(null);
        setPersonSearchAttempted(true);
        setPersonSearchCompletedNatcode(personSearch);
        return;
      }
      if (!res.ok) throw new Error(json?.message || 'خطا در جستجوی شخص');
      const results = normalizePersonList(json);
      setPersonResults(results);
      setSelectedPerson(results.length === 1 ? results[0]! : null);
      setPersonSearchAttempted(true);
      setPersonSearchCompletedNatcode(personSearch);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در جستجوی شخص');
      setPersonSearchAttempted(true);
      setPersonSearchCompletedNatcode(personSearch);
      setPersonResults([]);
      setSelectedPerson(null);
    } finally {
      personSearchInFlightRef.current = false;
      setPersonSearching(false);
    }
  };

  const assignRole = async () => {
    if (!currentOrgan || !selectedPerson?.rand_id || !selectedRole) {
      setError('واحد سازمانی، شخص و نقش را انتخاب کنید');
      return;
    }
    if (assignInFlightRef.current) return;
    assignInFlightRef.current = true;
    setAssigning(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_ENTITY_API_BASE}/profiles`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pr_rand_id: selectedPerson.rand_id,
          or_rand_id: currentOrgan.randId,
          branch: resolveUproBranch(selectedRole.name, currentOrgan.path),
          or_path: currentOrgan.path ? [currentOrgan.path] : null,
          organ_scope: organLevel,
          status: 1,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setError(
          (json as { message?: string })?.message ||
            'این شخص قبلاً این نقش را در این استان/منطقه به‌صورت فعال دارد.',
        );
        return;
      }
      if (!res.ok) throw new Error((json as { message?: string })?.message || 'خطا در ثبت نقش کاربر');
      setSuccess((json as { message?: string })?.message || 'نقش کاربر با موفقیت ثبت شد.');
      resetDialog();
      if (organLevel) fetchProfiles(currentOrgan.randId, currentOrgan.path, organLevel);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ثبت نقش کاربر');
    } finally {
      assignInFlightRef.current = false;
      setAssigning(false);
    }
  };

  const removeProfile = async (rowId: number) => {
    if (!window.confirm('آیا از حذف این نقش اطمینان دارید؟')) return;
    setError(null);
    try {
      const res = await fetch(`${BASE_ENTITY_API_BASE}/profiles/${rowId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'خطا در حذف نقش');
      setSuccess('نقش کاربر حذف شد.');
      if (currentOrgan?.randId && organLevel) {
        fetchProfiles(currentOrgan.randId, currentOrgan.path, organLevel);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در حذف نقش');
    }
  };

  const toggleProfileStatus = async (rowId: number, status: number | null) => {
    const nextStatus = status === 1 ? 3 : 1;
    setTogglingProfileId(rowId);
    setError(null);
    try {
      const res = await fetch(`${BASE_ENTITY_API_BASE}/profiles/${rowId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'خطا در تغییر وضعیت نقش');
      setSuccess(nextStatus === 1 ? 'نقش فعال شد.' : 'نقش غیرفعال شد.');
      if (currentOrgan?.randId && organLevel) {
        fetchProfiles(currentOrgan.randId, currentOrgan.path, organLevel);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در تغییر وضعیت نقش');
    } finally {
      setTogglingProfileId(null);
    }
  };

  const roleTitle = (branch: string) => {
    const row = roles.find((r) => r.name === branch);
    return row ? roleDisplayLabel(row) : getInternshipRoleDisplayLabel(branch);
  };
  const personName = (id: string | null | undefined) => (id && personNames[id]) || id || '—';

  const scopeChipLabel =
    organLevel === 'district'
      ? 'سطح منطقه'
      : organLevel === 'province'
        ? 'سطح استان'
        : null;

  return (
    <Stack
      spacing={isMobile ? 1 : 2.5}
      dir="rtl"
      sx={
        isMobile
          ? {
              height: hqUsersMobileShellHeightSx,
              maxHeight: hqUsersMobileShellHeightSx,
              minHeight: 0,
              overflow: 'hidden',
            }
          : undefined
      }
    >
      {!isMobile && (
        <Paper
          elevation={0}
          sx={{
            ...panelPaperSx,
            p: { sm: 2.5 },
            background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.07)} 0%, ${alpha(theme.palette.background.paper, 1)} 55%)`,
          }}
        >
          <Stack direction="row" spacing={2} alignItems="flex-start">
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: 'primary.main',
                flexShrink: 0,
              }}
            >
              <GroupsIcon />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h5" fontWeight={800} gutterBottom>
                مدیریت کاربران کارورزی
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720, lineHeight: 1.7 }}>
                ابتدا استان را انتخاب کنید؛ سپس نقش‌های سطح استان یا نقش‌های هر منطقه را جداگانه مدیریت کنید.
              </Typography>
            </Box>
          </Stack>
        </Paper>
      )}

      {!canViewUsersPage && (
        <Alert severity="error" sx={isMobile ? { py: 0.25, '& .MuiAlert-message': { py: 0.5 } } : undefined}>
          دسترسی به مدیریت کاربران برای نقش فعال شما فعال نیست.
        </Alert>
      )}
      {canViewUsersPage && !canAssignUsers && (
        <Alert severity="info" sx={isMobile ? { py: 0.25, '& .MuiAlert-message': { py: 0.5 } } : undefined}>
          فقط مشاهده — برای تخصیص یا حذف نقش، سطح دسترسی «ویرایش» لازم است.
        </Alert>
      )}
      {error && (
        <Alert
          severity="error"
          onClose={() => setError(null)}
          sx={isMobile ? { py: 0.25, flexShrink: 0, '& .MuiAlert-message': { py: 0.5 } } : undefined}
        >
          {error}
        </Alert>
      )}
      {success && (
        <Alert
          severity="success"
          onClose={() => setSuccess(null)}
          sx={isMobile ? { py: 0.25, flexShrink: 0, '& .MuiAlert-message': { py: 0.5 } } : undefined}
        >
          {success}
        </Alert>
      )}

      {isMobile && (
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={mobilePanel}
          onChange={(_, v: MobilePanel | null) => v && setMobilePanel(v)}
          sx={{
            flexShrink: 0,
            bgcolor: 'background.paper',
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            '& .MuiToggleButton-root': {
              py: 1.1,
              fontSize: '0.82rem',
              fontWeight: 700,
              textTransform: 'none',
            },
          }}
        >
          <ToggleButton value="territory">{mobileTerritoryTabLabel}</ToggleButton>
          <ToggleButton value="users" disabled={!canShowUsersPanel}>
            کاربران
            {profiles.length > 0
              ? ` (${toPersianDigits(String(profiles.length))})`
              : ''}
          </ToggleButton>
        </ToggleButtonGroup>
      )}

      <Box
        sx={{
          display: 'flex',
          gap: isMobile ? 0 : 2,
          alignItems: 'stretch',
          flexDirection: { xs: 'column', md: 'row' },
          flex: isMobile ? 1 : undefined,
          minHeight: isMobile ? 0 : { md: 480 },
          height: isMobile ? '100%' : hqUsersPanelsHeightSx,
          maxHeight: isMobile ? '100%' : hqUsersPanelsHeightSx,
          overflow: 'hidden',
        }}
      >
        {(!isMobile || mobilePanel === 'territory') && (
        <Paper
          sx={{
            ...panelPaperSx,
            width: { xs: '100%', md: 360 },
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            flex: isMobile ? 1 : undefined,
            height: { md: '100%' },
            maxHeight: isMobile ? '100%' : hqUsersOrganListMaxHeightSx,
            overflow: 'hidden',
          }}
        >
          {(isMobile && !selectedProvince) || !isMobile ? (
            <Box
              sx={{
                px: isMobile ? 1.25 : 2,
                py: isMobile ? 1 : 1.75,
                borderBottom: 1,
                borderColor: 'divider',
                bgcolor: alpha(theme.palette.grey[500], 0.04),
                flexShrink: 0,
                display: isMobile && selectedProvince ? 'none' : 'block',
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography variant={isMobile ? 'body2' : 'subtitle1'} fontWeight={800}>
                  {selectedProvince ? 'انتخاب سطح دسترسی' : 'انتخاب استان'}
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => fetchHierarchy(selectedProvince?.path ?? null)}
                  title="بارگذاری مجدد"
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Box>
          ) : null}

          {selectedProvince && (
            <Box sx={{ px: isMobile ? 1.25 : 2, pt: isMobile ? 1 : 2, pb: 0.75, flexShrink: 0 }}>
              {isMobile ? (
                <Stack spacing={1}>
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <IconButton size="small" onClick={backToProvinces} aria-label="بازگشت به استان‌ها" sx={{ ml: -0.5 }}>
                      <ChevronLeftIcon fontSize="small" />
                    </IconButton>
                    <Typography variant="body2" fontWeight={800} noWrap sx={{ flex: 1, minWidth: 0 }}>
                      {organTerritoryTitle(selectedProvince.name, selectedProvince.randId)}
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={() => fetchHierarchy(selectedProvince.path)}
                      title="بارگذاری مجدد"
                    >
                      <RefreshIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size="small"
                    value={profileScope}
                    onChange={(_, v: ProfileScope | null) => v && changeProfileScope(v)}
                    sx={{ '& .MuiToggleButton-root': { py: 0.85, fontSize: '0.78rem', fontWeight: 700 } }}
                  >
                    <ToggleButton value="province" onClick={selectProvinceScope}>
                      نقش‌های استان
                    </ToggleButton>
                    <ToggleButton value="district">نقش‌های مناطق</ToggleButton>
                  </ToggleButtonGroup>
                </Stack>
              ) : (
                <>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.primary.main, 0.04),
                      borderColor: alpha(theme.palette.primary.main, 0.25),
                    }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" alignItems="flex-start" spacing={1}>
                        <LocationCityIcon color="primary" fontSize="small" sx={{ mt: 0.25 }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="caption" color="text.secondary" display="block">
                            استان انتخاب‌شده
                          </Typography>
                          <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.4 }}>
                            {organTerritoryTitle(selectedProvince.name, selectedProvince.randId)}
                          </Typography>
                        </Box>
                      </Stack>
                      <Button
                        size="small"
                        color="inherit"
                        startIcon={<ChevronLeftIcon fontSize="small" />}
                        onClick={backToProvinces}
                        sx={{ alignSelf: 'flex-start', fontSize: '0.8rem' }}
                      >
                        بازگشت به فهرست استان‌ها
                      </Button>
                    </Stack>
                  </Paper>

                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    value={profileScope}
                    onChange={(_, v: ProfileScope | null) => v && changeProfileScope(v)}
                    sx={{ mt: 1.5, '& .MuiToggleButton-root': { py: 1, fontSize: '0.8rem', fontWeight: 600 } }}
                  >
                    <ToggleButton value="province" onClick={selectProvinceScope}>
                      نقش‌های استان
                    </ToggleButton>
                    <ToggleButton value="district">نقش‌های مناطق</ToggleButton>
                  </ToggleButtonGroup>
                </>
              )}
            </Box>
          )}

          {(!selectedProvince || profileScope === 'district') && (
            <Box sx={{ px: isMobile ? 1.25 : 2, pb: 0.75, flexShrink: 0 }}>
              <TextField
                size="small"
                fullWidth
                placeholder={selectedProvince ? 'جستجوی منطقه…' : 'جستجوی استان…'}
                value={organSearch}
                onChange={(e) => setOrganSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                }}
                sx={isMobile ? { '& .MuiInputBase-root': { fontSize: '0.9rem' } } : undefined}
              />
              {isMobile && selectedProvince && profileScope === 'district' && filteredHierarchyItems.length > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, px: 0.25 }}>
                  {toPersianDigits(String(filteredHierarchyItems.length))} منطقه
                </Typography>
              )}
            </Box>
          )}

          <Box
            sx={{
              px: 1,
              pb: 2,
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={28} />
              </Box>
            ) : !selectedProvince ? (
              <List disablePadding>
                {filteredHierarchyItems.map((item) => (
                  <ListItem key={item.randId} disablePadding sx={{ mb: 0.5 }}>
                    <ListItemButton
                      onClick={() => selectProvince(item)}
                      sx={{
                        borderRadius: 2,
                        mx: 0.5,
                        minHeight: isMobile ? 52 : undefined,
                        border: '1px solid transparent',
                        '&:hover': { borderColor: 'divider', bgcolor: alpha(theme.palette.primary.main, 0.04) },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <MapIcon fontSize="small" color="action" />
                      </ListItemIcon>
                      <ListItemText
                        primary={organTerritoryTitle(item.name, item.randId)}
                        secondary={
                          item.localId ? `کد استان: ${toPersianDigits(item.localId)}` : undefined
                        }
                        primaryTypographyProps={{ fontWeight: 600, fontSize: '0.9rem' }}
                      />
                      <ArrowForwardIcon fontSize="small" color="disabled" />
                    </ListItemButton>
                  </ListItem>
                ))}
                {filteredHierarchyItems.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 3, textAlign: 'center' }}>
                    استانی یافت نشد.
                  </Typography>
                )}
              </List>
            ) : profileScope === 'province' ? (
              isMobile ? (
                <Box sx={{ px: 1.5, py: 2 }}>
                  <Button fullWidth variant="contained" size="large" onClick={() => setMobilePanel('users')} sx={{ borderRadius: 2 }}>
                    مشاهده و مدیریت کاربران استان
                  </Button>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5, textAlign: 'center', lineHeight: 1.5 }}>
                    برای نقش منطقه‌ای، «نقش‌های مناطق» را انتخاب کنید.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ px: 2, py: 2 }}>
                  <Alert severity="info" icon={<LocationCityIcon />} sx={{ borderRadius: 2 }}>
                    جدول سمت چپ، کاربران دارای نقش در <strong>کل استان</strong> را نشان می‌دهد. برای نقش منطقه‌ای، گزینهٔ
                    «نقش‌های مناطق» را بزنید.
                  </Alert>
                </Box>
              )
            ) : (
              <List disablePadding>
                {filteredHierarchyItems.map((item) => {
                  const selected = selectedDistrict?.randId === item.randId;
                  return (
                    <ListItem key={item.randId} disablePadding sx={{ mb: 0.5 }}>
                      <ListItemButton
                        selected={selected}
                        onClick={() => selectDistrict(item)}
                        sx={{
                          borderRadius: 2,
                          mx: 0.5,
                          minHeight: isMobile ? 52 : undefined,
                          border: '1px solid',
                          borderColor: selected ? 'primary.main' : 'transparent',
                          bgcolor: selected ? alpha(theme.palette.primary.main, 0.08) : undefined,
                        }}
                      >
                        <ListItemText
                          primary={organTerritoryTitle(item.name, item.randId)}
                          secondary={
                            item.localId ? `کد منطقه: ${toPersianDigits(item.localId)}` : undefined
                          }
                          primaryTypographyProps={{ fontWeight: selected ? 700 : 500, fontSize: '0.88rem' }}
                        />
                      </ListItemButton>
                    </ListItem>
                  );
                })}
                {filteredHierarchyItems.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 3, textAlign: 'center' }}>
                    منطقه‌ای یافت نشد.
                  </Typography>
                )}
              </List>
            )}
          </Box>
        </Paper>
        )}

        {(!isMobile || mobilePanel === 'users') && (
        <Paper
          sx={{
            ...panelPaperSx,
            flex: 1,
            minWidth: 0,
            minHeight: isMobile ? 0 : { xs: 360, md: 0 },
            height: { md: '100%' },
            maxHeight: isMobile ? '100%' : hqUsersProfilesPanelMaxHeightSx,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              p: isMobile ? 1.25 : { xs: 2, sm: 2.5 },
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {currentOrgan && organLevel ? (
              <>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: isMobile ? 1 : 2,
                    mb: isMobile ? 1 : 2,
                    pb: isMobile ? 1 : 2,
                    borderBottom: 1,
                    borderColor: 'divider',
                    flexShrink: 0,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: isMobile ? 0.5 : 1 }}>
                      {scopeChipLabel && (
                        <Chip size="small" label={scopeChipLabel} color="primary" variant="outlined" />
                      )}
                      {selectedProvince && profileScope === 'district' && selectedDistrict && (
                        <Chip
                          size="small"
                          variant="outlined"
                          label={organTerritoryTitle(selectedProvince.name, 'استان')}
                          onClick={() => {
                            selectProvinceScope();
                            if (isMobile) setMobilePanel('territory');
                          }}
                          onDelete={() => {
                            selectProvinceScope();
                            if (isMobile) setMobilePanel('territory');
                          }}
                          deleteIcon={<ChevronLeftIcon />}
                          sx={{ maxWidth: '100%' }}
                        />
                      )}
                    </Stack>
                    <Typography variant={isMobile ? 'subtitle1' : 'h6'} fontWeight={800} noWrap>
                      {organTerritoryTitle(currentOrgan.name, currentOrgan.randId)}
                    </Typography>
                    {!isMobile && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {organLevel === 'province'
                          ? 'مدیریت نقش کاربران در سطح اداره کل استان'
                          : 'مدیریت نقش کاربران در سطح منطقهٔ آموزشی'}
                      </Typography>
                    )}
                  </Box>
                  <Button
                    variant="contained"
                    startIcon={isMobile ? undefined : <AssignIcon />}
                    disabled={!canAssignUsers}
                    onClick={() => {
                      setDialogOpen(true);
                      setAssignStep(1);
                    }}
                    size={isMobile ? 'small' : 'medium'}
                    sx={{ flexShrink: 0, borderRadius: 2, px: isMobile ? 1.5 : 2.5, boxShadow: 'none', minWidth: isMobile ? 88 : undefined }}
                  >
                    {isMobile ? 'تخصیص' : 'تخصیص نقش'}
                  </Button>
                </Box>
                {isMobile && (
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<ChevronLeftIcon fontSize="small" />}
                    onClick={() => setMobilePanel('territory')}
                    sx={{ alignSelf: 'flex-start', mb: 0.5, fontSize: '0.78rem', flexShrink: 0 }}
                  >
                    {profileScope === 'district' ? 'تغییر منطقه' : 'تغییر استان'}
                  </Button>
                )}

                <TableContainer
                  sx={{
                    flex: 1,
                    minHeight: 0,
                    overflow: 'auto',
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell align="right" sx={{ fontWeight: 700, bgcolor: 'grey.50' }}>
                          کاربر
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, bgcolor: 'grey.50' }}>
                          نقش در پیش ثبت‌نام
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, bgcolor: 'grey.50' }}>
                          وضعیت
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, bgcolor: 'grey.50' }}>
                          عملیات
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profiles.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} align="center" sx={{ py: 6 }}>
                            <Typography variant="body2" color="text.secondary">
                              هنوز نقشی برای این {organLevel === 'province' ? 'استان' : 'منطقه'} ثبت نشده است.
                            </Typography>
                            <Button
                              size="small"
                              sx={{ mt: 1 }}
                              startIcon={<AssignIcon />}
                              disabled={!canAssignUsers}
                              onClick={() => {
                                setDialogOpen(true);
                                setAssignStep(1);
                              }}
                            >
                              اولین نقش را تخصیص دهید
                            </Button>
                          </TableCell>
                        </TableRow>
                      ) : (
                        profiles.map((profile, idx) => {
                          const rowId = profile.rowId ?? profile.row_id;
                          const prRandId = profile.prRandId ?? profile.pr_rand_id;
                          return (
                            <TableRow
                              key={rowId ?? `${profile.branch}-${prRandId}`}
                              sx={{ bgcolor: idx % 2 === 0 ? 'transparent' : alpha(theme.palette.grey[500], 0.04) }}
                            >
                              <TableCell align="right">
                                <Typography variant="body2" fontWeight={600}>
                                  {personName(prRandId)}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Tooltip title={profile.branch}>
                                  <Chip
                                    label={roleTitle(profile.branch)}
                                    size="small"
                                    color="primary"
                                    variant="outlined"
                                    sx={{ fontWeight: 500 }}
                                  />
                                </Tooltip>
                              </TableCell>
                              <TableCell align="right">
                                <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                                  <Chip
                                    size="small"
                                    label={profile.status === 1 ? 'فعال' : 'غیرفعال'}
                                    color={profile.status === 1 ? 'success' : 'default'}
                                  />
                                  <Switch
                                    checked={profile.status === 1}
                                    disabled={!canAssignUsers || togglingProfileId === rowId || rowId == null}
                                    onChange={() => rowId != null && toggleProfileStatus(rowId, profile.status)}
                                    size="small"
                                  />
                                </Stack>
                              </TableCell>
                              <TableCell align="right">
                                <Tooltip title="حذف نقش">
                                  <span>
                                    <IconButton
                                      size="small"
                                      color="error"
                                      disabled={!canAssignUsers || rowId == null}
                                      onClick={() => rowId != null && removeProfile(rowId)}
                                    >
                                      <DeleteIcon fontSize="small" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            ) : selectedProvince && profileScope === 'district' && !selectedDistrict ? (
              <Box
                sx={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  py: isMobile ? 3 : 6,
                  px: 2,
                }}
              >
                <MapIcon sx={{ fontSize: isMobile ? 40 : 48, color: 'action.disabled', mb: 2 }} />
                <Typography variant={isMobile ? 'subtitle1' : 'h6'} fontWeight={700} gutterBottom>
                  یک منطقه را انتخاب کنید
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400, mb: 2 }}>
                  {isMobile
                    ? 'به تب «انتخاب منطقه» بروید و منطقهٔ موردنظر را از فهرست انتخاب کنید.'
                    : 'از فهرست مناطق در ستون راست، منطقهٔ موردنظر را بزنید تا کاربران و نقش‌های آن منطقه نمایش داده شود.'}
                </Typography>
                <Stack direction={isMobile ? 'column' : 'row'} spacing={1} sx={{ width: isMobile ? '100%' : 'auto' }}>
                  {isMobile && (
                    <Button fullWidth variant="contained" onClick={() => setMobilePanel('territory')}>
                      رفتن به انتخاب منطقه
                    </Button>
                  )}
                  <Button fullWidth={isMobile} variant="outlined" onClick={selectProvinceScope}>
                    مشاهدهٔ نقش‌های سطح استان
                  </Button>
                </Stack>
              </Box>
            ) : (
              <Box
                sx={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  py: isMobile ? 3 : 6,
                  px: 2,
                }}
              >
                <LocationCityIcon sx={{ fontSize: isMobile ? 40 : 48, color: 'action.disabled', mb: 2 }} />
                <Typography variant={isMobile ? 'subtitle1' : 'h6'} fontWeight={700} gutterBottom>
                  برای شروع یک استان انتخاب کنید
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400, mb: isMobile ? 2 : 0 }}>
                  {isMobile
                    ? 'در تب «انتخاب استان» استان را انتخاب کنید؛ سپس بین نقش‌های استان و مناطق جابه‌جا شوید.'
                    : 'از ستون راست، استان را انتخاب کنید؛ سپس بین «نقش‌های استان» و «نقش‌های مناطق» جابه‌جا شوید.'}
                </Typography>
                {isMobile && (
                  <Button fullWidth variant="contained" onClick={() => setMobilePanel('territory')}>
                    انتخاب استان
                  </Button>
                )}
              </Box>
            )}
          </Box>
        </Paper>
        )}
      </Box>

      <Dialog
        open={dialogOpen}
        onClose={resetDialog}
        maxWidth={false}
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            overflow: 'hidden',
            width: { xs: '96vw', sm: 'min(640px, 94vw)' },
            maxWidth: '96vw',
            maxHeight: '92vh',
            boxShadow: '0 24px 48px rgba(15, 23, 42, 0.14)',
          },
        }}
      >
        <Box
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2.25,
            background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.primary.main, 0.02)} 100%)`,
            borderBottom: '1px solid',
            borderColor: alpha(theme.palette.primary.main, 0.12),
          }}
        >
          <Stack direction="row" spacing={2} alignItems="flex-start">
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(theme.palette.primary.main, 0.14),
                color: 'primary.main',
                flexShrink: 0,
              }}
            >
              <AssignIcon />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h6" fontWeight={800} lineHeight={1.3}>
                تخصیص نقش کارورزی
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.5 }}>
                {organTerritoryTitle(currentOrgan?.name, currentOrgan?.randId)}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  label={organLevel === 'province' ? 'سطح استان' : 'سطح منطقه'}
                  color="primary"
                  variant="outlined"
                />
                <Chip
                  size="small"
                  icon={<BadgeOutlinedIcon sx={{ fontSize: '16px !important' }} />}
                  label={`مرحله ${toPersianDigits(String(assignStep))} از ۲`}
                  variant="outlined"
                />
              </Stack>
            </Box>
          </Stack>
        </Box>

        <DialogContent
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2.5,
            minHeight: { xs: 300, sm: 340 },
            bgcolor: alpha(theme.palette.grey[500], 0.04),
          }}
        >
          <AssignRoleWizardStepper activeStep={assignStep} primaryColor={theme.palette.primary.main} />

          {assignStep === 1 ? (
            <Stack spacing={2.5} dir="rtl">
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5, bgcolor: 'background.paper' }}>
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
                  <FingerprintIcon color="primary" />
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>
                      جستجوی کاربر با کد ملی
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      ارقام فارسی یا انگلیسی — در صورت یافتن یک نفر، خودکار انتخاب می‌شود
                    </Typography>
                  </Box>
                </Stack>
                <TextField
                  label="کد ملی (۱۰ رقم)"
                  value={toPersianDigits(personSearch)}
                  onChange={(e) => {
                    const next = iranNationalIdDigitsOnly(e.target.value).slice(0, 10);
                    setPersonSearch(next);
                    setPersonSearchReuseHint(false);
                    if (next !== personSearchCompletedNatcode) {
                      setPersonSearchAttempted(false);
                      setPersonSearchCompletedNatcode(null);
                      setPersonResults([]);
                      setSelectedPerson(null);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      personSearch.length === 10 &&
                      !personSearching &&
                      !personSearchLocked
                    ) {
                      e.preventDefault();
                      void searchPerson();
                    }
                  }}
                  inputProps={{
                    inputMode: 'numeric',
                    maxLength: 10,
                    dir: 'ltr',
                    style: {
                      textAlign: 'center',
                      fontSize: '1.15rem',
                      letterSpacing: '0.12em',
                      fontFeatureSettings: '"tnum"',
                    },
                  }}
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.grey[500], 0.04),
                    },
                  }}
                />
                <Button
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={personSearch.length < 10 || personSearching || personSearchLocked}
                  onClick={() => void searchPerson()}
                  startIcon={
                    personSearching ? <CircularProgress size={20} color="inherit" /> : <SearchIcon />
                  }
                  sx={{ mt: 2, py: 1.25, borderRadius: 2, boxShadow: 'none', fontWeight: 700 }}
                >
                  {personSearching ? 'در حال جستجو…' : 'جستجو در سامانه'}
                </Button>
                {personSearchLocked && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, lineHeight: 1.5 }}>
                    برای جستجوی مجدد، کد ملی را تغییر دهید.
                  </Typography>
                )}
              </Paper>

              {personSearchReuseHint && (
                <Alert severity="info" sx={{ borderRadius: 2 }} onClose={() => setPersonSearchReuseHint(false)}>
                  قبلاً درخواست ثبت شده و نتیجه در پایین قابل مشاهده است. در صورت نیاز به جستجوی مجدد، کد ملی را
                  تغییر دهید.
                </Alert>
              )}

              {personSearchAttempted && !personSearching && personResults.length === 0 && (
                <Alert severity="warning" sx={{ borderRadius: 2 }}>
                  شخصی با این کد ملی در سامانه یافت نشد.
                </Alert>
              )}
              {personResults.length > 1 && (
                <FormControl fullWidth sx={{ bgcolor: 'background.paper', borderRadius: 2 }}>
                  <InputLabel>انتخاب شخص (چند نتیجه)</InputLabel>
                  <Select
                    label="انتخاب شخص (چند نتیجه)"
                    value={selectedPerson?.rand_id ?? ''}
                    onChange={(e) =>
                      setSelectedPerson(personResults.find((p) => p.rand_id === e.target.value) ?? null)
                    }
                    sx={{ borderRadius: 2 }}
                  >
                    {personResults.map((person) => (
                      <MenuItem key={person.rand_id ?? person.natcode} value={person.rand_id ?? ''}>
                        {personDisplayName(person)} — کد ملی:{' '}
                        {toPersianDigits(person.natcode)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
              {selectedPerson && (
                <Paper
                  elevation={0}
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    border: '1px solid',
                    borderColor: alpha(theme.palette.success.main, 0.4),
                    bgcolor: alpha(theme.palette.success.main, 0.08),
                  }}
                >
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Box
                      sx={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        bgcolor: alpha(theme.palette.success.main, 0.15),
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <CheckCircleIcon color="success" />
                    </Box>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="caption" color="success.dark" fontWeight={600}>
                        کاربر شناسایی شد
                      </Typography>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {personDisplayName(selectedPerson)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        کد ملی: {toPersianDigits(selectedPerson.natcode)}
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
              )}
            </Stack>
          ) : (
            <Stack spacing={2.5} dir="rtl">
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: 'background.paper',
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                    <LocationCityIcon fontSize="small" color="action" />
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      واحد سازمانی
                    </Typography>
                  </Stack>
                  <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.45 }}>
                    {organTerritoryTitle(currentOrgan?.name, currentOrgan?.randId)}
                  </Typography>
                </Box>
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                    <PersonIcon fontSize="small" color="action" />
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      کاربر
                    </Typography>
                  </Stack>
                  <Typography variant="body2" fontWeight={700}>
                    {selectedPerson ? personDisplayName(selectedPerson) : '—'}
                  </Typography>
                </Box>
              </Paper>
              <FormControl fullWidth required sx={{ bgcolor: 'background.paper', borderRadius: 2 }}>
                <InputLabel>نوع نقش</InputLabel>
                <Select
                  label="نوع نقش"
                  value={selectedRole?.name ?? ''}
                  onChange={(e) =>
                    setSelectedRole(rolesForCurrentLevel.find((r) => r.name === e.target.value) ?? null)
                  }
                  sx={{ borderRadius: 2 }}
                >
                  {rolesForCurrentLevel.map((role) => (
                    <MenuItem key={role.name} value={role.name}>
                      {roleDisplayLabel(role)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              {rolesForCurrentLevel.length === 0 && (
                <Alert severity="warning" sx={{ borderRadius: 2 }}>
                  نقشی برای سطح «{organLevel === 'province' ? 'استان' : 'منطقه'}» در IAM یافت نشد. در IAM نقش‌های
                  کارورزی با پسوند @IR2O2O(3) برای استان یا @IR2O2O(4) برای منطقه تعریف کنید (یا نقش اختصاصی
                  با مسیر @{currentOrgan?.path}).
                </Alert>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            justifyContent: 'space-between',
            direction: 'rtl',
            gap: 1,
            bgcolor: 'background.paper',
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Button onClick={resetDialog} color="inherit" sx={{ fontWeight: 600 }}>
            انصراف
          </Button>
          <Stack direction="row" spacing={1.5}>
            {assignStep === 2 && (
              <Button onClick={() => setAssignStep(1)} variant="outlined" sx={{ borderRadius: 2, fontWeight: 600 }}>
                مرحله قبل
              </Button>
            )}
            {assignStep === 1 ? (
              <Button
                variant="contained"
                disabled={!selectedPerson}
                onClick={() => setAssignStep(2)}
                sx={{ borderRadius: 2, px: 3, fontWeight: 700, boxShadow: 'none' }}
              >
                مرحله بعد
              </Button>
            ) : (
              <Button
                variant="contained"
                disabled={assigning || !selectedRole || !selectedPerson}
                onClick={() => void assignRole()}
                startIcon={assigning ? <CircularProgress size={20} color="inherit" /> : <CheckCircleIcon />}
                sx={{ borderRadius: 2, px: 3, fontWeight: 700, boxShadow: 'none', minWidth: assigning ? 120 : undefined }}
              >
                {assigning ? 'در حال ثبت…' : 'ثبت نقش'}
              </Button>
            )}
          </Stack>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
