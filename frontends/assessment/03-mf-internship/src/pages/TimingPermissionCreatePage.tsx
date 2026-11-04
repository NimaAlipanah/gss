import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormHelperText,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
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
import AddIcon from '@mui/icons-material/Add';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { useAuth } from '../context/AuthContext';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../../utils/internshipModuleAccess';
import { getCase, saveCase, type PermissionItem } from '../api/internship';
import {
  clearSchoolCapacityCache,
  fetchSchoolCapacity,
  SIDA_SCHOOL_MAJORS_EMPTY_FOR_GRADES_11_12_FA,
  SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA,
} from '../api/schoolCapacity';
import {
  DEFAULT_COURSE_HOURS,
  GRADE_OPTIONS,
  LOCATION_LABELS,
  LOCATION_SCOPES,
  Option,
  PERIOD_LABELS,
  PERIOD_TYPES,
  STUDENT_GENDER_OPTIONS,
} from '../constants';
import { loadSidaMajorLabels, setSidaMajorLabelsCache, sidaMajorLabel } from '../data/sidaMajorLabels';

const MAX_ITEMS = 10;
const TITLE_LIMITS = { min: 8, max: 120 };
const DESCRIPTION_LIMITS = { min: 30, max: 500 };
const DATE_RE = /^\d{4}\/\d{2}\/\d{2}$/;

interface ItemForm {
  id: string;
  periodType: string;
  locationScope: string;
  academicYear: string;
  majorBranch: string;
  grade: string;
  major: string;
  studentGender: string;
  planTitle: string;
  description: string;
  startDate: string;
  endDate: string;
  courseHours: string;
}

type DraftItem = PermissionItem & { managerContext?: Record<string, unknown> };

function currentAcademicYearLabel(): string {
  // تقریب سال جلالی بدون وابستگی تقویمی (پایلوت). قابل ویرایش نیست؛ صرفاً نمایشی.
  const jy = new Date().getFullYear() - 621;
  return `${jy}-${jy + 1}`;
}

function emptyForm(academicYear: string): ItemForm {
  return {
    id: '',
    periodType: '',
    locationScope: '',
    academicYear,
    majorBranch: '',
    grade: '',
    major: '',
    studentGender: '',
    planTitle: '',
    description: '',
    startDate: '',
    endDate: '',
    courseHours: '',
  };
}

function approvalMode(periodType: string, locationScope: string): 'direct' | 'approval' {
  return periodType === 'summer' && locationScope === 'outside_school' ? 'direct' : 'approval';
}

function displayMajorLabel(major: string): string {
  const m = String(major || '').trim();
  return /^\d+$/.test(m) ? sidaMajorLabel(m) : m;
}

const TABLE_TITLE_MAX_LEN = 40;

function truncateForTableCell(text: string, maxLen = TABLE_TITLE_MAX_LEN) {
  const s = text.trim();
  if (!s) return { display: '—', full: '', truncated: false };
  if (s.length <= maxLen) return { display: s, full: s, truncated: false };
  return { display: `${s.slice(0, maxLen)}…`, full: s, truncated: true };
}

function buildItemTitle(item: ItemForm): string {
  const t = item.planTitle.trim();
  if (t) return t;
  const period = PERIOD_LABELS[item.periodType] || '';
  return [
    displayMajorLabel(item.major) || 'رشته نامشخص',
    item.grade ? `پایه ${item.grade}` : '',
    period,
  ]
    .filter(Boolean)
    .join(' - ');
}

/** کارت‌های انتخابی رادیویی (شیوه اجرای دوره / محل اجرا). */
function ChoiceCards({
  value,
  options,
  onChange,
  hints,
}: {
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  hints?: Record<string, string>;
}) {
  return (
    <Grid container spacing={1.5}>
      {options.map((opt) => {
        const checked = value === opt.value;
        return (
          <Grid item xs={12} md={6} key={opt.value}>
            <Paper
              variant="outlined"
              onClick={() => onChange(opt.value)}
              sx={{
                p: 1.5,
                cursor: 'pointer',
                display: 'flex',
                gap: 1,
                alignItems: 'flex-start',
                borderColor: checked ? 'primary.main' : 'divider',
                bgcolor: checked ? 'primary.50' : 'background.paper',
                transition: 'all .15s',
              }}
            >
              <Radio checked={checked} size="small" sx={{ p: 0.5 }} />
              <Box>
                <Typography variant="body2" fontWeight={700}>
                  {opt.label}
                </Typography>
                {hints?.[opt.value] && (
                  <Typography variant="caption" color="text.secondary">
                    {hints[opt.value]}
                  </Typography>
                )}
              </Box>
            </Paper>
          </Grid>
        );
      })}
    </Grid>
  );
}

export function TimingPermissionCreatePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, activeRole } = useAuth();
  const { canWrite } = useInternshipModuleAccess();
  const canEditPermits = canWrite('timing_permission');
  const [searchParams] = useSearchParams();
  const editingCaseId = searchParams.get('caseId') || '';

  const academicYear = useMemo(currentAcademicYearLabel, []);

  // زمینهٔ مدیر — بدون اتصال org در پایلوت، قابل ویرایش است.
  const [managerName, setManagerName] = useState(user?.displayName || '');
  const [school, setSchool] = useState('');
  const [region, setRegion] = useState('');
  const [province, setProvince] = useState('');

  const [caseTitle, setCaseTitle] = useState('');
  const [caseDescription, setCaseDescription] = useState('');
  const [items, setItems] = useState<ItemForm[]>([]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<ItemForm>(emptyForm(academicYear));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editingItemId, setEditingItemId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);

  // بارگذاری پیش‌نویس برای ویرایش
  const draftQuery = useQuery({
    queryKey: ['internship', 'case', editingCaseId],
    queryFn: () => getCase(editingCaseId),
    enabled: !!editingCaseId,
  });

  // پر کردن state از پیش‌نویس بارگذاری‌شده (یک‌بار)
  const [hydrated, setHydrated] = useState(false);
  if (editingCaseId && draftQuery.data && !hydrated) {
    const c = draftQuery.data;
    setManagerName(c.manager_name || managerName);
    setSchool(c.school || '');
    setRegion(c.region || '');
    setProvince(c.province || '');
    setCaseTitle(c.case_title || '');
    setCaseDescription(c.case_description || '');
    setItems(
      (c.items || []).map((it: DraftItem) => ({
        id: String(it.id),
        periodType: String(it.periodType || ''),
        locationScope: String(it.locationScope || ''),
        academicYear,
        majorBranch: String(it.majorBranch || ''),
        grade: it.grade ? String(it.grade) : '',
        major: String(it.major || ''),
        studentGender: String((it as DraftItem).studentGender || ''),
        planTitle: String(it.operationalPlan?.title || ''),
        description: String(it.operationalPlan?.description || ''),
        startDate: String(it.operationalPlan?.startDate || ''),
        endDate: String(it.operationalPlan?.endDate || ''),
        courseHours: it.courseHours ? String(it.courseHours) : '',
      })),
    );
    setHydrated(true);
  }

  const capacityQuery = useQuery({
    queryKey: ['internship', 'school-capacity', activeRole, academicYear],
    queryFn: async () => {
      const data = await fetchSchoolCapacity({
        periodType: form.periodType,
        academicYear,
        schoolScope: activeRole ?? undefined,
      });
      if (data.majorLabels) setSidaMajorLabelsCache(data.majorLabels);
      return data;
    },
    enabled: dialogOpen && !!form.periodType,
  });

  const sidaMajorsByGrade = useMemo(() => {
    const mbg = capacityQuery.data?.majorsByGrade;
    if (!mbg || typeof mbg !== 'object') return null;
    const hasOptions = Object.keys(mbg).some(
      (k) => Array.isArray(mbg[k]) && (mbg[k]?.length ?? 0) > 0,
    );
    return hasOptions ? mbg : null;
  }, [capacityQuery.data?.majorsByGrade]);

  const majorOptions = useMemo<Option[]>(() => {
    if (!form.grade || !sidaMajorsByGrade) return [];
    const list = sidaMajorsByGrade[form.grade] || [];
    return list.map((row) => ({
      value: row.majorId,
      label: `${sidaMajorLabel(row.majorId)}${row.capacity != null ? ` — ظرفیت ${row.capacity}` : ''} — ${DEFAULT_COURSE_HOURS} ساعت`,
    }));
  }, [form.grade, sidaMajorsByGrade]);

  const selectedMajorCode = /^\d+$/.test(form.major.trim()) ? form.major.trim() : '';
  const isDirect = approvalMode(form.periodType, form.locationScope) === 'direct';
  const descriptionRequired = !isDirect;

  const setField = (field: keyof ItemForm, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'grade') {
        next.major = '';
        next.courseHours = '';
        next.majorBranch = '';
      }
      if (field === 'major') {
        next.courseHours = value ? String(DEFAULT_COURSE_HOURS) : '';
        next.majorBranch = '';
      }
      if (field === 'periodType') {
        next.grade = '';
        next.major = '';
        next.courseHours = '';
        next.majorBranch = '';
      }
      if (
        field === 'startDate' &&
        DATE_RE.test(value) &&
        DATE_RE.test(next.endDate) &&
        next.endDate < value
      ) {
        next.endDate = '';
      }
      return next;
    });
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const n = { ...prev };
      delete n[field];
      return n;
    });
  };

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    const title = form.planTitle.trim();
    const desc = form.description.trim();
    if (!form.periodType) e.periodType = 'شیوه اجرای دوره را انتخاب کنید.';
    if (!form.locationScope) e.locationScope = 'محل اجرا را انتخاب کنید.';
    if (!sidaMajorsByGrade && !capacityQuery.isLoading) {
      e.grade = capacityQuery.isError
        ? SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA
        : SIDA_SCHOOL_MAJORS_EMPTY_FOR_GRADES_11_12_FA;
    }
    if (!form.grade) e.grade = 'پایه را انتخاب کنید.';
    if (!form.major) e.major = 'رشته را انتخاب کنید.';
    if (!form.studentGender) e.studentGender = 'جنسیت مشمولین را انتخاب کنید.';
    if (!title) e.planTitle = 'عنوان برنامه عملیاتی الزامی است.';
    else if (title.length < TITLE_LIMITS.min) e.planTitle = `حداقل ${TITLE_LIMITS.min} کاراکتر.`;
    if (!form.courseHours) e.courseHours = 'ساعت دوره مشخص نیست.';
    if (!form.startDate.trim()) e.startDate = 'تاریخ شروع الزامی است.';
    else if (!DATE_RE.test(form.startDate.trim())) e.startDate = 'فرمت باید مانند 1404/01/01 باشد.';
    if (!form.endDate.trim()) e.endDate = 'تاریخ پایان الزامی است.';
    else if (!DATE_RE.test(form.endDate.trim())) e.endDate = 'فرمت باید مانند 1404/06/31 باشد.';
    if (
      DATE_RE.test(form.startDate.trim()) &&
      DATE_RE.test(form.endDate.trim()) &&
      form.endDate.trim() < form.startDate.trim()
    ) {
      e.endDate = 'تاریخ پایان باید بعد از تاریخ شروع باشد.';
    }
    if (descriptionRequired && !desc) e.description = 'توضیحات برنامه عملیاتی الزامی است.';
    else if (descriptionRequired && desc.length < DESCRIPTION_LIMITS.min)
      e.description = `حداقل ${DESCRIPTION_LIMITS.min} کاراکتر.`;
    return e;
  };

  const openNewItem = () => {
    if (items.length >= MAX_ITEMS) {
      setFeedback({ type: 'error', msg: `حداکثر ${MAX_ITEMS} مجوز در هر پرونده مجاز است.` });
      return;
    }
    setEditingItemId('');
    setForm(emptyForm(academicYear));
    setErrors({});
    setDialogOpen(true);
  };

  const openEditItem = (it: ItemForm) => {
    setEditingItemId(it.id);
    setForm({ ...it });
    setErrors({});
    setDialogOpen(true);
  };

  const saveItem = () => {
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    const item: ItemForm = { ...form, id: editingItemId || `item_${Date.now()}` };
    setItems((prev) =>
      editingItemId ? prev.map((p) => (p.id === editingItemId ? item : p)) : [...prev, item],
    );
    setDialogOpen(false);
  };

  const removeItem = (id: string) => setItems((prev) => prev.filter((p) => p.id !== id));

  const buildPayload = (submitMode: 'submit' | 'draft') => ({
    id: editingCaseId || undefined,
    submitMode,
    managerName,
    school,
    region,
    province,
    academicYear,
    caseTitle: caseTitle.trim(),
    caseDescription: caseDescription.trim(),
    items: items.map((it) => ({
      id: it.id,
      title: buildItemTitle(it),
      state: 'draft_stage_1',
      currentStage: 1,
      isLocked: false,
      periodType: it.periodType,
      locationScope: it.locationScope,
      academicYear,
      majorBranch: it.majorBranch,
      grade: it.grade,
      major: it.major,
      studentGender: it.studentGender,
      courseHours: Number(it.courseHours) || 0,
      region,
      province,
      operationalPlan: {
        title: it.planTitle.trim(),
        description: it.description.trim(),
        startDate: it.startDate.trim(),
        endDate: it.endDate.trim(),
        totalHours: Number(it.courseHours) || 0,
      },
    })),
  });

  const mutation = useMutation({
    mutationFn: (mode: 'submit' | 'draft') => saveCase(buildPayload(mode)),
    onSuccess: (_data, mode) => {
      void qc.invalidateQueries({ queryKey: ['internship', 'my-cases'] });
      setFeedback({
        type: 'success',
        msg: mode === 'submit' ? 'پرونده با موفقیت ارسال شد.' : 'پیش‌نویس ذخیره شد.',
      });
      navigate('/timing-permission');
    },
    onError: (err: unknown) => {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : 'خطا در ثبت پرونده' });
    },
  });

  const submitCase = () => {
    if (!canEditPermits) {
      setFeedback({ type: 'error', msg: MODULE_ACCESS_READ_ONLY_MESSAGE_FA });
      return;
    }
    if (!items.length) {
      setFeedback({ type: 'error', msg: 'پرونده خالی است؛ ابتدا حداقل یک مجوز اضافه کنید.' });
      return;
    }
    if (caseTitle.trim().length < 5) {
      setFeedback({ type: 'error', msg: 'عنوان پرونده باید حداقل ۵ کاراکتر باشد.' });
      return;
    }
    if (caseDescription.trim().length < 10) {
      setFeedback({ type: 'error', msg: 'توضیحات پرونده باید حداقل ۱۰ کاراکتر باشد.' });
      return;
    }
    mutation.mutate('submit');
  };

  const saveDraft = () => {
    if (!canEditPermits) {
      setFeedback({ type: 'error', msg: MODULE_ACCESS_READ_ONLY_MESSAGE_FA });
      return;
    }
    if (!items.length) {
      setFeedback({ type: 'error', msg: 'برای ذخیرهٔ پیش‌نویس ابتدا حداقل یک مجوز اضافه کنید.' });
      return;
    }
    mutation.mutate('draft');
  };

  const planTitleLen = form.planTitle.trim().length;
  const descLen = form.description.trim().length;

  if (editingCaseId && draftQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!canEditPermits && !editingCaseId) {
    return (
      <Box sx={{ maxWidth: 720, mx: 'auto' }}>
        <Button
          startIcon={<ArrowForwardIcon />}
          onClick={() => navigate('/timing-permission')}
          sx={{ mb: 1.5 }}
        >
          بازگشت
        </Button>
        <Alert severity="warning">{MODULE_ACCESS_READ_ONLY_MESSAGE_FA}</Alert>
      </Box>
    );
  }

  const formReadOnly = !canEditPermits;

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <Button
        startIcon={<ArrowForwardIcon />}
        onClick={() => navigate('/timing-permission')}
        sx={{ mb: 1.5 }}
      >
        بازگشت
      </Button>

      <Typography variant="h5" fontWeight={700}>
        {editingCaseId ? 'ویرایش پرونده مجوز' : 'ایجاد پرونده مجوز'}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        برای مدرسه خود پرونده مجوز دورهٔ کارورزی/کارآموزی ایجاد کنید، برای هر آیتم مشخصات دقیق ثبت
        کنید و سپس کل پرونده را یک‌جا ارسال کنید.
      </Typography>

      {feedback && (
        <Alert severity={feedback.type} sx={{ mb: 2 }} onClose={() => setFeedback(null)}>
          {feedback.msg}
        </Alert>
      )}

      {formReadOnly ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {MODULE_ACCESS_READ_ONLY_MESSAGE_FA}
        </Alert>
      ) : null}

      <Box sx={{ pointerEvents: formReadOnly ? 'none' : undefined, opacity: formReadOnly ? 0.85 : 1 }}>
      {/* زمینهٔ مدیر */}
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
            مشخصات مدیر و مدرسه
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                size="small"
                label="مدیر ثبت‌کننده"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                size="small"
                label="مدرسه"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                size="small"
                label="استان"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                size="small"
                label="منطقه"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* عنوان و توضیحات پرونده */}
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Stack spacing={2}>
            <TextField
              fullWidth
              size="small"
              label="عنوان پرونده"
              placeholder="مثال: پرونده مجوز کارآموزی پایه یازدهم"
              value={caseTitle}
              onChange={(e) => setCaseTitle(e.target.value.slice(0, 120))}
            />
            <TextField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="توضیحات پرونده"
              placeholder="شرح کلی پرونده و نکات مهم همهٔ مجوزها"
              value={caseDescription}
              onChange={(e) => setCaseDescription(e.target.value.slice(0, 500))}
            />
          </Stack>
        </CardContent>
      </Card>

      {/* جدول آیتم‌ها */}
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1.5 }}
          >
            <Typography variant="subtitle2" fontWeight={700}>
              مجوزهای پرونده
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {items.length} از {MAX_ITEMS}
            </Typography>
          </Stack>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>ردیف</TableCell>
                  <TableCell sx={{ maxWidth: 168, width: 168 }}>عنوان برنامه</TableCell>
                  <TableCell>شیوه اجرای دوره</TableCell>
                  <TableCell>محل اجرا</TableCell>
                  <TableCell>رشته / پایه</TableCell>
                  <TableCell>زمان‌بندی</TableCell>
                  <TableCell>ساعت</TableCell>
                  <TableCell>مسیر تأیید</TableCell>
                  <TableCell align="center">عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ color: 'text.secondary', py: 4 }}>
                      هنوز مجوزی به پرونده اضافه نشده است.
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((it, idx) => {
                    const direct = approvalMode(it.periodType, it.locationScope) === 'direct';
                    const itemTitle = buildItemTitle(it);
                    const itemTitleClip = truncateForTableCell(itemTitle);
                    return (
                      <TableRow key={it.id} hover>
                        <TableCell>{idx + 1}</TableCell>
                        <TableCell
                          sx={{
                            maxWidth: 168,
                            width: 168,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {itemTitleClip.truncated ? (
                            <Tooltip title={itemTitleClip.full} placement="top" arrow>
                              <Typography
                                component="span"
                                variant="body2"
                                fontWeight={600}
                                sx={{
                                  display: 'block',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  cursor: 'help',
                                }}
                              >
                                {itemTitleClip.display}
                              </Typography>
                            </Tooltip>
                          ) : (
                            itemTitleClip.display
                          )}
                        </TableCell>
                        <TableCell>{PERIOD_LABELS[it.periodType] || '—'}</TableCell>
                        <TableCell>{LOCATION_LABELS[it.locationScope] || '—'}</TableCell>
                        <TableCell>
                          {`${displayMajorLabel(it.major) || '—'} / ${
                            it.grade ? `پایه ${it.grade}` : '—'
                          }`}
                        </TableCell>
                        <TableCell>
                          {it.startDate && it.endDate ? `${it.startDate} تا ${it.endDate}` : '—'}
                        </TableCell>
                        <TableCell>{it.courseHours ? `${it.courseHours} ساعت` : '—'}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={direct ? 'ثبت مستقیم' : 'نیازمند تأیید'}
                            color={direct ? 'success' : 'warning'}
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Tooltip title="ویرایش">
                            <IconButton size="small" color="primary" onClick={() => openEditItem(it)}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="حذف">
                            <IconButton size="small" color="error" onClick={() => removeItem(it.id)}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openNewItem}>
              افزودن مجوز
            </Button>
          </Box>
        </CardContent>
      </Card>
      </Box>

      {!formReadOnly ? (
      <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
        <Button
          variant="contained"
          color="success"
          disabled={mutation.isPending}
          onClick={submitCase}
        >
          ارسال پرونده
        </Button>
        <Button variant="outlined" disabled={mutation.isPending} onClick={saveDraft}>
          ذخیره پیش‌نویس
        </Button>
        <Button color="inherit" onClick={() => navigate('/timing-permission')}>
          انصراف
        </Button>
      </Stack>
      ) : (
        <Button color="inherit" onClick={() => navigate('/timing-permission')}>
          بازگشت به فهرست
        </Button>
      )}

      {/* مودال فرم آیتم */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingItemId ? 'ویرایش درخواست مجوز دوره' : 'فرم درخواست مجوز دوره کارآموزی'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            <Alert severity={isDirect ? 'success' : 'warning'} icon={false}>
              <Typography variant="body2" fontWeight={700}>
                {isDirect ? 'ثبت مستقیم بدون تأیید بالادستی' : 'نیازمند تأیید سطوح بالاتر'}
              </Typography>
              <Typography variant="caption">
                {isDirect
                  ? 'مجوزهای تابستانی خارج از هنرستان مستقیماً ثبت می‌شوند و به کارتابل منطقه/استان/ستاد ارسال نمی‌شوند.'
                  : 'این درخواست پس از ثبت برای بررسی کارشناس منطقه، استان و سپس ستاد ارسال می‌شود.'}
              </Typography>
            </Alert>

            <Box>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                شیوه اجرای دوره
              </Typography>
              <ChoiceCards
                value={form.periodType}
                options={PERIOD_TYPES}
                onChange={(v) => setField('periodType', v)}
                hints={{
                  during_year: 'برای اجرای دوره در بازهٔ آموزشی سال تحصیلی.',
                  summer: 'برای دوره‌های تابستانی و برنامه‌های فشرده.',
                }}
              />
              {errors.periodType && (
                <FormHelperText error>{errors.periodType}</FormHelperText>
              )}
            </Box>

            <Box>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                محل اجرا
              </Typography>
              <ChoiceCards
                value={form.locationScope}
                options={LOCATION_SCOPES}
                onChange={(v) => setField('locationScope', v)}
                hints={{
                  inside_school: 'برگزاری داخل فضای هنرستان و کارگاه‌های مدرسه.',
                  outside_school: 'اجرای برنامه در کارگاه یا مرکز بیرون از هنرستان.',
                }}
              />
              {errors.locationScope && (
                <FormHelperText error>{errors.locationScope}</FormHelperText>
              )}
            </Box>

            <Divider textAlign="right">اطلاعات پایهٔ دوره</Divider>

            {form.periodType && (
              <Alert
                severity={capacityQuery.isError ? 'error' : 'info'}
                sx={{ mb: 1 }}
                action={
                  capacityQuery.isError && !capacityQuery.isLoading ? (
                    <Button
                      color="inherit"
                      size="small"
                      onClick={() => {
                        clearSchoolCapacityCache();
                        void capacityQuery.refetch();
                      }}
                    >
                      تلاش مجدد
                    </Button>
                  ) : undefined
                }
              >
                {capacityQuery.isLoading
                  ? 'در حال دریافت رشته‌های مدرسه از سیدا…'
                  : capacityQuery.isError
                    ? SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA
                    : !sidaMajorsByGrade
                      ? SIDA_SCHOOL_MAJORS_EMPTY_FOR_GRADES_11_12_FA
                      : 'ابتدا پایه را انتخاب کنید؛ سپس رشته‌های همان پایه قابل انتخاب است.'}
              </Alert>
            )}

            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="سال تحصیلی"
                  value={form.academicYear}
                  InputProps={{ readOnly: true }}
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <FormControl
                  fullWidth
                  size="small"
                  error={!!errors.grade}
                  disabled={!form.periodType || capacityQuery.isLoading || !sidaMajorsByGrade}
                >
                  <InputLabel>پایه</InputLabel>
                  <Select
                    label="پایه"
                    value={form.grade}
                    onChange={(e) => setField('grade', e.target.value)}
                  >
                    <MenuItem value="">
                      <em>
                        {!form.periodType
                          ? 'ابتدا شیوه اجرای دوره را انتخاب کنید'
                          : capacityQuery.isLoading
                            ? 'در حال بارگذاری…'
                            : 'انتخاب کنید'}
                      </em>
                    </MenuItem>
                    {GRADE_OPTIONS.map((g) => (
                      <MenuItem key={g.value} value={g.value}>
                        {g.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.grade && <FormHelperText>{errors.grade}</FormHelperText>}
                </FormControl>
              </Grid>
              <Grid item xs={12} md={4}>
                <FormControl
                  fullWidth
                  size="small"
                  error={!!errors.major}
                  disabled={!form.grade || capacityQuery.isLoading || !sidaMajorsByGrade}
                >
                  <InputLabel>رشته</InputLabel>
                  <Select
                    label="رشته"
                    value={form.major}
                    onChange={(e) => setField('major', e.target.value)}
                  >
                    <MenuItem value="">
                      <em>
                        {form.grade
                          ? majorOptions.length
                            ? 'انتخاب کنید'
                            : 'برای این پایه رشته‌ای ثبت نشده'
                          : 'ابتدا پایه را انتخاب کنید'}
                      </em>
                    </MenuItem>
                    {majorOptions.map((m) => (
                      <MenuItem key={m.value} value={m.value}>
                        {m.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.major && <FormHelperText>{errors.major}</FormHelperText>}
                </FormControl>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="کد رشته (majorId)"
                  value={selectedMajorCode}
                  placeholder="با انتخاب رشته نمایش داده می‌شود"
                  InputProps={{ readOnly: true }}
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <FormControl fullWidth size="small" error={!!errors.studentGender}>
                  <InputLabel>جنسیت مشمولین</InputLabel>
                  <Select
                    label="جنسیت مشمولین"
                    value={form.studentGender}
                    onChange={(e) => setField('studentGender', e.target.value)}
                  >
                    <MenuItem value="">
                      <em>انتخاب کنید</em>
                    </MenuItem>
                    {STUDENT_GENDER_OPTIONS.map((g) => (
                      <MenuItem key={g.value} value={g.value}>
                        {g.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.studentGender ? <FormHelperText>{errors.studentGender}</FormHelperText> : null}
                </FormControl>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="ساعت دوره"
                  value={form.courseHours ? `${form.courseHours} ساعت` : ''}
                  placeholder="با انتخاب رشته پر می‌شود"
                  InputProps={{ readOnly: true }}
                  error={!!errors.courseHours}
                  helperText={errors.courseHours}
                />
              </Grid>
            </Grid>

            <Divider textAlign="right">زمان‌بندی دوره</Divider>

            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="تاریخ شروع"
                  placeholder="1404/01/01"
                  value={form.startDate}
                  onChange={(e) => setField('startDate', e.target.value)}
                  error={!!errors.startDate}
                  helperText={errors.startDate || 'فرمت مجاز: 1404/01/01'}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="تاریخ پایان"
                  placeholder="1404/06/31"
                  value={form.endDate}
                  onChange={(e) => setField('endDate', e.target.value)}
                  error={!!errors.endDate}
                  helperText={errors.endDate || 'باید بعد از تاریخ شروع باشد.'}
                />
              </Grid>
            </Grid>

            <Divider textAlign="right">
              {`توضیحات برنامه عملیاتی ${descriptionRequired ? '(اجباری)' : '(اختیاری)'}`}
            </Divider>

            <TextField
              fullWidth
              size="small"
              label="عنوان برنامه عملیاتی"
              placeholder="مثال: برنامهٔ اجرایی دورهٔ کارآموزی رشتهٔ شبکه برای پایه یازدهم"
              value={form.planTitle}
              onChange={(e) => setField('planTitle', e.target.value.slice(0, TITLE_LIMITS.max))}
              error={!!errors.planTitle}
              helperText={errors.planTitle || `${planTitleLen} / ${TITLE_LIMITS.max} کاراکتر`}
            />
            <TextField
              fullWidth
              size="small"
              multiline
              minRows={4}
              label="شرح برنامه عملیاتی"
              placeholder="نحوهٔ اجرا، ظرفیت کارگاه، برنامهٔ نظارت و خروجی‌های مورد انتظار..."
              value={form.description}
              onChange={(e) =>
                setField('description', e.target.value.slice(0, DESCRIPTION_LIMITS.max))
              }
              error={!!errors.description}
              helperText={
                errors.description ||
                `${descLen} / ${DESCRIPTION_LIMITS.max} کاراکتر${
                  descriptionRequired ? ` (حداقل ${DESCRIPTION_LIMITS.min})` : ''
                }`
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setDialogOpen(false)}>
            انصراف
          </Button>
          <Button variant="contained" onClick={saveItem}>
            {editingItemId ? 'ذخیرهٔ تغییرات' : 'افزودن به پرونده'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
