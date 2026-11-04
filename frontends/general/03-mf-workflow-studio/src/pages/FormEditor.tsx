// Form Editor - Updated for LTR JSON display
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { workflowHref } from '../utils/workflowBase';
import {
  Box,
  Typography,
  Paper,
  Button,
  TextField,
  IconButton,
  CircularProgress,
  Alert,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  Tooltip,
  Tabs,
  Tab,
  alpha,
  useTheme,
  Stack,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  ExpandMore as ExpandMoreIcon,
  DragIndicator as DragIcon,
  Save as SaveIcon,
  Code as CodeIcon,
  ContentCopy as CopyIcon,
  Lock as LockIcon,
  Star as StarIcon,
  TextFields as TextFieldsIcon,
  Numbers as NumbersIcon,
  ToggleOn as ToggleIcon,
  FormatListBulleted as ListIcon,
  DateRange as DateIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  AttachFile as FileIcon,
  Notes as NotesIcon,
  RadioButtonChecked as RadioIcon,
  CheckBox as CheckboxIcon,
  Link as LinkIcon,
  AccessTime as TimeIcon,
  Tune as TuneIcon,
  Rule as RuleIcon,
  AccountTree as DependencyIcon,
  ViewModule as GridViewIcon,
  SettingsOutlined as SettingsIcon,
  TableChart as TableIcon,
  Visibility as PreviewIcon,
  Category as CategoryIcon,
  Info as InfoIcon,
  Label as LabelIcon,
  Help as HelpIcon,
  ViewStream as VerticalIcon,
  ViewWeek as HorizontalIcon,
  TipsAndUpdates as TipsIcon,
} from '@mui/icons-material';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { formSpecsApi, FormSpec, FormSpecField, FormSpecSection } from '../api';
import { preRegistrationWizardPreviewHint } from '../utils/preRegistrationWizardPreviewHint';
import { DynamicFormRenderer, FormSpec as SharedFormSpec } from '@medu/shared-ui';
import { getFormScoringSpecBlockFromExtensions } from '@integrated-systems/form-scoring-core';
import { FormScoringCriteriaEditor } from '../components/form-scoring/FormScoringCriteriaEditor';
import { StudentPortraitExtensionEditor } from '../components/form-spec/StudentPortraitExtensionEditor';
import { StudentPortraitExtensionPreviewPanel } from '../components/form-spec/StudentPortraitExtensionPreviewPanel';
import { ShahedEthicalCharterExtensionEditor } from '../components/form-spec/ShahedEthicalCharterExtensionEditor';
import { resolveFlowWizardBodyMode } from '../utils/flowWizardBodyMode';
import { normalizeFormSectionsForExtensionRefPreview } from '../utils/normalizeFormSectionsForExtensionRefPreview';

// ============================================================
// Types
// ============================================================

/** شکل پیش‌نمایش بلوک امتیاز در extensions (`formScoring` یا `shahedScoring` قدیمی) */
type FormScoringExtensionPreview = {
  schemaVersion: number;
  referenceImages?: Array<{ src: string; alt?: string; captionFa?: string }>;
  criteria?: Array<{
    id: string;
    sectionId: string;
    labelFa: string;
    pointsPerUnit: number;
    maxUnits?: number;
    maxLinePoints?: number;
    documentRequired?: boolean;
    attachmentMaxBytes?: number;
  }>;
  capGroups?: Array<{ id: string; criterionIds: string[]; maxTotal: number }>;
};

function safeJsonParse(input: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(input || '{}') };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'خطای نامعلوم' };
  }
}

function readFormScoringExtensionPreview(ext: unknown): FormScoringExtensionPreview | null {
  if (!ext || typeof ext !== 'object') return null;
  const block = getFormScoringSpecBlockFromExtensions(ext);
  if (!block || typeof block !== 'object') return null;
  const schemaVersion = Number((block as Record<string, unknown>).schemaVersion);
  if (!Number.isFinite(schemaVersion)) return null;
  return block as FormScoringExtensionPreview;
}

function FormScoringExtensionPreviewPanel({ ext }: { ext: FormScoringExtensionPreview }) {
  const images = Array.isArray(ext.referenceImages) ? ext.referenceImages : [];
  const criteria = Array.isArray(ext.criteria) ? ext.criteria : [];
  const capGroups = Array.isArray(ext.capGroups) ? ext.capGroups : [];
  const bySection = new Map<string, typeof criteria>();
  for (const c of criteria) {
    const list = bySection.get(c.sectionId) ?? [];
    list.push(c);
    bySection.set(c.sectionId, list);
  }
  const sectionIds = Array.from(bySection.keys());

  return (
    <Stack spacing={2} sx={{ direction: 'rtl' }}>
      <Alert severity="info">
        پیش‌نمایش بلوک امتیاز (<strong>extensions.formScoring</strong> یا <strong>shahedScoring</strong> قدیمی؛ بدون
        آپلود/استعلام واقعی).
      </Alert>

      {images.length > 0 ? (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Typography fontWeight={800} sx={{ mb: 1 }}>
            تصاویر راهنما
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
            {images.map((img) => {
              const src = `${import.meta.env.BASE_URL}${String(img.src || '').replace(/^\//, '')}`;
              return (
                <Box key={img.src} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                  <Box sx={{ aspectRatio: '16/10', bgcolor: 'action.hover' }}>
                    <img
                      src={src}
                      alt={img.alt || img.captionFa || 'تصویر'}
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </Box>
                  {img.captionFa ? (
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ p: 1 }}>
                      {img.captionFa}
                    </Typography>
                  ) : null}
                </Box>
              );
            })}
          </Box>
        </Paper>
      ) : null}

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Typography fontWeight={800} sx={{ mb: 1 }}>
          معیارها ({criteria.length})
        </Typography>
        {criteria.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            هنوز criteria تنظیم نشده است.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {sectionIds.map((sid) => {
              const list = bySection.get(sid) ?? [];
              return (
                <Box key={sid}>
                  <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 0.5 }}>
                    {sid}
                  </Typography>
                  <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                    {list.map((c, idx) => (
                      <Box
                        key={c.id}
                        sx={{
                          p: 1.25,
                          borderTop: idx === 0 ? 'none' : '1px solid',
                          borderColor: 'divider',
                          bgcolor: idx % 2 === 0 ? 'background.paper' : 'rgba(2,6,23,0.02)',
                        }}
                      >
                        <Typography fontWeight={800} sx={{ mb: 0.25, lineHeight: 1.7 }}>
                          {c.labelFa}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.7 }}>
                          id: {c.id} — ضریب: {c.pointsPerUnit}
                          {c.maxUnits != null ? ` — سقف مقدار ورودی: ${c.maxUnits}` : ''}
                          {c.maxLinePoints != null ? ` — سقف امتیاز ردیف: ${c.maxLinePoints}` : ''}
                          {c.documentRequired ? ' — نیازمند مدرک' : ''}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              );
            })}
          </Stack>
        )}
      </Paper>

      {capGroups.length > 0 ? (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Typography fontWeight={800} sx={{ mb: 1 }}>
            سقف‌های گروهی ({capGroups.length})
          </Typography>
          <Stack spacing={1}>
            {capGroups.map((g) => (
              <Box key={g.id} sx={{ p: 1.25, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                <Typography fontWeight={900}>{g.id}</Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  maxTotal: {g.maxTotal} — معیارها: {(g.criterionIds || []).join('، ') || '—'}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Paper>
      ) : null}
    </Stack>
  );
}

interface FormFieldExtended extends Omit<FormSpecField, 'inputMode' | 'layout' | 'size'> {
  id: string;
  description?: string;
  layout?: string;
  inputMode?: string;
  maxLength?: number;
  minLength?: number;
  min?: number;
  max?: number;
  step?: number;
  // Basic state properties
  required?: boolean;
  readonly?: boolean;
  hidden?: boolean;
  disabled?: boolean;
  defaultValue?: string | number | boolean;
  // Appearance properties
  size?: 'small' | 'medium' | 'large';
  textAlign?: 'left' | 'center' | 'right';
  autocomplete?: string;
  spellCheck?: boolean;
  autoCapitalize?: string;
  icon?: string;
  iconPosition?: 'start' | 'end';
  variant?: 'outlined' | 'filled' | 'standard';
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
  showButtons?: boolean;
  thousandSeparator?: boolean;
  persianDigits?: boolean;
  minRows?: number;
  maxRows?: number;
  resizable?: boolean;
  rows?: number;
  // Width
  width?: 'full' | 'half' | 'third' | 'quarter' | 'auto';
  // Options for select/radio/checkbox
  options?: Array<string | { value: string; label: string }>;
  /** API-driven options. When set, options load from gateway endpoint. */
  dataSource?: {
    endpoint: string;
    method?: 'GET' | 'POST';
    params?: Record<string, unknown>;
    valueKey?: string;
    labelKey?: string;
    responsePath?: string;
  };
  /** Where initial value comes from: context (key from host) or api (one-time fetch). */
  defaultValueSource?:
    | { type: 'context'; key: string }
    | { type: 'api'; endpoint: string; method?: 'GET' | 'POST'; params?: Record<string, unknown>; responsePath?: string };
  // Validation
  validation?: {
    pattern?: string;
    min?: number;
    max?: number;
    message?: string;
    rules?: Array<{ type: string; value?: unknown; message?: string }>;
  };
  // File upload
  accept?: string;
  maxSize?: number;
  multiple?: boolean;
  // Dependencies
  dependencies?: Array<{ when: Record<string, unknown>; then: Record<string, unknown> }>;
  // Additional text
  placeholder?: string;
  prefix?: string;
  suffix?: string;
  dir?: 'ltr' | 'rtl' | 'auto';
  // Index signature for additional properties
  [key: string]: unknown;
}

interface TableColumnConfig {
  id: string;
  label: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
  type?: 'label' | 'number' | 'text' | 'boolean' | 'select';
  editable?: boolean;
  min?: number;
  max?: number;
  step?: number;
  showButtons?: boolean;
  dependsOn?: string;
  /** For type 'select': list of options shown in the dropdown */
  options?: Array<{ label: string; value: string | number | boolean }>;
}

interface FormSectionExtended extends Omit<FormSpecSection, 'fields'> {
  id: string;
  type?: string;
  subtitle?: string;
  fields: FormFieldExtended[];
  tableColumns?: TableColumnConfig[];
  /** Used by space_table: row definitions (id, label, defaults, dependencies) */
  rows?: Array<{ id: string; label?: string; defaults?: Record<string, unknown>; dependencies?: unknown[] }>;
  /** Used by grouped_asset_tables: array of group configs with tableColumns and rows */
  groups?: Array<{ id: string; title?: string; tableColumns?: TableColumnConfig[]; rows?: unknown[] }>;
  /** equipment_table: validation message when existing + supply_loan + supply_purchase !== needed */
  rowSumValidation?: { message?: string };
}

interface FieldDialogState {
  open: boolean;
  sectionId: string;
  field: FormFieldExtended | null;
  activeTab: number;
}

interface SectionDialogState {
  open: boolean;
  section: FormSectionExtended | null;
}


interface ValidationRuleItem {
  type: string;
  value?: unknown;
  message?: string;
}

// ============================================================
// Constants
// ============================================================

const FIELD_TYPES = [
  { value: 'text', label: 'متن', icon: <TextFieldsIcon fontSize="small" /> },
  { value: 'number', label: 'عدد', icon: <NumbersIcon fontSize="small" /> },
  { value: 'boolean', label: 'بله/خیر', icon: <ToggleIcon fontSize="small" /> },
  { value: 'select', label: 'لیست', icon: <ListIcon fontSize="small" /> },
  { value: 'radio', label: 'رادیو', icon: <RadioIcon fontSize="small" /> },
  { value: 'checkbox', label: 'چک‌باکس', icon: <CheckboxIcon fontSize="small" /> },
  { value: 'textarea', label: 'متن بلند', icon: <NotesIcon fontSize="small" /> },
  { value: 'date', label: 'تاریخ', icon: <DateIcon fontSize="small" /> },
  { value: 'time', label: 'زمان', icon: <TimeIcon fontSize="small" /> },
  { value: 'email', label: 'ایمیل', icon: <EmailIcon fontSize="small" /> },
  { value: 'tel', label: 'تلفن', icon: <PhoneIcon fontSize="small" /> },
  { value: 'url', label: 'لینک', icon: <LinkIcon fontSize="small" /> },
  { value: 'file', label: 'فایل', icon: <FileIcon fontSize="small" /> },
  { value: 'equipment_row', label: 'ردیف جدول', icon: <TableIcon fontSize="small" /> },
];

const WIDTH_OPTIONS = [
  { value: 'full', label: 'کامل' },
  { value: 'half', label: 'نصف' },
  { value: 'third', label: '۱/۳' },
  { value: 'quarter', label: '۱/۴' },
];

const LAYOUT_OPTIONS = [
  { value: 'vertical', label: 'عمودی' },
  { value: 'horizontal', label: 'افقی' },
];

// Icon emoji mapping for preview
const ICON_EMOJI_MAP: Record<string, string> = {
  person: '👤',
  email: '📧',
  phone: '📞',
  location: '📍',
  calendar: '📅',
  time: '⏰',
  money: '💰',
  percent: '%',
  number: '🔢',
  text: '📝',
  link: '🔗',
  file: '📎',
  image: '🖼',
  search: '🔍',
  lock: '🔒',
  star: '⭐',
  tag: '🏷',
  code: '💻',
  building: '🏢',
  school: '🏫',
};

function getIconEmoji(icon: string | undefined): string {
  if (!icon) return '';
  return ICON_EMOJI_MAP[icon] || '';
}

// ============================================================
// Helper Functions
// ============================================================

const getFieldTypeInfo = (type: string) => {
  return FIELD_TYPES.find((t) => t.value === type) || { value: type, label: type, icon: <TextFieldsIcon fontSize="small" /> };
};

const getDefaultField = (): FormFieldExtended => ({
  id: '',
  type: 'text',
  label: '',
  required: false,
  readonly: false,
  disabled: false,
  hidden: false,
  placeholder: '',
  description: '',
  width: 'full',
  validation: {},
  dependencies: [],
});

const getDefaultTableColumns = (): TableColumnConfig[] => [
  { id: 'label', label: 'عنوان', width: '50%', align: 'right', type: 'label' },
  { id: 'col1', label: 'ستون ۱', width: '25%', align: 'center', type: 'number', editable: true, min: 0, max: 100, showButtons: true },
  { id: 'col2', label: 'ستون ۲', width: '25%', align: 'center', type: 'number', editable: true, min: 0, max: 100, showButtons: true },
];

const getDefaultSection = (): FormSectionExtended => ({
  id: '',
  title: '',
  description: '',
  fields: [],
  columns: 1,
  collapsible: false,
  tableColumns: undefined,
  defaultCollapsed: false,
});

const generateId = (label: string): string => {
  return label
    .toLowerCase()
    .replace(/[آ-ی]/g, (c) => {
      const map: Record<string, string> = {
        'ا': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch',
        'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'ژ': 'zh',
        'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a',
        'غ': 'gh', 'ف': 'f', 'ق': 'gh', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm',
        'ن': 'n', 'و': 'v', 'ه': 'h', 'ی': 'y',
      };
      return map[c] || c;
    })
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
};

// Extract validation values from rules array
const extractValidationFromRules = (validation: FormFieldExtended['validation']) => {
  if (!validation) return { min: undefined, max: undefined, pattern: undefined, message: undefined, rules: [] };
  
  const rules = validation.rules as ValidationRuleItem[] || [];
  let min: number | undefined;
  let max: number | undefined;
  let pattern: string | undefined;
  let message: string | undefined;

  rules.forEach((rule) => {
    if (rule.type === 'min' && rule.value !== undefined) min = Number(rule.value);
    if (rule.type === 'max' && rule.value !== undefined) max = Number(rule.value);
    if (rule.type === 'pattern' && rule.value !== undefined) pattern = String(rule.value);
    if (rule.message && !message) message = rule.message;
  });

  // Also check direct properties
  if (validation.min !== undefined) min = validation.min;
  if (validation.max !== undefined) max = validation.max;
  if (validation.pattern !== undefined) pattern = validation.pattern;
  if (validation.message !== undefined) message = validation.message;

  return { min, max, pattern, message, rules };
};

// ============================================================
// TabPanel Component
// ============================================================

function TabPanel({ children, value, index }: { children?: React.ReactNode; value: number; index: number }) {
  return <Box hidden={value !== index} sx={{ pt: 2 }}>{value === index && children}</Box>;
}

// ============================================================
// Sortable Field Item
// ============================================================

interface SortableFieldProps {
  field: FormFieldExtended;
  onEdit: () => void;
  onDelete: () => void;
  isReadOnly: boolean;
}

function SortableField({ field, onEdit, onDelete, isReadOnly }: SortableFieldProps) {
  const theme = useTheme();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id, disabled: isReadOnly });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Paper
      ref={setNodeRef}
      style={style}
      variant="outlined"
      sx={{
        p: 1.5,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        '&:hover': { bgcolor: 'action.hover' },
        cursor: isDragging ? 'grabbing' : 'default',
      }}
    >
      <Box
        {...attributes}
        {...listeners}
        sx={{ cursor: isReadOnly ? 'default' : 'grab', touchAction: 'none' }}
      >
        <DragIcon sx={{ color: isReadOnly ? 'text.disabled' : 'text.secondary', fontSize: 20, mt: 0.5 }} />
      </Box>
      <Box sx={{
        width: 32, height: 32, borderRadius: 1, flexShrink: 0,
        bgcolor: alpha(theme.palette.primary.main, 0.1),
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'primary.main',
      }}>
        {getFieldTypeInfo(field.type).icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <FieldInfo field={field} />
      </Box>
      {!isReadOnly && (
        <>
          <IconButton size="small" onClick={onEdit}>
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" color="error" onClick={onDelete}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </>
      )}
    </Paper>
  );
}

// ============================================================
// Sortable Table Row for equipment_table sections
// ============================================================

interface SortableTableRowEditorProps {
  field: FormFieldExtended;
  columns: TableColumnConfig[];
  gridTemplate: string;
  sectionType?: string;
  onEdit: () => void;
  onDelete: () => void;
  isReadOnly: boolean;
  /** When true, drag is disabled (e.g. space_table rows are editable only via section dialog but can reorder) */
  disableDrag?: boolean;
}

function SortableTableRowEditor({ 
  field, 
  columns, 
  gridTemplate, 
  sectionType,
  onEdit, 
  onDelete, 
  isReadOnly,
  disableDrag = false,
}: SortableTableRowEditorProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id, disabled: disableDrag });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Box
      ref={setNodeRef}
      style={style}
      sx={{
        display: 'grid',
        gridTemplateColumns: gridTemplate,
        alignItems: 'center',
        p: 1,
        borderRadius: 1,
        bgcolor: isDragging ? 'action.selected' : 'background.paper',
        border: '1px solid',
        borderColor: isDragging ? 'primary.main' : 'divider',
        '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
        cursor: isDragging ? 'grabbing' : 'pointer',
      }}
      onClick={() => !isReadOnly && onEdit()}
    >
      {columns.map((col, colIdx) => (
        <Box key={col.id} sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: col.align === 'center' ? 'center' : col.align === 'left' ? 'flex-start' : 'flex-end',
          gap: 0.5,
        }}>
          {colIdx === 0 && (
            <Box
              {...attributes}
              {...listeners}
              sx={{ 
                cursor: disableDrag ? 'default' : 'grab', 
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <DragIcon sx={{ fontSize: 16, color: disableDrag ? 'text.disabled' : 'text.secondary' }} />
            </Box>
          )}
          {col.type === 'label' ? (
            <>
              <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>{field.label}</Typography>
              {field.dependencies && field.dependencies.length > 0 && (
                <Chip label="شرطی" size="small" color="info" sx={{ height: 16, fontSize: 9 }} />
              )}
            </>
          ) : (
            <Typography variant="caption" color="text.secondary" sx={{ minWidth: 0 }}>
              {sectionType === 'space_table'
                ? '—'
                : `${col.showButtons !== false ? '+0-' : '0'}${col.dependsOn ? ` (← ${columns.find(c => c.id === col.dependsOn)?.label || col.dependsOn})` : ''}`}
            </Typography>
          )}
          {colIdx === columns.length - 1 && !isReadOnly && (
            <IconButton
              size="small"
              color="error"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              sx={{ ml: 0.5 }}
            >
              <DeleteIcon sx={{ fontSize: 14 }} />
            </IconButton>
          )}
        </Box>
      ))}
    </Box>
  );
}

// ============================================================
// Sortable Section Item
// ============================================================

interface SortableSectionProps {
  section: FormSectionExtended;
  expanded: boolean;
  onExpand: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddField: () => void;
  onEditField: (field: FormFieldExtended) => void;
  onDeleteField: (fieldId: string) => void;
  onReorderFields: (activeId: string, overId: string) => void;
  onShowJson: () => void;
  isReadOnly: boolean;
}

function SortableSection({
  section,
  expanded,
  onExpand,
  onEdit,
  onDelete,
  onAddField,
  onEditField,
  onDeleteField,
  onReorderFields,
  onShowJson,
  isReadOnly,
}: SortableSectionProps) {
  const fields = section.fields ?? [];
  // space_table uses rows (id, label, defaults); table/equipment_table use fields as rows
  const tableRows =
    section.type === 'space_table' && Array.isArray(section.rows) && section.rows.length > 0
      ? section.rows.map((r) => ({ id: r.id, label: r.label ?? r.id }))
      : fields;
  const isTableSection =
    section.type === 'equipment_table' || section.type === 'table' || section.type === 'space_table';
  const isGroupedAssetTables = section.type === 'grouped_asset_tables';
  const groupList = (section.groups ?? []) as Array<{ id: string; title?: string }>;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id, disabled: isReadOnly });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleFieldDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorderFields(String(active.id), String(over.id));
    }
  };

  return (
    <Accordion
      ref={setNodeRef}
      style={style}
      expanded={expanded}
      onChange={onExpand}
      sx={{ mb: 1, '&:before': { display: 'none' } }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', pr: 2 }}>
          <Box
            {...attributes}
            {...listeners}
            sx={{ cursor: isReadOnly ? 'default' : 'grab', touchAction: 'none' }}
            onClick={(e) => e.stopPropagation()}
          >
            <DragIcon sx={{ color: isReadOnly ? 'text.disabled' : 'text.secondary' }} />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography fontWeight={500}>{section.title}</Typography>
              {section.type && <Chip label={section.type} size="small" variant="outlined" sx={{ height: 20 }} />}
            </Stack>
            {(section.description || section.subtitle) && (
              <Typography variant="caption" color="text.secondary">
                {section.subtitle || section.description}
              </Typography>
            )}
          </Box>
          <Chip
            label={
              isGroupedAssetTables
                ? `${groupList.length} گروه`
                : isTableSection
                  ? `${tableRows.length} ردیف`
                  : `${fields.length} فیلد`
            }
            size="small"
            variant="outlined"
          />
          <Box onClick={(e) => e.stopPropagation()}>
            <Tooltip title="JSON بخش">
              <IconButton size="small" onClick={onShowJson}>
                <CodeIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {!isReadOnly && (
              <>
                <IconButton size="small" onClick={onEdit}>
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" color="error" onClick={onDelete}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </>
            )}
          </Box>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        {/* Grouped asset tables: show list of groups (read-only structure) */}
        {isGroupedAssetTables ? (
          <Box sx={{ py: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              این بخش شامل {groupList.length} گروه جدول است:
            </Typography>
            <Stack spacing={0.5}>
              {groupList.map((g) => (
                <Chip
                  key={g.id}
                  label={g.title ?? g.id}
                  size="small"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start' }}
                />
              ))}
            </Stack>
          </Box>
        ) : isTableSection ? (
          <Box sx={{ width: '100%' }}>
            {/* Dynamic column headers from tableColumns - scrollable for many columns (e.g. space_table) */}
            {(() => {
              const columns = section.tableColumns || getDefaultTableColumns();
              const colCount = columns.length;
              const isSpaceTable = section.type === 'space_table';
              const minCol = isSpaceTable || colCount > 5 ? 88 : undefined;
              const gridTemplate = minCol
                ? columns.map(() => `minmax(${minCol}px, 1fr)`).join(' ')
                : columns.map(c => c.width || `${100 / colCount}%`).join(' ');
              
              return (
                <Box sx={{ overflowX: 'auto', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                  <Box sx={{ minWidth: minCol ? colCount * minCol : '100%' }}>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: gridTemplate,
                        bgcolor: 'action.hover',
                        px: 1.5,
                        py: 1,
                        gap: 0.5,
                      }}
                    >
                      {columns.map((col) => (
                        <Typography
                          key={col.id}
                          variant="caption"
                          fontWeight={600}
                          textAlign={(col.align as 'left' | 'center' | 'right') || 'center'}
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            minWidth: 0,
                          }}
                          title={col.label}
                        >
                          {col.label}
                        </Typography>
                      ))}
                    </Box>
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleFieldDragEnd}
                    >
                      <SortableContext
                        items={tableRows.map((f) => f.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <Stack spacing={0.5} sx={{ p: 0.5 }}>
                          {tableRows.map((row) => (
                            <SortableTableRowEditor
                              key={row.id}
                              field={row as FormFieldExtended}
                              columns={columns}
                              gridTemplate={gridTemplate}
                              sectionType={section.type}
                              onEdit={() => section.type === 'space_table' ? undefined : onEditField(row as FormFieldExtended)}
                              onDelete={() => section.type === 'space_table' ? undefined : onDeleteField(row.id)}
                              isReadOnly={isReadOnly || section.type === 'space_table'}
                              disableDrag={isReadOnly && section.type !== 'space_table'}
                            />
                          ))}
                        </Stack>
                    </SortableContext>
                  </DndContext>
                  </Box>
                </Box>
              );
            })()}
            {tableRows.length === 0 && (
              <Typography variant="body2" color="text.secondary" textAlign="center" py={3}>
                بدون ردیف
              </Typography>
            )}
            {!isReadOnly && section.type !== 'space_table' && (
              <Button size="small" startIcon={<AddIcon />} onClick={onAddField} sx={{ mt: 1 }}>
                افزودن ردیف
              </Button>
            )}
          </Box>
        ) : (
          /* Regular Fields View */
          <>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleFieldDragEnd}
            >
              <SortableContext
                items={fields.map((f) => f.id)}
                strategy={verticalListSortingStrategy}
              >
                <Stack spacing={1}>
                  {fields.map((field) => (
                    <SortableField
                      key={field.id}
                      field={field}
                      onEdit={() => onEditField(field)}
                      onDelete={() => onDeleteField(field.id)}
                      isReadOnly={isReadOnly}
                    />
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>
            
            {fields.length === 0 && (
              <Typography variant="body2" color="text.secondary" textAlign="center" py={3}>
                بدون فیلد
              </Typography>
            )}
            
            {!isReadOnly && (
              <Button size="small" startIcon={<AddIcon />} onClick={onAddField} sx={{ mt: 1 }}>
                افزودن فیلد
              </Button>
            )}
          </>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

// ============================================================
// Field Info Display (shows current values)
// ============================================================

interface FieldInfoProps {
  field: FormFieldExtended;
}

const VALIDATION_TYPE_LABELS: Record<string, string> = {
  required: 'الزامی',
  min: 'حداقل',
  max: 'حداکثر',
  minLength: 'حداقل طول',
  maxLength: 'حداکثر طول',
  pattern: 'الگو',
  email: 'ایمیل',
  phone: 'تلفن',
  postalCode: 'کد پستی',
  numeric: 'عددی',
  custom: 'سفارشی',
};

function FieldInfo({ field }: FieldInfoProps) {
  const { min, max, pattern, rules } = extractValidationFromRules(field.validation);
  const hasValidation = min !== undefined || max !== undefined || pattern || (rules && rules.length > 0);
  const hasDependencies = field.dependencies && field.dependencies.length > 0;

  const ruleTypes = rules?.map(r => VALIDATION_TYPE_LABELS[r.type] || r.type).filter(Boolean) || [];

  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
        <Typography variant="body2" fontWeight={500}>{field.label}</Typography>
        {field.required && <StarIcon sx={{ fontSize: 12, color: 'error.main' }} />}
        {field.readonly && <LockIcon sx={{ fontSize: 12, color: 'text.disabled' }} />}
        {hasDependencies && <Chip label="شرطی" size="small" color="info" sx={{ height: 18, fontSize: 10 }} />}
        {field.dataSource?.endpoint && (
          <Chip label="دیتاسورس" size="small" color="primary" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
        )}
        {field.defaultValueSource?.type === 'context' && (
          <Chip label="مقدار از context" size="small" color="success" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
        )}
        {field.defaultValueSource?.type === 'api' && (
          <Chip label="مقدار از API" size="small" color="secondary" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
        )}
      </Stack>
      <Typography variant="caption" color="text.secondary">
        {field.id} • {getFieldTypeInfo(field.type).label}
        {field.width && field.width !== 'full' && ` • ${WIDTH_OPTIONS.find(w => w.value === field.width)?.label || field.width}`}
        {field.placeholder && ` • placeholder: "${field.placeholder}"`}
      </Typography>
      {field.description && (
        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
          راهنما: {field.description}
        </Typography>
      )}
      {hasValidation && (
        <Stack direction="row" spacing={0.5} flexWrap="wrap" alignItems="center">
          <Typography variant="caption" color="text.secondary">اعتبارسنجی:</Typography>
          {ruleTypes.map((rt, i) => (
            <Chip key={i} label={rt} size="small" variant="outlined" sx={{ height: 16, fontSize: 9 }} />
          ))}
          {min !== undefined && <Chip label={`min:${min}`} size="small" variant="outlined" sx={{ height: 16, fontSize: 9 }} />}
          {max !== undefined && <Chip label={`max:${max}`} size="small" variant="outlined" sx={{ height: 16, fontSize: 9 }} />}
          {pattern && <Chip label="regex" size="small" variant="outlined" sx={{ height: 16, fontSize: 9 }} />}
        </Stack>
      )}
    </Stack>
  );
}

// ============================================================
// Validation Rules Editor - Professional Version
// ============================================================

// All validation rule types with descriptions and examples
const VALIDATION_RULES_CONFIG = [
  // Basic
  { type: 'required', label: 'الزامی', icon: '⭐', category: 'basic', noValue: true, desc: 'فیلد باید پر شود' },
  
  // Length
  { type: 'minLength', label: 'حداقل طول', icon: '📏', category: 'length', valueType: 'number', desc: 'حداقل تعداد کاراکتر', placeholder: '3' },
  { type: 'maxLength', label: 'حداکثر طول', icon: '📐', category: 'length', valueType: 'number', desc: 'حداکثر تعداد کاراکتر', placeholder: '100' },
  { type: 'exactLength', label: 'طول دقیق', icon: '📍', category: 'length', valueType: 'number', desc: 'تعداد دقیق کاراکتر', placeholder: '10' },
  
  // Numbers
  { type: 'min', label: 'حداقل مقدار', icon: '⬇️', category: 'number', valueType: 'number', desc: 'کمترین مقدار مجاز', placeholder: '0' },
  { type: 'max', label: 'حداکثر مقدار', icon: '⬆️', category: 'number', valueType: 'number', desc: 'بیشترین مقدار مجاز', placeholder: '100' },
  { type: 'between', label: 'بین دو مقدار', icon: '↔️', category: 'number', valueType: 'range', desc: 'مقدار بین min و max', placeholder: '10,100' },
  { type: 'positive', label: 'مثبت', icon: '➕', category: 'number', noValue: true, desc: 'فقط اعداد مثبت' },
  { type: 'negative', label: 'منفی', icon: '➖', category: 'number', noValue: true, desc: 'فقط اعداد منفی' },
  { type: 'integer', label: 'عدد صحیح', icon: '🔢', category: 'number', noValue: true, desc: 'بدون اعشار' },
  { type: 'decimal', label: 'اعشاری', icon: '🔣', category: 'number', valueType: 'number', desc: 'تعداد رقم اعشار', placeholder: '2' },
  { type: 'divisibleBy', label: 'بخش‌پذیر بر', icon: '➗', category: 'number', valueType: 'number', desc: 'قابل تقسیم بر عدد', placeholder: '5' },
  
  // Iranian Formats
  { type: 'nationalCode', label: 'کد ملی', icon: '🪪', category: 'iranian', noValue: true, desc: 'کد ملی ۱۰ رقمی ایران', regex: '^\\d{10}$' },
  { type: 'postalCode', label: 'کد پستی', icon: '📮', category: 'iranian', noValue: true, desc: 'کد پستی ۱۰ رقمی', regex: '^\\d{10}$' },
  { type: 'mobile', label: 'موبایل', icon: '📱', category: 'iranian', noValue: true, desc: 'شماره موبایل ایران', regex: '^09\\d{9}$' },
  { type: 'phone', label: 'تلفن ثابت', icon: '☎️', category: 'iranian', noValue: true, desc: 'تلفن ثابت با کد شهر', regex: '^0\\d{2,3}\\d{7,8}$' },
  { type: 'shebaNumber', label: 'شماره شبا', icon: '🏦', category: 'iranian', noValue: true, desc: 'شماره شبای بانکی', regex: '^IR\\d{24}$' },
  { type: 'cardNumber', label: 'شماره کارت', icon: '💳', category: 'iranian', noValue: true, desc: 'شماره کارت بانکی ۱۶ رقمی', regex: '^\\d{16}$' },
  { type: 'economicCode', label: 'کد اقتصادی', icon: '🏢', category: 'iranian', noValue: true, desc: 'کد اقتصادی ۱۱ یا ۱۲ رقمی', regex: '^\\d{11,12}$' },
  
  // International Formats
  { type: 'email', label: 'ایمیل', icon: '📧', category: 'international', noValue: true, desc: 'آدرس ایمیل معتبر' },
  { type: 'url', label: 'آدرس وب', icon: '🔗', category: 'international', noValue: true, desc: 'URL معتبر' },
  { type: 'ipv4', label: 'آدرس IP v4', icon: '🌐', category: 'international', noValue: true, desc: 'آدرس IP نسخه ۴', regex: '^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$' },
  { type: 'uuid', label: 'UUID', icon: '🆔', category: 'international', noValue: true, desc: 'شناسه یکتای جهانی' },
  
  // Text Patterns
  { type: 'alpha', label: 'فقط حروف', icon: '🔤', category: 'text', noValue: true, desc: 'فقط حروف الفبا (فارسی/انگلیسی)' },
  { type: 'alphaNumeric', label: 'حروف و اعداد', icon: '🔡', category: 'text', noValue: true, desc: 'حروف و اعداد بدون فاصله' },
  { type: 'numeric', label: 'فقط اعداد', icon: '🔢', category: 'text', noValue: true, desc: 'فقط ارقام ۰-۹' },
  { type: 'persian', label: 'فقط فارسی', icon: '🇮🇷', category: 'text', noValue: true, desc: 'فقط حروف فارسی', regex: '^[\\u0600-\\u06FF\\s]+$' },
  { type: 'english', label: 'فقط انگلیسی', icon: '🇬🇧', category: 'text', noValue: true, desc: 'فقط حروف انگلیسی', regex: '^[a-zA-Z\\s]+$' },
  { type: 'noSpace', label: 'بدون فاصله', icon: '⎵', category: 'text', noValue: true, desc: 'بدون کاراکتر فاصله' },
  { type: 'noSpecialChars', label: 'بدون کاراکتر خاص', icon: '🚫', category: 'text', noValue: true, desc: 'بدون !@#$%^&*' },
  { type: 'lowercase', label: 'حروف کوچک', icon: '🔡', category: 'text', noValue: true, desc: 'فقط حروف کوچک انگلیسی' },
  { type: 'uppercase', label: 'حروف بزرگ', icon: '🔠', category: 'text', noValue: true, desc: 'فقط حروف بزرگ انگلیسی' },
  
  // Password
  { type: 'password', label: 'رمز قوی', icon: '🔐', category: 'password', noValue: true, desc: 'حداقل ۸ کاراکتر، حروف بزرگ/کوچک، عدد، کاراکتر خاص' },
  { type: 'passwordStrength', label: 'قدرت رمز', icon: '💪', category: 'password', valueType: 'select', options: ['weak', 'medium', 'strong'], desc: 'سطح قدرت رمز' },
  { type: 'confirmPassword', label: 'تکرار رمز', icon: '🔁', category: 'password', valueType: 'fieldRef', desc: 'مقایسه با فیلد رمز اصلی' },
  
  // Date & Time
  { type: 'date', label: 'تاریخ معتبر', icon: '📅', category: 'date', noValue: true, desc: 'فرمت تاریخ معتبر' },
  { type: 'minDate', label: 'حداقل تاریخ', icon: '📆', category: 'date', valueType: 'date', desc: 'تاریخ از این روز به بعد' },
  { type: 'maxDate', label: 'حداکثر تاریخ', icon: '📆', category: 'date', valueType: 'date', desc: 'تاریخ تا این روز' },
  { type: 'futureDate', label: 'تاریخ آینده', icon: '⏭️', category: 'date', noValue: true, desc: 'فقط تاریخ‌های آینده' },
  { type: 'pastDate', label: 'تاریخ گذشته', icon: '⏮️', category: 'date', noValue: true, desc: 'فقط تاریخ‌های گذشته' },
  { type: 'age', label: 'سن', icon: '🎂', category: 'date', valueType: 'range', desc: 'محدوده سن مجاز', placeholder: '18,65' },
  
  // File
  { type: 'fileType', label: 'نوع فایل', icon: '📁', category: 'file', valueType: 'text', desc: 'پسوندهای مجاز', placeholder: 'jpg,png,pdf' },
  { type: 'fileSize', label: 'حجم فایل', icon: '📊', category: 'file', valueType: 'number', desc: 'حداکثر حجم (KB)', placeholder: '2048' },
  { type: 'imageSize', label: 'ابعاد تصویر', icon: '🖼️', category: 'file', valueType: 'text', desc: 'ابعاد پیکسل', placeholder: '800x600' },
  
  // Custom
  { type: 'pattern', label: 'الگوی Regex', icon: '🔍', category: 'custom', valueType: 'regex', desc: 'الگوی regex سفارشی' },
  { type: 'custom', label: 'سفارشی', icon: '⚙️', category: 'custom', valueType: 'text', desc: 'اعتبارسنجی سفارشی' },
  { type: 'equalTo', label: 'برابر با فیلد', icon: '🟰', category: 'custom', valueType: 'fieldRef', desc: 'برابر با مقدار فیلد دیگر' },
  { type: 'notEqualTo', label: 'نابرابر با فیلد', icon: '≠', category: 'custom', valueType: 'fieldRef', desc: 'متفاوت از فیلد دیگر' },
];

// Common regex patterns with examples
const REGEX_PATTERNS = [
  { name: 'کد ملی ایران', pattern: '^\\d{10}$', example: '0012345678', desc: '۱۰ رقم' },
  { name: 'موبایل ایران', pattern: '^09\\d{9}$', example: '09123456789', desc: 'شروع با 09' },
  { name: 'تلفن ثابت', pattern: '^0\\d{2,3}\\d{7,8}$', example: '02112345678', desc: 'با کد شهر' },
  { name: 'کد پستی', pattern: '^\\d{10}$', example: '1234567890', desc: '۱۰ رقم' },
  { name: 'شماره شبا', pattern: '^IR\\d{24}$', example: 'IR123456789012345678901234', desc: 'IR + ۲۴ رقم' },
  { name: 'شماره کارت بانکی', pattern: '^\\d{16}$', example: '6037991234567890', desc: '۱۶ رقم' },
  { name: 'ایمیل', pattern: '^[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}$', example: 'test@example.com', desc: 'فرمت ایمیل' },
  { name: 'URL', pattern: '^https?:\\/\\/[\\w.-]+\\.[a-zA-Z]{2,}.*$', example: 'https://example.com', desc: 'آدرس وب' },
  { name: 'IPv4', pattern: '^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$', example: '192.168.1.1', desc: 'آدرس IP' },
  { name: 'فقط فارسی', pattern: '^[\\u0600-\\u06FF\\s]+$', example: 'متن فارسی', desc: 'حروف فارسی' },
  { name: 'فقط انگلیسی', pattern: '^[a-zA-Z\\s]+$', example: 'English text', desc: 'حروف انگلیسی' },
  { name: 'عدد با جداکننده', pattern: '^\\d{1,3}(,\\d{3})*$', example: '1,234,567', desc: 'اعداد با کاما' },
  { name: 'شماره پلاک خودرو', pattern: '^\\d{2}[آ-ی]\\d{3}-\\d{2}$', example: '12ب345-67', desc: 'پلاک ایران' },
  { name: 'تاریخ شمسی', pattern: '^1[34]\\d{2}\\/([0][1-9]|1[0-2])\\/([0][1-9]|[12][0-9]|3[01])$', example: '1402/05/15', desc: 'YYYY/MM/DD' },
  { name: 'زمان', pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$', example: '14:30', desc: 'HH:MM' },
  { name: 'Hex Color', pattern: '^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$', example: '#FF5733', desc: 'کد رنگ' },
  { name: 'نام کاربری', pattern: '^[a-zA-Z][a-zA-Z0-9_]{2,15}$', example: 'user_123', desc: '3-16 کاراکتر' },
  { name: 'رمز قوی', pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$', example: 'Pass@123', desc: 'ترکیبی' },
];

const VALIDATION_CATEGORIES = {
  basic: { label: 'پایه', icon: '⭐' },
  length: { label: 'طول', icon: '📏' },
  number: { label: 'عددی', icon: '🔢' },
  iranian: { label: 'فرمت‌های ایرانی', icon: '🇮🇷' },
  international: { label: 'فرمت‌های بین‌المللی', icon: '🌐' },
  text: { label: 'متنی', icon: '🔤' },
  password: { label: 'رمز عبور', icon: '🔐' },
  date: { label: 'تاریخ و زمان', icon: '📅' },
  file: { label: 'فایل', icon: '📁' },
  custom: { label: 'سفارشی', icon: '⚙️' },
};

interface ValidationEditorProps {
  field: FormFieldExtended;
  onChange: (field: FormFieldExtended) => void;
}

function ValidationEditor({ field, onChange }: ValidationEditorProps) {
  const theme = useTheme();
  const [showRegexHelper, setShowRegexHelper] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  
  const { min, max, pattern, message, rules } = extractValidationFromRules(field.validation);
  const currentRules = (rules || []) as ValidationRuleItem[];

  const handleSimpleChange = (key: string, value: unknown) => {
    const newValidation = { ...field.validation, [key]: value };
    onChange({ ...field, validation: newValidation });
  };

  const handleAddRule = (ruleType: string) => {
    const ruleConfig = VALIDATION_RULES_CONFIG.find(r => r.type === ruleType);
    const newRule: ValidationRuleItem = { 
      type: ruleType, 
      value: ruleConfig?.regex || '', 
      message: '' 
    };
    const newRules = [...currentRules, newRule];
    onChange({ ...field, validation: { ...field.validation, rules: newRules } });
  };

  const handleRuleChange = (index: number, ruleField: string, value: unknown) => {
    const updatedRules = [...currentRules];
    updatedRules[index] = { ...updatedRules[index], [ruleField]: value };
    onChange({ ...field, validation: { ...field.validation, rules: updatedRules } });
  };

  const handleRemoveRule = (index: number) => {
    const updatedRules = currentRules.filter((_, i) => i !== index);
    onChange({ ...field, validation: { ...field.validation, rules: updatedRules } });
  };

  const handleApplyRegex = (patternValue: string) => {
    handleSimpleChange('pattern', patternValue);
    setShowRegexHelper(false);
  };

  // Group rules by category
  const groupedRules = VALIDATION_RULES_CONFIG.reduce((acc, rule) => {
    if (!acc[rule.category]) acc[rule.category] = [];
    acc[rule.category].push(rule);
    return acc;
  }, {} as Record<string, typeof VALIDATION_RULES_CONFIG>);

  return (
    <Stack spacing={3}>
      {/* Quick Settings Section */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <RuleIcon fontSize="small" color="primary" />
          تنظیمات سریع
        </Typography>
        
        {/* Number fields: min/max */}
        {(field.type === 'number' || field.type === 'equipment_row') && (
          <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
            <TextField
              fullWidth size="small" type="number" label="حداقل مقدار"
              value={min ?? field.min ?? ''}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : undefined;
                onChange({ ...field, min: val, validation: { ...field.validation, min: val } });
              }}
              InputProps={{ startAdornment: <Typography sx={{ mr: 1 }}>⬇️</Typography> }}
            />
            <TextField
              fullWidth size="small" type="number" label="حداکثر مقدار"
              value={max ?? field.max ?? ''}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : undefined;
                onChange({ ...field, max: val, validation: { ...field.validation, max: val } });
              }}
              InputProps={{ startAdornment: <Typography sx={{ mr: 1 }}>⬆️</Typography> }}
            />
          </Stack>
        )}
        
        {/* Text fields: length */}
        {(field.type === 'text' || field.type === 'textarea' || field.type === 'email' || field.type === 'tel') && (
          <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
            <TextField
              fullWidth size="small" type="number" label="حداقل طول"
              value={field.minLength ?? ''}
              onChange={(e) => onChange({ ...field, minLength: e.target.value ? Number(e.target.value) : undefined })}
              InputProps={{ startAdornment: <Typography sx={{ mr: 1 }}>📏</Typography> }}
            />
            <TextField
              fullWidth size="small" type="number" label="حداکثر طول"
              value={field.maxLength ?? ''}
              onChange={(e) => onChange({ ...field, maxLength: e.target.value ? Number(e.target.value) : undefined })}
              InputProps={{ startAdornment: <Typography sx={{ mr: 1 }}>📐</Typography> }}
            />
          </Stack>
        )}

        {/* Regex Pattern */}
        <Box sx={{ mb: 2 }}>
          <Stack direction="row" spacing={1} alignItems="flex-end">
            <TextField
              fullWidth size="small" 
              label="الگوی اعتبارسنجی (Regex)"
              value={pattern ?? ''}
              onChange={(e) => handleSimpleChange('pattern', e.target.value || undefined)}
              placeholder="^\d{10}$"
              dir="ltr"
              InputProps={{ 
                startAdornment: <Typography sx={{ mr: 1 }}>🔍</Typography>,
                sx: { fontFamily: 'monospace' }
              }}
            />
            <Button 
              variant="outlined" 
              size="small"
              onClick={() => setShowRegexHelper(!showRegexHelper)}
              sx={{ minWidth: 100, whiteSpace: 'nowrap' }}
            >
              {showRegexHelper ? 'بستن' : '📚 الگوهای آماده'}
            </Button>
          </Stack>
        </Box>

        {/* Regex Helper */}
        {showRegexHelper && (
          <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: alpha(theme.palette.info.main, 0.03), maxHeight: 300, overflow: 'auto' }}>
            <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5 }}>
              الگوهای آماده Regex (کلیک کنید برای اعمال)
            </Typography>
            <Stack spacing={1}>
              {REGEX_PATTERNS.map((rp, idx) => (
                <Paper
                  key={idx}
                  variant="outlined"
                  onClick={() => handleApplyRegex(rp.pattern)}
                  sx={{ 
                    p: 1.5, 
                    cursor: 'pointer',
                    '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' },
                    transition: 'all 0.2s',
                  }}
                >
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Typography variant="body2" fontWeight={500} sx={{ minWidth: 120 }}>{rp.name}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{rp.desc}</Typography>
                    <Chip label={rp.example} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 10 }} />
                  </Stack>
                  <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary', display: 'block', mt: 0.5, direction: 'ltr', textAlign: 'left' }}>
                    {rp.pattern}
                  </Typography>
                </Paper>
              ))}
            </Stack>
          </Paper>
        )}

        {/* Default Error Message */}
        <TextField
          fullWidth size="small" 
          label="پیام خطای پیش‌فرض"
          value={message ?? ''}
          onChange={(e) => handleSimpleChange('message', e.target.value || undefined)}
          placeholder="این فیلد معتبر نیست"
          InputProps={{ startAdornment: <Typography sx={{ mr: 1 }}>💬</Typography> }}
        />
      </Paper>

      {/* Add Rule Section */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <AddIcon fontSize="small" color="primary" />
          افزودن قانون اعتبارسنجی
        </Typography>
        
        {/* Category Tabs */}
        <Box sx={{ mb: 2 }}>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {Object.entries(VALIDATION_CATEGORIES).map(([catKey, cat]) => (
              <Chip
                key={catKey}
                label={`${cat.icon} ${cat.label}`}
                size="small"
                onClick={() => setSelectedCategory(selectedCategory === catKey ? null : catKey)}
                color={selectedCategory === catKey ? 'primary' : 'default'}
                variant={selectedCategory === catKey ? 'filled' : 'outlined'}
                sx={{ cursor: 'pointer' }}
              />
            ))}
          </Stack>
        </Box>

        {/* Rules Grid */}
        {selectedCategory && groupedRules[selectedCategory] && (
          <Paper variant="outlined" sx={{ p: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
              {groupedRules[selectedCategory].map((rule) => {
                const isAdded = currentRules.some(r => r.type === rule.type);
                return (
                  <Tooltip key={rule.type} title={rule.desc}>
                    <Chip
                      label={`${rule.icon} ${rule.label}`}
                      size="small"
                      onClick={() => !isAdded && handleAddRule(rule.type)}
                      disabled={isAdded}
                      color={isAdded ? 'success' : 'default'}
                      variant={isAdded ? 'filled' : 'outlined'}
                      sx={{ 
                        cursor: isAdded ? 'default' : 'pointer',
                        '&:hover:not(.Mui-disabled)': { bgcolor: 'action.hover' },
                      }}
                    />
                  </Tooltip>
                );
              })}
            </Stack>
          </Paper>
        )}
      </Paper>

      {/* Active Rules Section */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={600} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckboxIcon fontSize="small" color="success" />
            قوانین فعال ({currentRules.length})
          </Typography>
        </Box>

        {currentRules.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', bgcolor: alpha(theme.palette.grey[500], 0.05) }}>
            <Typography variant="body2" color="text.secondary">
              هنوز قانونی اضافه نشده. از بخش بالا قوانین مورد نظر را انتخاب کنید.
            </Typography>
          </Paper>
        ) : (
          <Stack spacing={1.5}>
            {currentRules.map((rule, index) => {
              const ruleConfig = VALIDATION_RULES_CONFIG.find(r => r.type === rule.type);
              return (
                <Paper key={index} variant="outlined" sx={{ p: 2 }}>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body1">{ruleConfig?.icon || '📋'}</Typography>
                        <Typography variant="body2" fontWeight={600}>{ruleConfig?.label || rule.type}</Typography>
                        <Typography variant="caption" color="text.secondary">({ruleConfig?.desc})</Typography>
                      </Stack>
                      <IconButton size="small" color="error" onClick={() => handleRemoveRule(index)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                    
                    <Stack direction="row" spacing={2}>
                      {/* Value Input based on rule type */}
                      {!ruleConfig?.noValue && (
                        <TextField
                          size="small"
                          label={ruleConfig?.valueType === 'number' ? 'مقدار عددی' : 
                                 ruleConfig?.valueType === 'regex' ? 'الگوی Regex' :
                                 ruleConfig?.valueType === 'fieldRef' ? 'نام فیلد' :
                                 ruleConfig?.valueType === 'range' ? 'محدوده (min,max)' : 'مقدار'}
                          value={rule.value ?? ''}
                          onChange={(e) => handleRuleChange(index, 'value', e.target.value)}
                          placeholder={ruleConfig?.placeholder}
                          type={ruleConfig?.valueType === 'number' ? 'number' : 'text'}
                          dir={ruleConfig?.valueType === 'regex' ? 'ltr' : undefined}
                          sx={{ 
                            flex: 1,
                            '& .MuiInputBase-input': {
                              fontFamily: ruleConfig?.valueType === 'regex' ? 'monospace' : undefined,
                            }
                          }}
                        />
                      )}
                      
                      {/* Custom Error Message */}
                      <TextField
                        size="small"
                        label="پیام خطا (اختیاری)"
                        value={rule.message ?? ''}
                        onChange={(e) => handleRuleChange(index, 'message', e.target.value)}
                        placeholder={`مثال: ${ruleConfig?.label} معتبر نیست`}
                        sx={{ flex: 2 }}
                      />
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Paper>

      {/* Info Box */}
      <Alert severity="info" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
        <Typography variant="body2" fontWeight={500} gutterBottom>نکات اعتبارسنجی:</Typography>
        <Typography variant="caption" component="div">
          • قوانین به ترتیب اجرا می‌شوند و اولین خطا نمایش داده می‌شود
          <br />
          • برای Regex از \ دوتایی استفاده کنید (مثال: \\d به جای \d)
          <br />
          • می‌توانید از $fieldId برای رفرنس به فیلدهای دیگر استفاده کنید
          <br />
          • پیام خطای سفارشی روی پیام پیش‌فرض اولویت دارد
        </Typography>
      </Alert>
    </Stack>
  );
}

// ============================================================
// Dependencies Editor - Professional Version
// ============================================================

// Condition operators with labels
const CONDITION_OPERATORS = [
  { value: 'eq', label: 'برابر باشد با', symbol: '=' },
  { value: 'neq', label: 'برابر نباشد با', symbol: '≠' },
  { value: 'gt', label: 'بزرگتر باشد از', symbol: '>' },
  { value: 'gte', label: 'بزرگتر یا مساوی باشد با', symbol: '≥' },
  { value: 'lt', label: 'کوچکتر باشد از', symbol: '<' },
  { value: 'lte', label: 'کوچکتر یا مساوی باشد با', symbol: '≤' },
  { value: 'empty', label: 'خالی باشد', symbol: '∅', noValue: true },
  { value: 'notEmpty', label: 'خالی نباشد', symbol: '≠∅', noValue: true },
  { value: 'in', label: 'یکی از موارد باشد', symbol: '∈', isArray: true },
  { value: 'nin', label: 'هیچکدام نباشد', symbol: '∉', isArray: true },
  { value: 'contains', label: 'شامل باشد', symbol: '⊃' },
  { value: 'notContains', label: 'شامل نباشد', symbol: '⊅' },
  { value: 'startsWith', label: 'شروع شود با', symbol: '^' },
  { value: 'endsWith', label: 'پایان یابد با', symbol: '$' },
  { value: 'matches', label: 'مطابقت با الگو (Regex)', symbol: '~' },
  { value: 'between', label: 'بین دو مقدار باشد', symbol: '⟨⟩', isBetween: true },
];

// Effect types with labels
const EFFECT_TYPES = [
  { value: 'visible', label: 'نمایش/مخفی', icon: '👁', category: 'visibility' },
  { value: 'enabled', label: 'فعال/غیرفعال', icon: '🔓', category: 'state' },
  { value: 'required', label: 'الزامی کردن', icon: '⭐', category: 'state' },
  { value: 'setValue', label: 'تنظیم مقدار', icon: '✏️', category: 'value' },
  { value: 'copyValueFrom', label: 'کپی مقدار از فیلد دیگر', icon: '📋', category: 'value' },
  { value: 'clearValue', label: 'پاک کردن مقدار', icon: '🗑', category: 'value' },
  { value: 'min', label: 'تنظیم حداقل', icon: '⬇️', category: 'limits' },
  { value: 'max', label: 'تنظیم حداکثر', icon: '⬆️', category: 'limits' },
  { value: 'step', label: 'تنظیم گام', icon: '📐', category: 'limits' },
  { value: 'options', label: 'تغییر گزینه‌ها', icon: '📝', category: 'options' },
  { value: 'filterOptions', label: 'فیلتر گزینه‌ها', icon: '🔍', category: 'options' },
  { value: 'label', label: 'تغییر برچسب', icon: '🏷', category: 'appearance' },
  { value: 'placeholder', label: 'تغییر placeholder', icon: '💬', category: 'appearance' },
  { value: 'helperText', label: 'تغییر راهنما', icon: '❓', category: 'appearance' },
  { value: 'computeValue', label: 'محاسبه مقدار', icon: '🧮', category: 'compute' },
];

const COMPUTE_FORMULAS = [
  { value: 'sum', label: 'مجموع' },
  { value: 'average', label: 'میانگین' },
  { value: 'min', label: 'حداقل' },
  { value: 'max', label: 'حداکثر' },
  { value: 'count', label: 'تعداد (غیرخالی)' },
  { value: 'concat', label: 'ترکیب متنی' },
];

interface AdvancedCondition {
  field: string;
  operator: string;
  value?: unknown;
  value2?: unknown; // For between operator
}

interface ConditionGroupType {
  operator: 'and' | 'or' | 'not';
  conditions: Array<AdvancedCondition | ConditionGroupType>;
}

/** تشخیص شرط به فرمت خام: { fieldId: { $between: [...] } } بدون field/conditions */
function isRawWhen(when: unknown): when is Record<string, unknown> {
  if (!when || typeof when !== 'object' || Array.isArray(when)) return false;
  const w = when as Record<string, unknown>;
  return !('field' in w) && !('conditions' in w);
}

/** تبدیل شرط خام به فرمت ادیتور برای نمایش/ویرایش */
function rawWhenToEditorFormat(when: Record<string, unknown>): ConditionGroupType {
  const conditions: AdvancedCondition[] = [];
  for (const [fieldId, opVal] of Object.entries(when)) {
    if (fieldId.startsWith('$')) continue;
    if (typeof opVal !== 'object' || opVal === null) {
      conditions.push({ field: fieldId, operator: 'eq', value: opVal });
      continue;
    }
    const op = opVal as Record<string, unknown>;
    if ('$between' in op && Array.isArray(op.$between)) {
      conditions.push({ field: fieldId, operator: 'between', value: op.$between });
    } else if ('$gt' in op) {
      conditions.push({ field: fieldId, operator: 'gt', value: op.$gt });
    } else if ('$gte' in op) {
      conditions.push({ field: fieldId, operator: 'gte', value: op.$gte });
    } else if ('$lt' in op) {
      conditions.push({ field: fieldId, operator: 'lt', value: op.$lt });
    } else if ('$lte' in op) {
      conditions.push({ field: fieldId, operator: 'lte', value: op.$lte });
    } else if ('$eq' in op) {
      conditions.push({ field: fieldId, operator: 'eq', value: op.$eq });
    } else if ('$ne' in op) {
      conditions.push({ field: fieldId, operator: 'neq', value: op.$ne });
    } else {
      conditions.push({ field: fieldId, operator: 'eq', value: opVal });
    }
  }
  return { operator: 'and', conditions };
}

/** نرمال کردن then برای EffectEditor: disabled -> enabled، setValue آبجکت قابل نمایش */
function normalizeThenForEditor(then: Record<string, unknown>): Record<string, unknown> {
  const out = { ...then };
  if ('disabled' in out) {
    out.enabled = !out.disabled;
    delete out.disabled;
  }
  return out;
}

/** قبل از ذخیره: enabled را به disabled برگرداند */
function denormalizeThenFromEditor(eff: Record<string, unknown>): Record<string, unknown> {
  const out = { ...eff };
  if ('enabled' in out) {
    out.disabled = !out.enabled;
    delete out.enabled;
  }
  return out;
}

interface DependenciesEditorProps {
  field: FormFieldExtended;
  allFields: FormFieldExtended[];
  onChange: (field: FormFieldExtended) => void;
}

// Single Condition Editor Component
function ConditionEditor({
  condition,
  allFields,
  onChange,
  onRemove,
  depth = 0,
}: {
  condition: AdvancedCondition | ConditionGroupType;
  allFields: FormFieldExtended[];
  onChange: (cond: AdvancedCondition | ConditionGroupType) => void;
  onRemove: () => void;
  depth?: number;
}) {
  const theme = useTheme();
  const isGroup = 'conditions' in condition;

  if (isGroup) {
    const group = condition as ConditionGroupType;
    return (
      <Paper 
        variant="outlined" 
        sx={{ 
          p: 1.5, 
          bgcolor: alpha(theme.palette.info.main, 0.03),
          borderColor: alpha(theme.palette.info.main, 0.3),
        }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} alignItems="center">
            <FormControl size="small" sx={{ minWidth: 80 }}>
              <Select
                value={group.operator}
                onChange={(e) => onChange({ ...group, operator: e.target.value as 'and' | 'or' | 'not' })}
              >
                <MenuItem value="and">همه (AND)</MenuItem>
                <MenuItem value="or">حداقل یکی (OR)</MenuItem>
                <MenuItem value="not">هیچکدام (NOT)</MenuItem>
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary">از شروط زیر:</Typography>
            <Box sx={{ flex: 1 }} />
            <Button
              size="small"
              onClick={() => onChange({
                ...group,
                conditions: [...group.conditions, { field: '', operator: 'eq', value: '' }],
              })}
            >
              + شرط
            </Button>
            <Button
              size="small"
              color="secondary"
              onClick={() => onChange({
                ...group,
                conditions: [...group.conditions, { operator: 'and', conditions: [] }],
              })}
            >
              + گروه
            </Button>
            {depth > 0 && (
              <IconButton size="small" color="error" onClick={onRemove}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            )}
          </Stack>
          
          <Stack spacing={1} sx={{ pl: 2 }}>
            {group.conditions.map((cond, idx) => (
              <ConditionEditor
                key={idx}
                condition={cond}
                allFields={allFields}
                depth={depth + 1}
                onChange={(newCond) => {
                  const newConditions = [...group.conditions];
                  newConditions[idx] = newCond;
                  onChange({ ...group, conditions: newConditions });
                }}
                onRemove={() => {
                  onChange({
                    ...group,
                    conditions: group.conditions.filter((_, i) => i !== idx),
                  });
                }}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>
    );
  }

  // Single condition
  const singleCond = condition as AdvancedCondition;
  const selectedOp = CONDITION_OPERATORS.find(op => op.value === singleCond.operator);
  const opConfig = selectedOp || { value: '', label: '', symbol: '', noValue: false, isArray: false, isBetween: false };

  return (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ py: 0.5 }}>
      <FormControl size="small" sx={{ minWidth: 140 }}>
        <InputLabel>فیلد</InputLabel>
        <Select
          value={singleCond.field}
          label="فیلد"
          onChange={(e) => onChange({ ...singleCond, field: e.target.value })}
        >
          {allFields.map((f) => (
            <MenuItem key={f.id} value={f.id}>
              {f.label || f.id}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <FormControl size="small" sx={{ minWidth: 160 }}>
        <InputLabel>عملگر</InputLabel>
        <Select
          value={singleCond.operator}
          label="عملگر"
          onChange={(e) => onChange({ ...singleCond, operator: e.target.value, value: '' })}
        >
          {CONDITION_OPERATORS.map((op) => (
            <MenuItem key={op.value} value={op.value}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="caption" sx={{ fontFamily: 'monospace', minWidth: 20 }}>{op.symbol}</Typography>
                <Typography variant="body2">{op.label}</Typography>
              </Stack>
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {!opConfig.noValue && !opConfig.isBetween && !opConfig.isArray && (
        <TextField
          size="small"
          label="مقدار"
          value={singleCond.value ?? ''}
          onChange={(e) => onChange({ ...singleCond, value: e.target.value })}
          sx={{ width: 120 }}
        />
      )}

      {opConfig.isArray && (
        <TextField
          size="small"
          label="مقادیر (با کاما جدا کنید)"
          value={Array.isArray(singleCond.value) ? singleCond.value.join(', ') : singleCond.value ?? ''}
          onChange={(e) => onChange({ 
            ...singleCond, 
            value: e.target.value.split(',').map(v => v.trim()).filter(Boolean) 
          })}
          sx={{ width: 180 }}
          placeholder="مثال: مقدار1, مقدار2"
        />
      )}

      {opConfig.isBetween && (
        <>
          <TextField
            size="small"
            label="از"
            type="number"
            value={Array.isArray(singleCond.value) ? singleCond.value[0] ?? '' : ''}
            onChange={(e) => onChange({ 
              ...singleCond, 
              value: [e.target.value, Array.isArray(singleCond.value) ? singleCond.value[1] : '']
            })}
            sx={{ width: 80 }}
          />
          <TextField
            size="small"
            label="تا"
            type="number"
            value={Array.isArray(singleCond.value) ? singleCond.value[1] ?? '' : ''}
            onChange={(e) => onChange({ 
              ...singleCond, 
              value: [Array.isArray(singleCond.value) ? singleCond.value[0] : '', e.target.value]
            })}
            sx={{ width: 80 }}
          />
        </>
      )}

      <IconButton size="small" color="error" onClick={onRemove}>
        <DeleteIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

// Effect Editor Component
function EffectEditor({
  effect,
  allFields,
  onChange,
  title,
}: {
  effect: Record<string, unknown>;
  allFields: FormFieldExtended[];
  onChange: (eff: Record<string, unknown>) => void;
  title: string;
}) {
  const theme = useTheme();
  const [selectedEffects, setSelectedEffects] = useState<string[]>(() => {
    return Object.keys(effect).filter(k => EFFECT_TYPES.some(et => et.value === k));
  });

  const handleAddEffect = (effectType: string) => {
    if (!selectedEffects.includes(effectType)) {
      setSelectedEffects([...selectedEffects, effectType]);
      // Set default value based on effect type
      const defaults: Record<string, unknown> = {
        visible: true,
        enabled: true,
        required: true,
        setValue: '',
        copyValueFrom: '',
        clearValue: true,
        min: 0,
        max: 100,
        step: 1,
        label: '',
        placeholder: '',
        helperText: '',
        computeValue: { formula: 'sum', fields: [] },
      };
      onChange({ ...effect, [effectType]: defaults[effectType] ?? '' });
    }
  };

  const handleRemoveEffect = (effectType: string) => {
    setSelectedEffects(selectedEffects.filter(e => e !== effectType));
    const newEffect = { ...effect };
    delete newEffect[effectType];
    onChange(newEffect);
  };

  const renderEffectInput = (effectType: string) => {
    const value = effect[effectType];

    switch (effectType) {
      case 'visible':
      case 'enabled':
      case 'required':
      case 'clearValue':
        return (
          <FormControlLabel
            control={
              <Switch
                checked={value === true}
                onChange={(e) => onChange({ ...effect, [effectType]: e.target.checked })}
              />
            }
            label={value ? 'بله' : 'خیر'}
          />
        );

      case 'setValue': {
        const isObject = typeof value === 'object' && value !== null && !Array.isArray(value);
        const displayValue = isObject ? JSON.stringify(value, null, 2) : (value ?? '');
        return (
          <Stack spacing={1}>
            <TextField
              size="small"
              label="مقدار"
              value={displayValue}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw.trim().startsWith('{')) {
                  try {
                    const parsed = JSON.parse(raw) as unknown;
                    onChange({ ...effect, setValue: parsed });
                  } catch {
                    onChange({ ...effect, setValue: raw });
                  }
                } else {
                  onChange({ ...effect, setValue: raw });
                }
              }}
              placeholder={'مقدار ثابت، آبجکت JSON (مثلاً {"needed": 1}) یا $fieldId'}
              fullWidth
              multiline={isObject}
              minRows={isObject ? 2 : 1}
            />
            <Typography variant="caption" color="text.secondary">
              مقدار ساده، آبجکت JSON یا $fieldId برای رفرنس
            </Typography>
          </Stack>
        );
      }

      case 'copyValueFrom':
        return (
          <FormControl size="small" fullWidth>
            <InputLabel>کپی از فیلد</InputLabel>
            <Select
              value={value ?? ''}
              label="کپی از فیلد"
              onChange={(e) => onChange({ ...effect, copyValueFrom: e.target.value })}
            >
              {allFields.map((f) => (
                <MenuItem key={f.id} value={f.id}>{f.label || f.id}</MenuItem>
              ))}
            </Select>
          </FormControl>
        );

      case 'min':
      case 'max':
      case 'step':
        return (
          <TextField
            size="small"
            label={effectType === 'min' ? 'حداقل' : effectType === 'max' ? 'حداکثر' : 'گام'}
            value={value ?? ''}
            onChange={(e) => onChange({ ...effect, [effectType]: e.target.value })}
            placeholder="عدد یا $fieldId"
            fullWidth
          />
        );

      case 'label':
      case 'placeholder':
      case 'helperText':
        return (
          <TextField
            size="small"
            label={effectType === 'label' ? 'برچسب جدید' : effectType === 'placeholder' ? 'متن راهنما' : 'متن کمکی'}
            value={value ?? ''}
            onChange={(e) => onChange({ ...effect, [effectType]: e.target.value })}
            fullWidth
          />
        );

      case 'computeValue':
        const compute = (value as { formula?: string; fields?: string[]; precision?: number; separator?: string }) || {};
        return (
          <Stack spacing={1.5}>
            <FormControl size="small" fullWidth>
              <InputLabel>فرمول</InputLabel>
              <Select
                value={compute.formula ?? 'sum'}
                label="فرمول"
                onChange={(e) => onChange({ ...effect, computeValue: { ...compute, formula: e.target.value } })}
              >
                {COMPUTE_FORMULAS.map((f) => (
                  <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel>فیلدهای محاسبه</InputLabel>
              <Select
                multiple
                value={compute.fields ?? []}
                label="فیلدهای محاسبه"
                onChange={(e) => onChange({ ...effect, computeValue: { ...compute, fields: e.target.value as string[] } })}
                renderValue={(selected) => (selected as string[]).map(s => allFields.find(f => f.id === s)?.label || s).join(', ')}
              >
                {allFields.map((f) => (
                  <MenuItem key={f.id} value={f.id}>{f.label || f.id}</MenuItem>
                ))}
              </Select>
            </FormControl>
            {compute.formula === 'average' && (
              <TextField
                size="small"
                type="number"
                label="دقت اعشار"
                value={compute.precision ?? 2}
                onChange={(e) => onChange({ ...effect, computeValue: { ...compute, precision: parseInt(e.target.value) } })}
              />
            )}
            {compute.formula === 'concat' && (
              <TextField
                size="small"
                label="جداکننده"
                value={compute.separator ?? ' '}
                onChange={(e) => onChange({ ...effect, computeValue: { ...compute, separator: e.target.value } })}
              />
            )}
          </Stack>
        );

      case 'filterOptions':
        const filter = (value as { sourceField?: string; mapping?: Record<string, string[]> }) || {};
        return (
          <Stack spacing={1.5}>
            <FormControl size="small" fullWidth>
              <InputLabel>فیلد منبع فیلتر</InputLabel>
              <Select
                value={filter.sourceField ?? ''}
                label="فیلد منبع فیلتر"
                onChange={(e) => onChange({ ...effect, filterOptions: { ...filter, sourceField: e.target.value } })}
              >
                {allFields.map((f) => (
                  <MenuItem key={f.id} value={f.id}>{f.label || f.id}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary">
              گزینه‌ها بر اساس مقدار فیلد انتخاب شده فیلتر می‌شوند
            </Typography>
          </Stack>
        );

      default:
        return null;
    }
  };

  // Group effects by category
  const groupedEffects = EFFECT_TYPES.reduce((acc, et) => {
    if (!acc[et.category]) acc[et.category] = [];
    acc[et.category].push(et);
    return acc;
  }, {} as Record<string, typeof EFFECT_TYPES>);

  const categoryLabels: Record<string, string> = {
    visibility: 'نمایش',
    state: 'وضعیت',
    value: 'مقدار',
    limits: 'محدودیت‌ها',
    options: 'گزینه‌ها',
    appearance: 'ظاهر',
    compute: 'محاسباتی',
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, bgcolor: alpha(theme.palette.success.main, 0.03) }}>
      <Stack spacing={2}>
        <Typography variant="subtitle2" fontWeight={600}>{title}</Typography>
        
        {/* Effect Type Selector */}
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
            افزودن اثر جدید:
          </Typography>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {Object.entries(groupedEffects).map(([category, effects]) => (
              <Box key={category}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, mb: 0.25 }}>
                  {categoryLabels[category]}:
                </Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap">
                  {effects.map((et) => (
                    <Chip
                      key={et.value}
                      label={`${et.icon} ${et.label}`}
                      size="small"
                      onClick={() => handleAddEffect(et.value)}
                      disabled={selectedEffects.includes(et.value)}
                      variant={selectedEffects.includes(et.value) ? 'filled' : 'outlined'}
                      color={selectedEffects.includes(et.value) ? 'primary' : 'default'}
                      sx={{ fontSize: 11 }}
                    />
                  ))}
                </Stack>
              </Box>
            ))}
          </Stack>
        </Box>

        {/* Selected Effects */}
        {selectedEffects.length > 0 && (
          <Divider />
        )}
        
        <Stack spacing={2}>
          {selectedEffects.map((effectType) => {
            const effectInfo = EFFECT_TYPES.find(et => et.value === effectType);
            return (
              <Paper key={effectType} variant="outlined" sx={{ p: 1.5 }}>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="body2" fontWeight={500}>
                      {effectInfo?.icon} {effectInfo?.label}
                    </Typography>
                    <IconButton size="small" color="error" onClick={() => handleRemoveEffect(effectType)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                  {renderEffectInput(effectType)}
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      </Stack>
    </Paper>
  );
}

// Main Dependencies Editor Component
function DependenciesEditor({ field, allFields, onChange }: DependenciesEditorProps) {
  const theme = useTheme();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dependencies = (field.dependencies || []) as any[];
  const otherFields = allFields.filter((f) => f.id !== field.id && f.id);

  const handleAdd = () => {
    const newDep = {
      when: { operator: 'and', conditions: [{ field: '', operator: 'eq', value: '' }] },
      then: { visible: true },
      priority: dependencies.length,
    };
    onChange({ ...field, dependencies: [...dependencies, newDep] });
  };

  const handleRemove = (index: number) => {
    onChange({ ...field, dependencies: dependencies.filter((_: unknown, i: number) => i !== index) });
  };

  const handleUpdateDependency = (index: number, updates: Record<string, unknown>) => {
    const newDeps = [...dependencies];
    newDeps[index] = { ...newDeps[index], ...updates };
    onChange({ ...field, dependencies: newDeps });
  };

  const handleDuplicate = (index: number) => {
    const newDep = JSON.parse(JSON.stringify(dependencies[index]));
    newDep.description = (newDep.description || '') + ' (کپی)';
    onChange({ ...field, dependencies: [...dependencies, newDep] });
  };

  return (
    <Stack spacing={3}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <DependencyIcon color="primary" />
          <Typography variant="subtitle1" fontWeight={600}>
            وابستگی‌ها و شروط ({dependencies.length})
          </Typography>
        </Stack>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={handleAdd}>
          افزودن قانون
        </Button>
      </Box>

      {/* Info Box */}
      <Alert severity="info" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
        <Typography variant="body2" fontWeight={500} gutterBottom>راهنمای وابستگی‌ها:</Typography>
        <Typography variant="caption" component="div">
          • با وابستگی‌ها می‌توانید رفتار این فیلد را بر اساس مقادیر فیلدهای دیگر کنترل کنید
          <br />
          • می‌توانید شروط ترکیبی (AND/OR/NOT) تعریف کنید
          <br />
          • اثرات متنوعی مثل نمایش/مخفی، فعال/غیرفعال، تغییر مقدار، تغییر محدودیت‌ها و... قابل تنظیم است
          <br />
          • از $fieldId برای رفرنس به مقدار فیلد دیگر استفاده کنید (مثال: $quantity * $price)
        </Typography>
      </Alert>

      {/* Dependencies List */}
      {dependencies.map((dep, index) => (
        <Accordion 
          key={index} 
          defaultExpanded={index === dependencies.length - 1}
          sx={{ 
            border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
            '&:before': { display: 'none' },
          }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ width: '100%', pr: 2 }}>
              <Chip 
                label={`قانون ${index + 1}`} 
                size="small" 
                color="primary"
              />
              {dep.description && (
                <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                  {dep.description}
                </Typography>
              )}
              {dep.priority !== undefined && (
                <Chip 
                  label={`اولویت: ${dep.priority}`} 
                  size="small" 
                  variant="outlined"
                />
              )}
            </Stack>
          </AccordionSummary>
          
          <AccordionDetails>
            <Stack spacing={3}>
              {/* Description & Priority */}
              <Stack direction="row" spacing={2}>
                <TextField
                  size="small"
                  label="توضیحات (اختیاری)"
                  value={dep.description ?? ''}
                  onChange={(e) => handleUpdateDependency(index, { description: e.target.value })}
                  sx={{ flex: 1 }}
                  placeholder="توضیح کوتاه برای این قانون"
                />
                <TextField
                  size="small"
                  type="number"
                  label="اولویت"
                  value={dep.priority ?? 0}
                  onChange={(e) => handleUpdateDependency(index, { priority: parseInt(e.target.value) || 0 })}
                  sx={{ width: 100 }}
                  helperText="بالاتر = دیرتر اعمال"
                />
              </Stack>

              <Divider />

              {/* When (Condition) */}
              <Box>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <RuleIcon fontSize="small" color="info" />
                  شرط (اگر...)
                </Typography>
                <ConditionEditor
                  condition={
                    dep.when && isRawWhen(dep.when)
                      ? rawWhenToEditorFormat(dep.when as Record<string, unknown>)
                      : (dep.when as AdvancedCondition | ConditionGroupType) || { operator: 'and', conditions: [] }
                  }
                  allFields={otherFields}
                  onChange={(newWhen) => handleUpdateDependency(index, { when: newWhen })}
                  onRemove={() => {}}
                  depth={0}
                />
              </Box>

              <Divider />

              {/* Then (Effect) */}
              <EffectEditor
                effect={normalizeThenForEditor((dep.then || {}) as Record<string, unknown>)}
                allFields={otherFields}
                onChange={(newThen) => handleUpdateDependency(index, { then: denormalizeThenFromEditor(newThen) })}
                title="✓ آنگاه (اعمال این اثرات):"
              />

              {/* Else (Optional) */}
              <Accordion 
                sx={{ 
                  bgcolor: alpha(theme.palette.warning.main, 0.03),
                  '&:before': { display: 'none' },
                }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="body2" color="text.secondary">
                    ✗ در غیر این صورت (اختیاری)
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <EffectEditor
                    effect={(dep.else || {}) as Record<string, unknown>}
                    allFields={otherFields}
                    onChange={(newElse) => handleUpdateDependency(index, { else: Object.keys(newElse).length > 0 ? newElse : undefined })}
                    title="اثرات وقتی شرط برقرار نیست:"
                  />
                </AccordionDetails>
              </Accordion>

              {/* Actions */}
              <Divider />
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button 
                  size="small" 
                  startIcon={<CopyIcon />}
                  onClick={() => handleDuplicate(index)}
                >
                  کپی قانون
                </Button>
                <Button 
                  size="small" 
                  color="error" 
                  startIcon={<DeleteIcon />}
                  onClick={() => handleRemove(index)}
                >
                  حذف قانون
                </Button>
              </Stack>
            </Stack>
          </AccordionDetails>
        </Accordion>
      ))}

      {/* Empty State */}
      {dependencies.length === 0 && (
        <Paper 
          variant="outlined" 
          sx={{ 
            p: 4, 
            textAlign: 'center',
            bgcolor: alpha(theme.palette.grey[500], 0.05),
          }}
        >
          <DependencyIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body1" color="text.secondary" gutterBottom>
            بدون وابستگی
          </Typography>
          <Typography variant="body2" color="text.disabled" sx={{ mb: 2 }}>
            {field.type === 'equipment_row'
              ? 'برای قوانین ظرفیت (مثلاً ۱–۳۰۰ → نیاز ۱) یا جمع موجود+تأمین=نیاز، یا اینجا قانون اضافه کنید یا از «JSON فرم» در بالای صفحه اسپک کامل را جایگزین کنید.'
              : 'این فیلد همیشه نمایش داده می‌شود و هیچ رفتار شرطی ندارد'}
          </Typography>
          <Button variant="outlined" startIcon={<AddIcon />} onClick={handleAdd}>
            افزودن اولین قانون
          </Button>
        </Paper>
      )}
    </Stack>
  );
}

// ============================================================
// Options Editor
// ============================================================

interface OptionsEditorProps {
  field: FormFieldExtended;
  onChange: (field: FormFieldExtended) => void;
}

function OptionsEditor({ field, onChange }: OptionsEditorProps) {
  const options = useMemo(() => {
    return (field.options || []).map((opt) => (typeof opt === 'string' ? { value: opt, label: opt } : opt));
  }, [field.options]);

  const handleAdd = () => {
    onChange({ ...field, options: [...options, { value: '', label: '' }] });
  };

  const handleChange = (index: number, key: string, value: string) => {
    const newOptions = [...options];
    newOptions[index] = { ...newOptions[index], [key]: value };
    onChange({ ...field, options: newOptions });
  };

  const handleRemove = (index: number) => {
    onChange({ ...field, options: options.filter((_, i) => i !== index) });
  };

  return (
    <Stack spacing={1.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="body2" fontWeight={500}>گزینه‌ها ({options.length})</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={handleAdd}>افزودن</Button>
      </Box>
      
      {options.map((opt, index) => (
        <Stack key={index} direction="row" spacing={1} alignItems="center">
          <TextField
            size="small" placeholder="مقدار"
            value={opt.value}
            onChange={(e) => handleChange(index, 'value', e.target.value)}
            sx={{ flex: 1 }}
          />
          <TextField
            size="small" placeholder="برچسب"
            value={opt.label}
            onChange={(e) => handleChange(index, 'label', e.target.value)}
            sx={{ flex: 1 }}
          />
          <IconButton size="small" color="error" onClick={() => handleRemove(index)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Stack>
      ))}
    </Stack>
  );
}

// ============================================================
// DataSource Editor (API-driven options)
// ============================================================

interface DataSourceEditorProps {
  field: FormFieldExtended;
  onChange: (field: FormFieldExtended) => void;
}

const DEFAULT_DATA_SOURCE = {
  endpoint: '',
  method: 'GET' as const,
  params: {} as Record<string, unknown>,
  valueKey: 'value',
  labelKey: 'label',
  responsePath: 'Result.data',
};

function DataSourceEditor({ field, onChange }: DataSourceEditorProps) {
  const ds = field.dataSource ?? DEFAULT_DATA_SOURCE;
  const [paramsJson, setParamsJson] = useState(() => JSON.stringify(ds.params ?? {}, null, 2));
  const [paramsError, setParamsError] = useState<string | null>(null);

  useEffect(() => {
    setParamsJson(JSON.stringify(ds.params ?? {}, null, 2));
  }, [field.id, ds.params]);

  const update = (patch: Partial<{ endpoint: string; method: 'GET' | 'POST'; params: Record<string, unknown>; valueKey: string; labelKey: string; responsePath: string }>) => {
    const next = { ...ds, ...patch };
    onChange({ ...field, dataSource: next });
  };

  const handleParamsBlur = () => {
    if (!paramsJson.trim()) {
      update({ params: {} });
      setParamsError(null);
      return;
    }
    try {
      const parsed = JSON.parse(paramsJson) as Record<string, unknown>;
      update({ params: parsed });
      setParamsError(null);
    } catch {
      setParamsError('JSON نامعتبر است');
    }
  };

  return (
    <Stack spacing={2}>
      <TextField
        fullWidth
        size="small"
        label="مسیر endpoint (گیتوی)"
        placeholder="مثال: exam/dictionary/implements-groups-courses"
        value={ds.endpoint}
        onChange={(e) => update({ endpoint: e.target.value.trim() })}
        helperText="مسیر نسبی نسبت به baseUrl گیتوی"
      />
      <FormControl size="small" sx={{ minWidth: 120 }}>
        <InputLabel>متد</InputLabel>
        <Select<'GET' | 'POST'>
          value={ds.method ?? 'GET'}
          label="متد"
          onChange={(e) => {
            const method = e.target.value === 'POST' ? 'POST' : 'GET';
            update({ method });
          }}
        >
          <MenuItem value="GET">GET</MenuItem>
          <MenuItem value="POST">POST</MenuItem>
        </Select>
      </FormControl>
      <TextField
        fullWidth
        size="small"
        label="پارامترها (JSON)"
        placeholder='{"type": "report_type"}'
        value={paramsJson}
        onChange={(e) => setParamsJson(e.target.value)}
        onBlur={handleParamsBlur}
        error={!!paramsError}
        helperText={paramsError ?? 'شیء JSON برای پارامترهای درخواست'}
        multiline
        minRows={2}
        maxRows={6}
      />
      <Stack direction="row" spacing={2}>
        <TextField
          size="small"
          label="مسیر آرایه در پاسخ"
          placeholder="Result.data"
          value={ds.responsePath ?? ''}
          onChange={(e) => update({ responsePath: e.target.value || undefined })}
          helperText="مثل Result.data"
          sx={{ flex: 1 }}
        />
        <TextField
          size="small"
          label="کلید مقدار (value)"
          placeholder="value"
          value={ds.valueKey ?? ''}
          onChange={(e) => update({ valueKey: e.target.value || undefined })}
          sx={{ flex: 1 }}
        />
        <TextField
          size="small"
          label="کلید برچسب (label)"
          placeholder="label"
          value={ds.labelKey ?? ''}
          onChange={(e) => update({ labelKey: e.target.value || undefined })}
          sx={{ flex: 1 }}
        />
      </Stack>
    </Stack>
  );
}

// ============================================================
// Main Component
// ============================================================

interface FormEditorProps {
  id?: string;
}

export default function FormEditor({ id }: FormEditorProps) {
  const navigate = useNavigate();
  const theme = useTheme();
  
  const [form, setForm] = useState<FormSpec | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [sections, setSections] = useState<FormSectionExtended[]>([]);
  const [extensionsJson, setExtensionsJson] = useState<string>('{}');
  const [extensionsError, setExtensionsError] = useState<string | null>(null);
  /** 0 = ویرایش بصری shahed criteria، 1 = JSON خام extensions */
  const [extensionsViewTab, setExtensionsViewTab] = useState(0);
  const [expandedSection, setExpandedSection] = useState<string | false>(false);
  const [jsonDialogOpen, setJsonDialogOpen] = useState(false);
  const [jsonEditValue, setJsonEditValue] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Section JSON Dialog
  const [sectionJsonDialog, setSectionJsonDialog] = useState<{ open: boolean; sectionId: string | null }>({
    open: false,
    sectionId: null,
  });
  const [sectionJsonValue, setSectionJsonValue] = useState('');
  const [sectionJsonError, setSectionJsonError] = useState<string | null>(null);

  // Field Dialog
  const [fieldDialog, setFieldDialog] = useState<FieldDialogState>({
    open: false,
    sectionId: '',
    field: null,
    activeTab: 0,
  });
  const [fieldForm, setFieldForm] = useState<FormFieldExtended>(getDefaultField());

  // Section Dialog
  const [sectionDialog, setSectionDialog] = useState<SectionDialogState>({
    open: false,
    section: null,
  });
  const [sectionForm, setSectionForm] = useState<FormSectionExtended>(getDefaultSection());

  const allFields = useMemo(() => sections.flatMap((s) => s.fields), [sections]);

  /** همان قرارداد ویزارد: تمام‌صفحه بودن منشور / امتیاز از روی extensions، نه formKey */
  const wizardBodyMode = useMemo(() => {
    let parsed: unknown = {};
    try {
      parsed = JSON.parse(extensionsJson || '{}');
    } catch {
      parsed = {};
    }
    return resolveFlowWizardBodyMode({ extensions: parsed });
  }, [extensionsJson]);

  /** اولویت با extensions است؛ اگر JSON خالی باشد ولی فرم منشور از باندل باشد، ویرایشگر گم نشود */
  const isEthicalCharterExtensionsForm =
    wizardBodyMode === 'shahed_ethical_charter' ||
    form?.key === 'pre_registration.wizard_08_shahed_ethical_charter';

  const previewExtensionsObject = useMemo(() => {
    try {
      const p = JSON.parse(extensionsJson || '{}');
      return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }, [extensionsJson]);

  const sectionsForDynamicRenderer = useMemo(
    () => normalizeFormSectionsForExtensionRefPreview(sections, previewExtensionsObject),
    [sections, previewExtensionsObject],
  );

  // Load form
  useEffect(() => {
    const fetchForm = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const response = await formSpecsApi.get(id);
        setForm(response.data);
        if (response.data.spec?.sections) {
          setSections(response.data.spec.sections as FormSectionExtended[]);
        }
        setExtensionsJson(JSON.stringify((response.data.spec as any)?.extensions ?? {}, null, 2));
        setExtensionsError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'خطا در دریافت فرم');
      } finally {
        setLoading(false);
      }
    };
    fetchForm();
  }, [id]);

  // Auto-generate ID only for new fields
  useEffect(() => {
    if (!fieldDialog.field && fieldForm.label && !fieldForm.id) {
      setFieldForm((prev) => ({ ...prev, id: generateId(fieldForm.label) }));
    }
  }, [fieldForm.label, fieldDialog.field, fieldForm.id]);

  useEffect(() => {
    if (!sectionDialog.section && sectionForm.title && !sectionForm.id) {
      setSectionForm((prev) => ({ ...prev, id: generateId(sectionForm.title) }));
    }
  }, [sectionForm.title, sectionDialog.section, sectionForm.id]);

  // Handlers
  const handleSave = async () => {
    if (!form || !id) return;
    try {
      setSaving(true);
      let parsedExtensions: unknown = {};
      try {
        parsedExtensions = JSON.parse(extensionsJson || '{}');
        setExtensionsError(null);
      } catch (e) {
        setExtensionsError(`خطای JSON Extensions: ${e instanceof Error ? e.message : 'نامعلوم'}`);
        return;
      }
      const sectionsToSend = sections.map((sec) => ({
        ...sec,
        fields: sec.fields.map((f) => {
          if (f.dataSource && !(f.dataSource.endpoint || '').trim()) {
            const { dataSource, ...rest } = f;
            return rest;
          }
          return f;
        }),
      }));
      const updateFn = form.status === 'DRAFT'
        ? formSpecsApi.update
        : formSpecsApi.forceUpdate;
      await updateFn(id, { spec: { ...form.spec, sections: sectionsToSend, extensions: parsedExtensions } });
      setSuccess('ذخیره شد');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا');
    } finally {
      setSaving(false);
    }
  };

  // Section handlers
  const handleAddSection = () => {
    setSectionDialog({ open: true, section: null });
    setSectionForm(getDefaultSection());
  };

  const handleEditSection = (section: FormSectionExtended) => {
    setSectionDialog({ open: true, section });
    setSectionForm({ 
      ...section,
      tableColumns: section.tableColumns || (
        (section.type === 'equipment_table' || section.type === 'table' || section.type === 'space_table') 
          ? getDefaultTableColumns() 
          : undefined
      ),
      rows: section.type === 'space_table' ? (section.rows ?? []) : section.rows,
      rowSumValidation: section.rowSumValidation,
    });
  };

  const handleSaveSection = () => {
    if (!sectionForm.id || !sectionForm.title) return;
    const base = {
      ...sectionForm,
      tableColumns: sectionForm.tableColumns,
      rows: sectionForm.type === 'space_table' ? (sectionForm.rows ?? []) : undefined,
      rowSumValidation: sectionForm.type === 'equipment_table' ? sectionForm.rowSumValidation : undefined,
    };
    if (sectionDialog.section) {
      setSections((prev) => prev.map((s) =>
        s.id === sectionDialog.section!.id ? { ...base, fields: s.fields } : s
      ));
    } else {
      setSections((prev) => [...prev, { ...base, fields: [] }]);
    }
    setSectionDialog({ open: false, section: null });
  };

  const handleDeleteSection = (sectionId: string) => {
    if (!confirm('حذف این بخش؟')) return;
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
  };

  // Field handlers
  const handleAddField = (sectionId: string) => {
    setFieldDialog({ open: true, sectionId, field: null, activeTab: 0 });
    // Check if section is equipment_table to set default type
    const section = sections.find(s => s.id === sectionId);
    const defaultField = getDefaultField();
    if (section?.type === 'equipment_table') {
      defaultField.type = 'equipment_row';
      defaultField.max = 200;
    }
    setFieldForm(defaultField);
  };

  const handleEditField = (sectionId: string, field: FormFieldExtended) => {
    const section = sections.find((s) => s.id === sectionId);
    const isEquipmentRow = section?.type === 'equipment_table' || field.type === 'equipment_row';
    const hasDeps = (field.dependencies?.length ?? 0) > 0;
    // برای ردیف تجهیزات یا فیلدی که وابستگی دارد، مستقیم تب شرطی باز شود تا قوانین دیده شوند
    const startTab = (isEquipmentRow || hasDeps) ? 3 : 0;
    setFieldDialog({ open: true, sectionId, field, activeTab: startTab });
    setFieldForm({ ...getDefaultField(), ...field });
  };

  const handleSaveField = () => {
    if (!fieldForm.id || !fieldForm.label) return;
    setSections((prev) => prev.map((section) => {
      if (section.id !== fieldDialog.sectionId) return section;
      if (fieldDialog.field) {
        return { ...section, fields: section.fields.map((f) => f.id === fieldDialog.field!.id ? fieldForm : f) };
      }
      return { ...section, fields: [...section.fields, fieldForm] };
    }));
    setFieldDialog({ open: false, sectionId: '', field: null, activeTab: 0 });
  };

  const handleDeleteField = (sectionId: string, fieldId: string) => {
    setSections((prev) => prev.map((s) =>
      s.id === sectionId ? { ...s, fields: s.fields.filter((f) => f.id !== fieldId) } : s
    ));
  };

  const handleCopyJson = () => {
    let parsedExtensions: unknown = {};
    try {
      parsedExtensions = JSON.parse(extensionsJson || '{}');
    } catch {
      parsedExtensions = { _error: 'invalid extensions json' };
    }
    navigator.clipboard.writeText(JSON.stringify({ sections, extensions: parsedExtensions }, null, 2));
    setSuccess('کپی شد');
    setTimeout(() => setSuccess(null), 1500);
  };

  // Open JSON dialog with current value
  const handleOpenJsonDialog = () => {
    let parsedExtensions: unknown = {};
    try {
      parsedExtensions = JSON.parse(extensionsJson || '{}');
    } catch {
      parsedExtensions = {};
    }
    setJsonEditValue(JSON.stringify({ sections, extensions: parsedExtensions }, null, 2));
    setJsonError(null);
    setJsonDialogOpen(true);
  };

  // Apply JSON changes (normalize so each section has fields array)
  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonEditValue);
      if (!parsed.sections || !Array.isArray(parsed.sections)) {
        setJsonError('JSON باید شامل آرایه sections باشد');
        return;
      }
      const normalized = parsed.sections.map((s: Record<string, unknown> & { fields?: unknown }) => ({
        ...s,
        fields: Array.isArray(s?.fields) ? s.fields : [],
      })) as FormSectionExtended[];
      setSections(normalized);
      if ('extensions' in parsed) {
        setExtensionsJson(JSON.stringify((parsed as any).extensions ?? {}, null, 2));
        setExtensionsError(null);
      }
      setJsonError(null);
      setJsonDialogOpen(false);
      setSuccess('JSON اعمال شد');
      setTimeout(() => setSuccess(null), 1500);
    } catch (e) {
      setJsonError(`خطای پارس JSON: ${e instanceof Error ? e.message : 'نامعلوم'}`);
    }
  };

  // Section JSON handlers
  const handleOpenSectionJson = (sectionId: string) => {
    const section = sections.find((s) => s.id === sectionId);
    if (section) {
      setSectionJsonValue(JSON.stringify(section, null, 2));
      setSectionJsonError(null);
      setSectionJsonDialog({ open: true, sectionId });
    }
  };

  const handleApplySectionJson = () => {
    if (!sectionJsonDialog.sectionId) return;
    try {
      const parsed = JSON.parse(sectionJsonValue);
      if (!parsed.id || !parsed.title) {
        setSectionJsonError('بخش باید شامل id و title باشد');
        return;
      }
      setSections((prev) => prev.map((s) => 
        s.id === sectionJsonDialog.sectionId ? { ...parsed, fields: parsed.fields || [] } : s
      ));
      setSectionJsonError(null);
      setSectionJsonDialog({ open: false, sectionId: null });
      setSuccess('JSON بخش اعمال شد');
      setTimeout(() => setSuccess(null), 1500);
    } catch (e) {
      setSectionJsonError(`خطای پارس JSON: ${e instanceof Error ? e.message : 'نامعلوم'}`);
    }
  };

  const handleCopySectionJson = () => {
    navigator.clipboard.writeText(sectionJsonValue);
    setSuccess('کپی شد');
    setTimeout(() => setSuccess(null), 1500);
  };

  // Drag & Drop handlers
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setSections((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleFieldReorder = (sectionId: string, activeId: string, overId: string) => {
    setSections((prev) => prev.map((section) => {
      if (section.id !== sectionId) return section;
      if (section.type === 'space_table' && Array.isArray(section.rows) && section.rows.length > 0) {
        const list = section.rows;
        const oldIndex = list.findIndex((r) => r.id === activeId);
        const newIndex = list.findIndex((r) => r.id === overId);
        if (oldIndex === -1 || newIndex === -1) return section;
        return { ...section, rows: arrayMove(list, oldIndex, newIndex) };
      }
      const list = section.fields ?? [];
      const oldIndex = list.findIndex((f) => f.id === activeId);
      const newIndex = list.findIndex((f) => f.id === overId);
      return { ...section, fields: arrayMove(list, oldIndex, newIndex) };
    }));
  };

  // Preview Dialog
  const [previewOpen, setPreviewOpen] = useState(false);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!form) return <Alert severity="error">فرم یافت نشد</Alert>;

  // Allow editing PUBLISHED forms for development (uses forceUpdate API)
  const isReadOnly = false; // form.status !== 'DRAFT';

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconButton onClick={() => navigate(workflowHref('specs/forms'))} size="small">
            <BackIcon />
          </IconButton>
          <Box>
            <Typography variant="h6" fontWeight={600}>{form.name}</Typography>
            <Typography variant="caption" color="text.secondary">
              {form.key} v{form.version}
            </Typography>
          </Box>
          <Chip
            label={form.status === 'DRAFT' ? 'پیش‌نویس' : 'منتشر شده'}
            color={form.status === 'DRAFT' ? 'warning' : 'success'}
            size="small"
          />
        </Box>
        <Stack direction="row" spacing={1}>
          <Tooltip title="پیش‌نمایش فرم">
            <IconButton size="small" onClick={() => setPreviewOpen(true)}>
              <PreviewIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="JSON فرم">
            <IconButton size="small" onClick={handleOpenJsonDialog}>
              <CodeIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {!isReadOnly && (
            <Button
              variant="contained"
              size="small"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? '...' : 'ذخیره'}
            </Button>
          )}
        </Stack>
      </Box>

      {/* Alerts */}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      {form.status === 'PUBLISHED' && <Alert severity="warning" sx={{ mb: 2 }}>توجه: این فرم منتشر شده است. تغییرات مستقیماً روی نسخه فعال اعمال می‌شود.</Alert>}
      {form.status === 'DRAFT' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          <Typography variant="body2" component="div" sx={{ lineHeight: 1.65 }}>
            این ردیف <strong>پیش‌نویس</strong> است؛ JSON و پیش‌نمایش همین صفحه همان چیزی است که در دیتابیس برای{' '}
            <code>
              {form.key} v{form.version}
            </code>{' '}
            ذخیره شده است.
          </Typography>
          <Typography variant="body2" component="div" sx={{ mt: 1, lineHeight: 1.65 }}>
            ویزارد پیش‌ثبت‌نام (و سایر مصرف‌کننده‌های flow-runtime) معمولاً{' '}
            <strong>آخرین نسخهٔ منتشرشده (PUBLISHED)</strong> با همین کلید را می‌خوانند، مگر اینکه روی نود فلو مقدار{' '}
            <code>formVersion</code> به‌صورت عددی <strong>پین</strong> شده باشد — در آن صورت همان نسخهٔ دقیق لود می‌شود.
            تا وقتی این پیش‌نویس را <strong>منتشر</strong> نکرده‌اید، ممکن است در مرورگر ویزارد هنوز معیارهای قدیمی (مثلاً{' '}
            <code>row_01</code>) را ببینید در حالی که اینجا JSON جدید را ویرایش کرده‌اید.
          </Typography>
          <Typography variant="body2" component="div" sx={{ mt: 1, lineHeight: 1.65 }}>
            جملهٔ راهنمای تکراری زیر هر ردیف در ویزارد («امتیاز به ازای هر واحد شمارنده…») از <strong>کد UI</strong> می‌آید؛
            اعداد وسط آن (<code>pointsPerUnit</code>، <code>maxUnits</code>، …) از همان اسپکی است که runtime برای آن نمونه بارگذاری
            کرده است، نه لزوماً از همین پیش‌نویس.
          </Typography>
        </Alert>
      )}

      {/* Extensions: formScoring / shahedScoring + سایر کلیدها */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
          {isEthicalCharterExtensionsForm
            ? 'Extensions — منشور اخلاقی شاهد'
            : 'Extensions — امتیاز شاهد و JSON'}
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1, lineHeight: 1.7 }}>
          قرارداد: <code>docs/forms/form-spec-extensions-contract.md</code>
        </Typography>
        {form?.key === 'pre_registration.wizard_01_student_profile' ? (
          <StudentPortraitExtensionEditor
            extensionsJson={extensionsJson}
            onChangeExtensionsJson={setExtensionsJson}
            disabled={isReadOnly}
          />
        ) : null}
        {isEthicalCharterExtensionsForm ? (
          <ShahedEthicalCharterExtensionEditor
            extensionsJson={extensionsJson}
            onChangeExtensionsJson={setExtensionsJson}
            disabled={isReadOnly}
          />
        ) : null}
        {isEthicalCharterExtensionsForm ? (
          <Alert severity="warning" sx={{ mb: 2, '& .MuiAlert-message': { width: '100%' } }}>
            <Typography variant="body2" component="div" sx={{ lineHeight: 1.7 }}>
              این فرم <strong>جدول امتیاز (formScoring)</strong> ندارد؛ ویزارد والد متن منشور را فقط از{' '}
              <code dir="ltr">extensions.shahedEthicalCharter</code> می‌خواند. سه باکس متن بالا را پر کنید،{' '}
              <strong>ذخیره</strong> و سپس <strong>انتشار</strong> بزنید. اگر این بخش را نمی‌بینید، همین کارت را به پایین
              اسکرول کنید (بالای لیست سکشن‌های فرم است).
            </Typography>
          </Alert>
        ) : (
          <Alert severity="info" sx={{ mb: 2, '& .MuiAlert-message': { width: '100%' } }}>
            <Typography variant="body2" component="span" sx={{ display: 'block', lineHeight: 1.65 }}>
              <strong>ویرایش جدول معیارها (criteria)</strong> در تب اول «ویرایش بصری» انجام می‌شود؛ نیازی به JSON دستی نیست.
              برای <code>capGroups</code>، <code>documentPolicy</code> و <code>referenceImages</code> از تب «JSON خام» استفاده کنید.
            </Typography>
          </Alert>
        )}
        {!isEthicalCharterExtensionsForm ? (
          <Tabs
            value={extensionsViewTab}
            onChange={(_, v) => setExtensionsViewTab(v)}
            variant="fullWidth"
            sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="۱) ویرایش بصری معیارها" />
            <Tab label="۲) JSON خام extensions" />
          </Tabs>
        ) : null}
        {!isEthicalCharterExtensionsForm && extensionsViewTab === 0 ? (
          <FormScoringCriteriaEditor
            extensionsJson={extensionsJson}
            onChangeExtensionsJson={setExtensionsJson}
            disabled={isReadOnly}
          />
        ) : null}
        {(isEthicalCharterExtensionsForm || extensionsViewTab === 1) ? (
          <TextField
            label={isEthicalCharterExtensionsForm ? 'JSON خام — کل شیء extensions' : undefined}
            value={extensionsJson}
            onChange={(e) => setExtensionsJson(e.target.value)}
            placeholder={
              isEthicalCharterExtensionsForm
                ? '{\n  "shahedEthicalCharter": {\n    "schemaVersion": 1,\n    "textPrimary": "",\n    "textMiddleFirst": "",\n    "textMiddleSecond": ""\n  }\n}\n'
                : '{\n  "formScoring": {\n    "schemaVersion": 1,\n    "criteria": [],\n    "capGroups": []\n  }\n}\n'
            }
            fullWidth
            multiline
            minRows={isEthicalCharterExtensionsForm ? 12 : 10}
            disabled={isReadOnly}
            error={Boolean(extensionsError)}
            helperText={
              extensionsError ||
              (isEthicalCharterExtensionsForm
                ? 'کل شیء extensions؛ معمولاً فقط shahedEthicalCharter لازم است.'
                : 'کل شیء extensions؛ capGroups، documentPolicy و referenceImages را اینجا تنظیم کنید.')
            }
            dir="ltr"
            inputProps={{
              dir: 'ltr',
              spellCheck: false,
              style: {
                textAlign: 'left',
                direction: 'ltr',
              },
            }}
            InputProps={{
              sx: {
                direction: 'ltr',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              },
            }}
            sx={{
              '& textarea, & .MuiInputBase-input, & .MuiOutlinedInput-input': {
                textAlign: 'left !important',
                direction: 'ltr !important',
              },
            }}
          />
        ) : null}
        {(() => {
          const parsed = safeJsonParse(extensionsJson);
          const scoringPreview = parsed.ok ? readFormScoringExtensionPreview(parsed.value) : null;
          if (!scoringPreview) return null;
          return (
            <Accordion
              defaultExpanded={false}
              disableGutters
              elevation={0}
              sx={{ mt: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1, '&:before': { display: 'none' } }}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="body2" fontWeight={700}>
                  پیش‌نمایش خواندنی بلوک امتیاز (formScoring / shahedScoring؛ بدون آپلود واقعی)
                </Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 0 }}>
                <FormScoringExtensionPreviewPanel ext={scoringPreview} />
              </AccordionDetails>
            </Accordion>
          );
        })()}
      </Paper>

      {/* Sections with Drag & Drop */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleSectionDragEnd}
      >
        <SortableContext
          items={sections.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {sections.map((section) => (
            <SortableSection
              key={section.id}
              section={section}
              expanded={expandedSection === section.id}
              onExpand={() => setExpandedSection(expandedSection === section.id ? false : section.id)}
              onEdit={() => handleEditSection(section)}
              onDelete={() => handleDeleteSection(section.id)}
              onAddField={() => handleAddField(section.id)}
              onEditField={(field) => handleEditField(section.id, field)}
              onDeleteField={(fieldId) => handleDeleteField(section.id, fieldId)}
              onReorderFields={(activeId, overId) => handleFieldReorder(section.id, activeId, overId)}
              onShowJson={() => handleOpenSectionJson(section.id)}
              isReadOnly={isReadOnly}
            />
          ))}
        </SortableContext>
      </DndContext>

      {sections.length === 0 && (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <GridViewIcon sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">بخشی تعریف نشده</Typography>
        </Paper>
      )}

      {!isReadOnly && (
        <Button variant="outlined" startIcon={<AddIcon />} onClick={handleAddSection} sx={{ mt: 2 }}>
          بخش جدید
        </Button>
      )}

      {/* ============================================================ */}
      {/* Section Dialog */}
      {/* ============================================================ */}
      <Dialog
        open={sectionDialog.open}
        onClose={() => setSectionDialog({ open: false, section: null })}
        maxWidth={sectionForm.type === 'equipment_table' || sectionForm.type === 'table' || sectionForm.type === 'space_table' ? 'md' : 'xs'}
        fullWidth
      >
        <DialogTitle>{sectionDialog.section ? 'ویرایش بخش' : 'بخش جدید'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              fullWidth size="small" label="عنوان"
              value={sectionForm.title}
              onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
            />
            <TextField
              fullWidth size="small" label="شناسه"
              value={sectionForm.id}
              onChange={(e) => setSectionForm({ ...sectionForm, id: e.target.value })}
              disabled={!!sectionDialog.section}
              dir="ltr"
            />
            <TextField
              fullWidth size="small" label="زیرعنوان"
              value={sectionForm.subtitle || ''}
              onChange={(e) => setSectionForm({ ...sectionForm, subtitle: e.target.value })}
            />
            <TextField
              fullWidth size="small" label="توضیحات"
              value={sectionForm.description || ''}
              onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
              multiline rows={2}
            />
            <Stack direction="row" spacing={2}>
              <FormControl size="small" sx={{ flex: 1 }}>
                <InputLabel>نوع</InputLabel>
                <Select
                  value={sectionForm.type || 'default'}
                  label="نوع"
                  onChange={(e) => {
                    const newType = e.target.value;
                    setSectionForm({ 
                      ...sectionForm, 
                      type: newType,
                      tableColumns: (newType === 'equipment_table' || newType === 'table' || newType === 'space_table') 
                        ? (sectionForm.tableColumns || getDefaultTableColumns())
                        : undefined,
                      rows: newType === 'space_table' ? (sectionForm.rows ?? []) : sectionForm.rows,
                    });
                  }}
                >
                  <MenuItem value="default">پیش‌فرض</MenuItem>
                  <MenuItem value="equipment_table">جدول پویا (ردیف = فیلد)</MenuItem>
                  <MenuItem value="table">جدول</MenuItem>
                  <MenuItem value="space_table">جدول با ردیف‌های ثابت</MenuItem>
                  <MenuItem value="card">کارتی</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ flex: 1 }}>
                <InputLabel>ستون</InputLabel>
                <Select
                  value={sectionForm.columns || 1}
                  label="ستون"
                  onChange={(e) => setSectionForm({ ...sectionForm, columns: e.target.value as 1|2|3|4 })}
                  disabled={sectionForm.type === 'equipment_table' || sectionForm.type === 'table' || sectionForm.type === 'space_table'}
                >
                  <MenuItem value={1}>۱</MenuItem>
                  <MenuItem value={2}>۲</MenuItem>
                  <MenuItem value={3}>۳</MenuItem>
                  <MenuItem value={4}>۴</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            {/* Table Columns Editor - for table types */}
            {(sectionForm.type === 'equipment_table' || sectionForm.type === 'table' || sectionForm.type === 'space_table') && (
              <Box sx={{ mt: 2 }}>
                <Divider sx={{ mb: 2 }} />
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
                  ستون‌های جدول
                </Typography>
                <Alert severity="info" sx={{ mb: 2, fontSize: 12 }}>
                  {sectionForm.type === 'space_table'
                    ? 'ستون‌ها عناوین جدول هستند. ردیف‌ها را در بخش «ردیف‌ها» زیر همین باکس تنظیم کنید.'
                    : sectionForm.type === 'equipment_table'
                      ? 'هر ردیف یک فیلد است. برای قوانین (مثلاً ظرفیت ۱–۳۰۰ → نیاز چاپگر ۱، یا جمع موجود+تأمین=نیاز) روی ردیف کلیک کنید؛ دیالوگ فیلد با تب «شرطی» باز می‌شود.'
                      : 'هر ردیف جدول یک فیلد است. ستون‌ها تعیین می‌کنند که هر فیلد چه مقادیری داشته باشد.'}
                </Alert>
                
                {(sectionForm.tableColumns || []).map((col, colIndex) => (
                  <Paper key={colIndex} variant="outlined" sx={{ p: 1.5, mb: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <TextField
                        size="small"
                        label="شناسه"
                        value={col.id}
                        onChange={(e) => {
                          const newCols = [...(sectionForm.tableColumns || [])];
                          newCols[colIndex] = { ...col, id: e.target.value };
                          setSectionForm({ ...sectionForm, tableColumns: newCols });
                        }}
                        sx={{ width: 100 }}
                        dir="ltr"
                      />
                      <TextField
                        size="small"
                        label="عنوان"
                        value={col.label}
                        onChange={(e) => {
                          const newCols = [...(sectionForm.tableColumns || [])];
                          newCols[colIndex] = { ...col, label: e.target.value };
                          setSectionForm({ ...sectionForm, tableColumns: newCols });
                        }}
                        sx={{ width: 100 }}
                      />
                      <FormControl size="small" sx={{ minWidth: 120 }}>
                        <InputLabel>نوع</InputLabel>
                        <Select
                          value={['label', 'number', 'text', 'boolean', 'select'].includes(col.type || '') ? (col.type || 'text') : 'text'}
                          label="نوع"
                          onChange={(e) => {
                            const newType = e.target.value as TableColumnConfig['type'];
                            const newCols = [...(sectionForm.tableColumns || [])];
                            newCols[colIndex] = {
                              ...col,
                              type: newType,
                              options: newType === 'select' ? (col.options?.length ? col.options : [{ label: 'گزینه ۱', value: '1' }, { label: 'گزینه ۲', value: '2' }]) : col.options,
                            };
                            setSectionForm({ ...sectionForm, tableColumns: newCols });
                          }}
                        >
                          <MenuItem value="label">برچسب</MenuItem>
                          <MenuItem value="number">عدد</MenuItem>
                          <MenuItem value="text">متن</MenuItem>
                          <MenuItem value="boolean">بله/خیر</MenuItem>
                          <MenuItem value="select">لیست (انتخاب)</MenuItem>
                        </Select>
                      </FormControl>
                      <TextField
                        size="small"
                        label="عرض"
                        value={col.width || ''}
                        onChange={(e) => {
                          const newCols = [...(sectionForm.tableColumns || [])];
                          newCols[colIndex] = { ...col, width: e.target.value };
                          setSectionForm({ ...sectionForm, tableColumns: newCols });
                        }}
                        sx={{ width: 70 }}
                        placeholder="25%"
                        dir="ltr"
                      />
                      {col.type === 'number' && (
                        <>
                          <FormControlLabel
                            control={
                              <Switch 
                                size="small" 
                                checked={col.showButtons !== false}
                                onChange={(e) => {
                                  const newCols = [...(sectionForm.tableColumns || [])];
                                  newCols[colIndex] = { ...col, showButtons: e.target.checked };
                                  setSectionForm({ ...sectionForm, tableColumns: newCols });
                                }}
                              />
                            }
                            label="+/-"
                            sx={{ m: 0, '& .MuiTypography-root': { fontSize: 12 } }}
                          />
                          <TextField
                            size="small"
                            label="گام"
                            type="number"
                            value={col.step || 1}
                            onChange={(e) => {
                              const newCols = [...(sectionForm.tableColumns || [])];
                              newCols[colIndex] = { ...col, step: parseInt(e.target.value) || 1 };
                              setSectionForm({ ...sectionForm, tableColumns: newCols });
                            }}
                            sx={{ width: 60 }}
                            inputProps={{ min: 1 }}
                          />
                          <FormControl size="small" sx={{ width: 100 }}>
                            <InputLabel>وابسته به</InputLabel>
                            <Select
                              value={col.dependsOn || ''}
                              label="وابسته به"
                              onChange={(e) => {
                                const newCols = [...(sectionForm.tableColumns || [])];
                                newCols[colIndex] = { ...col, dependsOn: e.target.value || undefined };
                                setSectionForm({ ...sectionForm, tableColumns: newCols });
                              }}
                            >
                              <MenuItem value="">-</MenuItem>
                              {(sectionForm.tableColumns || [])
                                .filter((c, i) => i !== colIndex && c.type === 'number')
                                .map((c) => (
                                  <MenuItem key={c.id} value={c.id}>{c.label}</MenuItem>
                                ))}
                            </Select>
                          </FormControl>
                        </>
                      )}
                      {col.type === 'select' && (
                        <Box sx={{ width: '100%', mt: 1 }}>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>گزینه‌های لیست</Typography>
                          <Stack spacing={0.5}>
                            {(col.options ?? []).map((opt, optIdx) => (
                              <Stack key={optIdx} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                <TextField
                                  size="small"
                                  placeholder="مقدار"
                                  value={typeof opt.value === 'string' ? opt.value : String(opt.value)}
                                  onChange={(e) => {
                                    const newOpts = [...(col.options ?? [])];
                                    newOpts[optIdx] = { ...opt, value: e.target.value };
                                    const newCols = [...(sectionForm.tableColumns || [])];
                                    newCols[colIndex] = { ...col, options: newOpts };
                                    setSectionForm({ ...sectionForm, tableColumns: newCols });
                                  }}
                                  sx={{ width: 90 }}
                                  dir="ltr"
                                />
                                <TextField
                                  size="small"
                                  placeholder="برچسب"
                                  value={opt.label}
                                  onChange={(e) => {
                                    const newOpts = [...(col.options ?? [])];
                                    newOpts[optIdx] = { ...opt, label: e.target.value };
                                    const newCols = [...(sectionForm.tableColumns || [])];
                                    newCols[colIndex] = { ...col, options: newOpts };
                                    setSectionForm({ ...sectionForm, tableColumns: newCols });
                                  }}
                                  sx={{ flex: 1, minWidth: 100 }}
                                />
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => {
                                    const newOpts = (col.options ?? []).filter((_, i) => i !== optIdx);
                                    const newCols = [...(sectionForm.tableColumns || [])];
                                    newCols[colIndex] = { ...col, options: newOpts };
                                    setSectionForm({ ...sectionForm, tableColumns: newCols });
                                  }}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Stack>
                            ))}
                          </Stack>
                          <Button
                            size="small"
                            startIcon={<AddIcon />}
                            onClick={() => {
                              const newOpts = [...(col.options ?? []), { label: `گزینه ${(col.options?.length ?? 0) + 1}`, value: `opt_${Date.now()}` }];
                              const newCols = [...(sectionForm.tableColumns || [])];
                              newCols[colIndex] = { ...col, options: newOpts };
                              setSectionForm({ ...sectionForm, tableColumns: newCols });
                            }}
                            sx={{ mt: 0.5 }}
                          >
                            افزودن گزینه
                          </Button>
                        </Box>
                      )}
                      <IconButton 
                        size="small" 
                        color="error"
                        onClick={() => {
                          const newCols = (sectionForm.tableColumns || []).filter((_, i) => i !== colIndex);
                          setSectionForm({ ...sectionForm, tableColumns: newCols });
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Paper>
                ))}
                
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => {
                    const newCols = [...(sectionForm.tableColumns || []), { 
                      id: `col_${Date.now()}`, 
                      label: 'ستون جدید', 
                      type: 'number' as const,
                      width: '20%',
                      editable: true,
                      showButtons: true,
                    }];
                    setSectionForm({ ...sectionForm, tableColumns: newCols });
                  }}
                >
                  افزودن ستون
                </Button>
              </Box>
            )}

            {/* بخش اعتبارسنجی جمع ردیف: مقدار از spec خوانده/نوشته می‌شود؛ ران‌تایم همان spec را می‌خواند و اعمال می‌کند */}
            {(sectionForm.type === 'equipment_table' || sectionForm.rowSumValidation != null) && (
              <Box sx={{ mt: 2 }}>
                <Divider sx={{ mb: 2 }} />
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
                  اعتبارسنجی جمع ردیف
                </Typography>
                <Alert severity="info" sx={{ mb: 1, fontSize: 12 }}>
                  اگر پر شود، در زمان ارسال فرم بررسی می‌شود: جمع (موجود + تأمین امانی + تأمین خرید) برابر نیاز باشد. مقدار ذخیره در ساخت فرم و در ران‌تایم از همان spec خوانده می‌شود.
                </Alert>
                <TextField
                  size="small"
                  fullWidth
                  label="پیام خطا (در صورت عدم برابری) — از spec"
                  value={sectionForm.rowSumValidation?.message ?? ''}
                  onChange={(e) =>
                    setSectionForm({
                      ...sectionForm,
                      rowSumValidation: {
                        ...sectionForm.rowSumValidation,
                        message: e.target.value || undefined,
                      },
                    })
                  }
                  placeholder="جمع موجود + تأمین (امانی) + تأمین (خرید) باید برابر نیاز باشد"
                />
              </Box>
            )}

            {/* Space table rows editor */}
            {sectionForm.type === 'space_table' && (
              <Box sx={{ mt: 2 }}>
                <Divider sx={{ mb: 2 }} />
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
                  ردیف‌ها
                </Typography>
                <Alert severity="info" sx={{ mb: 2, fontSize: 12 }}>
                  هر ردیف یک سطر در جدول است. شناسه و عنوان هر سطر را تنظیم کنید.
                </Alert>
                <Stack spacing={1}>
                  {(sectionForm.rows ?? []).map((row, rowIndex) => (
                    <Paper key={row.id} variant="outlined" sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <TextField
                        size="small"
                        label="شناسه"
                        value={row.id}
                        onChange={(e) => {
                          const newRows = [...(sectionForm.rows ?? [])];
                          newRows[rowIndex] = { ...row, id: e.target.value };
                          setSectionForm({ ...sectionForm, rows: newRows });
                        }}
                        sx={{ width: 140 }}
                        dir="ltr"
                      />
                      <TextField
                        size="small"
                        label="عنوان"
                        value={row.label ?? ''}
                        onChange={(e) => {
                          const newRows = [...(sectionForm.rows ?? [])];
                          newRows[rowIndex] = { ...row, label: e.target.value };
                          setSectionForm({ ...sectionForm, rows: newRows });
                        }}
                        sx={{ flex: 1, minWidth: 120 }}
                      />
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => {
                          const newRows = (sectionForm.rows ?? []).filter((_, i) => i !== rowIndex);
                          setSectionForm({ ...sectionForm, rows: newRows });
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Paper>
                  ))}
                </Stack>
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => {
                    const id = `row_${Date.now()}`;
                    const newRows = [...(sectionForm.rows ?? []), { id, label: 'ردیف جدید' }];
                    setSectionForm({ ...sectionForm, rows: newRows });
                  }}
                  sx={{ mt: 1 }}
                >
                  افزودن ردیف
                </Button>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSectionDialog({ open: false, section: null })}>انصراف</Button>
          <Button variant="contained" onClick={handleSaveSection} disabled={!sectionForm.title}>ذخیره</Button>
        </DialogActions>
      </Dialog>

      {/* ============================================================ */}
      {/* Field Dialog */}
      {/* ============================================================ */}
      <Dialog
        open={fieldDialog.open}
        onClose={() => setFieldDialog({ open: false, sectionId: '', field: null, activeTab: 0 })}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2 } }}
      >
        <DialogTitle sx={{ pb: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{
              width: 36, height: 36, borderRadius: 1.5,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'primary.main',
            }}>
              {getFieldTypeInfo(fieldForm.type).icon}
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>
                {fieldDialog.field ? 'ویرایش فیلد' : 'فیلد جدید'}
              </Typography>
              {fieldForm.label && (
                <Typography variant="caption" color="text.secondary">{fieldForm.label}</Typography>
              )}
            </Box>
          </Box>
        </DialogTitle>
        
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 3 }}>
          <Tabs
            value={fieldDialog.activeTab}
            onChange={(_, v) => setFieldDialog({ ...fieldDialog, activeTab: v })}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab label="اصلی" icon={<SettingsIcon />} iconPosition="start" sx={{ minHeight: 48 }} />
            <Tab label="اعتبارسنجی" icon={<RuleIcon />} iconPosition="start" sx={{ minHeight: 48 }} />
            <Tab label="ظاهر" icon={<TuneIcon />} iconPosition="start" sx={{ minHeight: 48 }} />
            <Tab
              label={((fieldForm.dependencies?.length ?? 0) > 0)
                ? `شرطی (${(fieldForm.dependencies as unknown[]).length})`
                : 'شرطی'}
              icon={<DependencyIcon />}
              iconPosition="start"
              sx={{ minHeight: 48 }}
            />
          </Tabs>
        </Box>

        <DialogContent sx={{ pt: 0 }}>
          {/* Live Preview - Sticky */}
          <Paper 
            variant="outlined" 
            sx={{ 
              p: 2, 
              mt: 2, 
              mb: 1, 
              bgcolor: alpha(theme.palette.background.default, 0.98), 
              borderStyle: 'dashed',
              borderColor: 'primary.main',
              position: 'sticky',
              top: -24,
              zIndex: 100,
              backdropFilter: 'blur(10px)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            }}
          >
            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
              <PreviewIcon fontSize="small" color="primary" />
              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mr: 1 }}>
                پیش‌نمایش زنده
              </Typography>
              
              {/* Field Type Chip */}
              <Chip 
                label={FIELD_TYPES.find(t => t.value === fieldForm.type)?.label || fieldForm.type} 
                size="small" 
                color="primary" 
                sx={{ height: 18, fontSize: 10 }} 
              />
              
              {/* Width Chip */}
              {fieldForm.width && fieldForm.width !== 'full' && (
                <Chip 
                  label={`📐 ${fieldForm.width === 'half' ? '½' : fieldForm.width === 'third' ? '⅓' : '¼'}`} 
                  size="small" 
                  variant="outlined" 
                  sx={{ height: 18, fontSize: 10 }} 
                />
              )}
              
              {/* Basic State Chips */}
              {fieldForm.required && (
                <Chip label="⭐ الزامی" size="small" color="error" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.readonly && (
                <Chip label="🔒 فقط خواندنی" size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.hidden && (
                <Chip label="👁️‍🗨️ مخفی" size="small" color="warning" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.disabled && (
                <Chip label="🚫 غیرفعال" size="small" variant="outlined" sx={{ height: 18, fontSize: 10, color: 'text.disabled' }} />
              )}
              
              {/* Default Value Chip */}
              {fieldForm.defaultValue && (
                <Tooltip title={`مقدار پیش‌فرض: ${fieldForm.defaultValue}`}>
                  <Chip label="📋 پیش‌فرض" size="small" color="info" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
                </Tooltip>
              )}
              
              {/* Appearance Chips */}
              {fieldForm.size && fieldForm.size !== 'medium' && (
                <Chip label={fieldForm.size === 'small' ? '🔹 کوچک' : '🔶 بزرگ'} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.variant && fieldForm.variant !== 'outlined' && (
                <Chip label={fieldForm.variant === 'filled' ? 'پر شده' : 'ساده'} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.color && fieldForm.color !== 'primary' && (
                <Chip label={fieldForm.color} size="small" color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'} sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.icon && (
                <Chip label={`${getIconEmoji(fieldForm.icon)} آیکون`} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              
              {/* Number Field Specific */}
              {fieldForm.type === 'number' && fieldForm.step && fieldForm.step !== 1 && (
                <Chip label={`🔢 گام: ${fieldForm.step}`} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.type === 'number' && fieldForm.showButtons === false && (
                <Chip label="بدون +/-" size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.thousandSeparator && (
                <Chip label="جداکننده" size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.persianDigits && (
                <Chip label="فارسی" size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              
              {/* Textarea Specific */}
              {fieldForm.type === 'textarea' && (
                <Chip label={`📝 ${fieldForm.minRows || 3}-${fieldForm.maxRows || 10} سطر`} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              
              {/* Options / DataSource for select/radio/checkbox */}
              {['select', 'radio', 'checkbox'].includes(fieldForm.type) && fieldForm.dataSource && (
                <Chip label="دیتاسورس (API)" size="small" color="primary" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {['select', 'radio', 'checkbox'].includes(fieldForm.type) && !fieldForm.dataSource && (fieldForm.options || []).length > 0 && (
                <Chip label={`📋 ${(fieldForm.options || []).length} گزینه`} size="small" color="info" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              
              {/* Validation Chips */}
              {(fieldForm.min !== undefined || fieldForm.validation?.min !== undefined) && (
                <Chip label={`⬇️ min: ${fieldForm.min ?? fieldForm.validation?.min}`} size="small" color="warning" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {(fieldForm.max !== undefined || fieldForm.validation?.max !== undefined) && (
                <Chip label={`⬆️ max: ${fieldForm.max ?? fieldForm.validation?.max}`} size="small" color="warning" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.minLength !== undefined && (
                <Chip label={`📏 طول≥${fieldForm.minLength}`} size="small" color="warning" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.maxLength !== undefined && (
                <Chip label={`📐 طول≤${fieldForm.maxLength}`} size="small" color="warning" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              {fieldForm.validation?.pattern && (
                <Chip label="🔍 Regex" size="small" color="secondary" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
              )}
              
              {/* Validation Rules Count */}
              {fieldForm.validation?.rules && (fieldForm.validation.rules as unknown[]).length > 0 && (
                <Tooltip title={(fieldForm.validation.rules as Array<{type: string}>).map(r => {
                  const config = VALIDATION_RULES_CONFIG.find(c => c.type === r.type);
                  return config ? `${config.icon} ${config.label}` : r.type;
                }).join('، ')}>
                  <Chip 
                    label={`✓ ${(fieldForm.validation.rules as unknown[]).length} قانون`} 
                    size="small" 
                    color="success"
                    sx={{ height: 18, fontSize: 10 }} 
                  />
                </Tooltip>
              )}
              
              {/* Dependencies Chip */}
              {fieldForm.dependencies && (fieldForm.dependencies as unknown[]).length > 0 && (
                <Chip 
                  label={`🔗 ${(fieldForm.dependencies as unknown[]).length} شرط`} 
                  size="small" 
                  color="info" 
                  sx={{ height: 18, fontSize: 10 }} 
                />
              )}
            </Stack>
            
            {/* Validation Summary Row */}
            {fieldForm.validation?.rules && (fieldForm.validation.rules as unknown[]).length > 0 && (
              <Box sx={{ mb: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {(fieldForm.validation.rules as Array<{type: string; value?: unknown}>).slice(0, 5).map((rule, idx) => {
                  const config = VALIDATION_RULES_CONFIG.find(c => c.type === rule.type);
                  return (
                    <Chip
                      key={idx}
                      label={`${config?.icon || '📋'} ${config?.label || rule.type}${rule.value ? `: ${rule.value}` : ''}`}
                      size="small"
                      variant="filled"
                      color="default"
                      sx={{ height: 20, fontSize: 9, bgcolor: alpha(theme.palette.success.main, 0.1) }}
                    />
                  );
                })}
                {(fieldForm.validation.rules as unknown[]).length > 5 && (
                  <Chip
                    label={`+${(fieldForm.validation.rules as unknown[]).length - 5} قانون دیگر`}
                    size="small"
                    variant="outlined"
                    sx={{ height: 20, fontSize: 9 }}
                  />
                )}
              </Box>
            )}
            {/* Hidden field indicator */}
            {fieldForm.hidden && (
              <Alert severity="warning" sx={{ mb: 1, py: 0.5 }} icon={<span>👁️‍🗨️</span>}>
                <Typography variant="caption">این فیلد مخفی است و به کاربر نمایش داده نمی‌شود</Typography>
              </Alert>
            )}
            
            <Box sx={{ 
              width: fieldForm.width === 'full' ? '100%' : 
                     fieldForm.width === 'half' ? '50%' : 
                     fieldForm.width === 'third' ? '33%' : 
                     fieldForm.width === 'quarter' ? '25%' : '100%',
              minWidth: 150,
              opacity: fieldForm.hidden ? 0.4 : 1,
              filter: fieldForm.hidden ? 'grayscale(0.5)' : 'none',
            }}>
              {fieldForm.type === 'boolean' || fieldForm.type === 'switch' ? (
                <FormControlLabel
                  control={
                    <Switch 
                      size={fieldForm.size === 'small' ? 'small' : 'medium'} 
                      disabled={fieldForm.disabled}
                      defaultChecked={fieldForm.defaultValue === true || fieldForm.defaultValue === 'true'}
                      color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                    />
                  }
                  label={
                    <Box>
                      <Typography variant="body2">{fieldForm.label || 'برچسب فیلد'}{fieldForm.required && ' *'}</Typography>
                      {fieldForm.description && (
                        <Typography variant="caption" color="text.secondary">{fieldForm.description}</Typography>
                      )}
                    </Box>
                  }
                />
              ) : fieldForm.type === 'select' ? (
                <FormControl 
                  fullWidth 
                  size={fieldForm.size === 'small' ? 'small' : 'medium'} 
                  disabled={fieldForm.disabled}
                  variant={fieldForm.variant as 'outlined' | 'filled' | 'standard' || 'outlined'}
                  color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                >
                  <InputLabel>{fieldForm.label || 'برچسب فیلد'}{fieldForm.required && ' *'}</InputLabel>
                  <Select
                    label={`${fieldForm.label || 'برچسب فیلد'}${fieldForm.required ? ' *' : ''}`}
                    value={fieldForm.defaultValue || ''}
                  >
                    {(fieldForm.options || []).map((opt, i) => (
                      <MenuItem key={i} value={typeof opt === 'string' ? opt : opt.value}>
                        {typeof opt === 'string' ? opt : opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {fieldForm.description && (
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      {fieldForm.description}
                    </Typography>
                  )}
                </FormControl>
              ) : fieldForm.type === 'textarea' ? (
                <TextField
                  fullWidth
                  size={fieldForm.size === 'small' ? 'small' : 'medium'}
                  variant={fieldForm.variant as 'outlined' | 'filled' | 'standard' || 'outlined'}
                  color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                  multiline
                  minRows={fieldForm.minRows || 3}
                  maxRows={fieldForm.maxRows || 10}
                  label={`${fieldForm.label || 'برچسب فیلد'}${fieldForm.required ? ' *' : ''}`}
                  placeholder={fieldForm.placeholder}
                  defaultValue={fieldForm.defaultValue as string || ''}
                  helperText={
                    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      {fieldForm.description && <span>{fieldForm.description}</span>}
                      {(fieldForm.minLength !== undefined || fieldForm.maxLength !== undefined) && (
                        <span style={{ fontSize: 10, color: '#666' }}>
                          {fieldForm.minLength !== undefined && `طول حداقل: ${fieldForm.minLength}`}
                          {fieldForm.minLength !== undefined && fieldForm.maxLength !== undefined && ' | '}
                          {fieldForm.maxLength !== undefined && `طول حداکثر: ${fieldForm.maxLength}`}
                        </span>
                      )}
                      {fieldForm.validation?.pattern && (
                        <span style={{ fontSize: 10, color: '#9c27b0' }}>🔍 الگوی اعتبارسنجی فعال</span>
                      )}
                      {fieldForm.validation?.rules && (fieldForm.validation.rules as unknown[]).length > 0 && (
                        <span style={{ fontSize: 10, color: '#2e7d32' }}>
                          ✓ {(fieldForm.validation.rules as unknown[]).length} قانون اعتبارسنجی فعال
                        </span>
                      )}
                    </Box>
                  }
                  disabled={fieldForm.disabled}
                  InputProps={{
                    readOnly: fieldForm.readonly,
                    startAdornment: fieldForm.prefix ? <Typography variant="body2" sx={{ mr: 0.5, color: 'text.secondary' }}>{fieldForm.prefix}</Typography> : undefined,
                    endAdornment: fieldForm.suffix ? <Typography variant="body2" sx={{ ml: 0.5, color: 'text.secondary' }}>{fieldForm.suffix}</Typography> : undefined,
                  }}
                  inputProps={{
                    minLength: fieldForm.minLength,
                    maxLength: fieldForm.maxLength,
                  }}
                  sx={{
                    '& .MuiInputBase-input': {
                      textAlign: fieldForm.textAlign || 'right',
                      direction: fieldForm.dir || 'rtl',
                    },
                    ...(fieldForm.resizable === false && {
                      '& textarea': { resize: 'none' },
                    }),
                  }}
                />
              ) : fieldForm.type === 'radio' ? (
                <FormControl component="fieldset" disabled={fieldForm.disabled}>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    {fieldForm.label || 'برچسب فیلد'}{fieldForm.required && ' *'}
                  </Typography>
                  <Stack direction={fieldForm.layout === 'horizontal' ? 'row' : 'column'} spacing={1}>
                    {(fieldForm.options || [{ value: '1', label: 'گزینه ۱' }, { value: '2', label: 'گزینه ۲' }]).map((opt, i) => (
                      <FormControlLabel
                        key={i}
                        control={<Switch size="small" color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'} />}
                        label={typeof opt === 'string' ? opt : opt.label}
                      />
                    ))}
                  </Stack>
                  {fieldForm.description && (
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      {fieldForm.description}
                    </Typography>
                  )}
                </FormControl>
              ) : fieldForm.type === 'checkbox' ? (
                <FormControlLabel
                  control={
                    <Switch 
                      size={fieldForm.size === 'small' ? 'small' : 'medium'} 
                      disabled={fieldForm.disabled}
                      color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                    />
                  }
                  label={
                    <Box>
                      <Typography variant="body2">{fieldForm.label || 'برچسب فیلد'}{fieldForm.required && ' *'}</Typography>
                      {fieldForm.description && (
                        <Typography variant="caption" color="text.secondary">{fieldForm.description}</Typography>
                      )}
                    </Box>
                  }
                />
              ) : fieldForm.type === 'date' ? (
                <TextField
                  fullWidth
                  size={fieldForm.size === 'small' ? 'small' : 'medium'}
                  variant={fieldForm.variant as 'outlined' | 'filled' | 'standard' || 'outlined'}
                  color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                  type="date"
                  label={`${fieldForm.label || 'برچسب فیلد'}${fieldForm.required ? ' *' : ''}`}
                  defaultValue={fieldForm.defaultValue as string || ''}
                  helperText={fieldForm.description}
                  disabled={fieldForm.disabled}
                  InputLabelProps={{ shrink: true }}
                />
              ) : fieldForm.type === 'time' ? (
                <TextField
                  fullWidth
                  size={fieldForm.size === 'small' ? 'small' : 'medium'}
                  variant={fieldForm.variant as 'outlined' | 'filled' | 'standard' || 'outlined'}
                  color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                  type="time"
                  label={`${fieldForm.label || 'برچسب فیلد'}${fieldForm.required ? ' *' : ''}`}
                  defaultValue={fieldForm.defaultValue as string || ''}
                  helperText={fieldForm.description}
                  disabled={fieldForm.disabled}
                  InputLabelProps={{ shrink: true }}
                />
              ) : fieldForm.type === 'file' ? (
                <Box>
                  <Typography variant="body2" sx={{ mb: 0.5 }}>
                    {fieldForm.label || 'برچسب فیلد'}{fieldForm.required && ' *'}
                  </Typography>
                  <Button
                    variant="outlined"
                    component="label"
                    disabled={fieldForm.disabled}
                    fullWidth
                    sx={{ justifyContent: 'flex-start', textTransform: 'none' }}
                  >
                    📁 انتخاب فایل{fieldForm.multiple ? '‌ها' : ''}
                  </Button>
                  {fieldForm.description && (
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                      {fieldForm.description}
                    </Typography>
                  )}
                  {fieldForm.accept && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      فرمت‌های مجاز: {fieldForm.accept}
                    </Typography>
                  )}
                </Box>
              ) : (
                <TextField
                  fullWidth
                  size={fieldForm.size === 'small' ? 'small' : 'medium'}
                  variant={fieldForm.variant as 'outlined' | 'filled' | 'standard' || 'outlined'}
                  color={fieldForm.color as 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' || 'primary'}
                  type={fieldForm.type === 'number' ? 'number' : fieldForm.type === 'email' ? 'email' : fieldForm.type === 'tel' ? 'tel' : fieldForm.type === 'url' ? 'url' : 'text'}
                  label={`${fieldForm.label || 'برچسب فیلد'}${fieldForm.required ? ' *' : ''}`}
                  placeholder={fieldForm.placeholder || (fieldForm.validation?.pattern ? '(الگو فعال)' : '')}
                  defaultValue={fieldForm.defaultValue as string || ''}
                  helperText={
                    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      {fieldForm.description && <span>{fieldForm.description}</span>}
                      {fieldForm.type === 'number' && (fieldForm.min !== undefined || fieldForm.max !== undefined) && (
                        <span style={{ fontSize: 10, color: '#666' }}>
                          {fieldForm.min !== undefined && `حداقل: ${fieldForm.min}`}
                          {fieldForm.min !== undefined && fieldForm.max !== undefined && ' | '}
                          {fieldForm.max !== undefined && `حداکثر: ${fieldForm.max}`}
                          {fieldForm.step && fieldForm.step !== 1 && ` | گام: ${fieldForm.step}`}
                        </span>
                      )}
                      {(fieldForm.minLength !== undefined || fieldForm.maxLength !== undefined) && (
                        <span style={{ fontSize: 10, color: '#666' }}>
                          {fieldForm.minLength !== undefined && `طول حداقل: ${fieldForm.minLength}`}
                          {fieldForm.minLength !== undefined && fieldForm.maxLength !== undefined && ' | '}
                          {fieldForm.maxLength !== undefined && `طول حداکثر: ${fieldForm.maxLength}`}
                        </span>
                      )}
                      {fieldForm.validation?.pattern && (
                        <span style={{ fontSize: 10, color: '#9c27b0' }}>🔍 الگوی اعتبارسنجی فعال</span>
                      )}
                      {fieldForm.validation?.rules && (fieldForm.validation.rules as unknown[]).length > 0 && (
                        <span style={{ fontSize: 10, color: '#2e7d32' }}>
                          ✓ {(fieldForm.validation.rules as unknown[]).length} قانون اعتبارسنجی فعال
                        </span>
                      )}
                    </Box>
                  }
                  disabled={fieldForm.disabled}
                  InputProps={{
                    readOnly: fieldForm.readonly,
                    startAdornment: (fieldForm.icon && fieldForm.iconPosition !== 'end') || fieldForm.prefix ? (
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mr: 0.5 }}>
                        {fieldForm.icon && fieldForm.iconPosition !== 'end' && (
                          <Typography variant="body1">{getIconEmoji(fieldForm.icon)}</Typography>
                        )}
                        {fieldForm.prefix && (
                          <Typography variant="body2" color="text.secondary">{fieldForm.prefix}</Typography>
                        )}
                      </Stack>
                    ) : undefined,
                    endAdornment: (fieldForm.icon && fieldForm.iconPosition === 'end') || fieldForm.suffix ? (
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ ml: 0.5 }}>
                        {fieldForm.suffix && (
                          <Typography variant="body2" color="text.secondary">{fieldForm.suffix}</Typography>
                        )}
                        {fieldForm.icon && fieldForm.iconPosition === 'end' && (
                          <Typography variant="body1">{getIconEmoji(fieldForm.icon)}</Typography>
                        )}
                      </Stack>
                    ) : undefined,
                  }}
                  inputProps={{
                    inputMode: fieldForm.inputMode as React.HTMLAttributes<HTMLInputElement>['inputMode'],
                    min: fieldForm.type === 'number' ? fieldForm.min : undefined,
                    max: fieldForm.type === 'number' ? fieldForm.max : undefined,
                    step: fieldForm.type === 'number' ? fieldForm.step : undefined,
                    minLength: fieldForm.minLength,
                    maxLength: fieldForm.maxLength,
                    pattern: fieldForm.validation?.pattern,
                    style: {
                      textAlign: fieldForm.textAlign || 'right',
                      direction: fieldForm.dir === 'ltr' ? 'ltr' : fieldForm.dir === 'rtl' ? 'rtl' : undefined,
                    },
                  }}
                />
              )}
            </Box>
          </Paper>

          {/* Tab 0: Basic */}
          <TabPanel value={fieldDialog.activeTab} index={0}>
            <Stack spacing={2}>
              {/* Section 1: Field Type Selection */}
              <Paper variant="outlined" sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CategoryIcon fontSize="small" color="primary" />
                  نوع فیلد
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {FIELD_TYPES.map((t) => (
                    <Chip
                      key={t.value}
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {t.icon}
                          <span>{t.label}</span>
                        </Box>
                      }
                      onClick={() => setFieldForm({ ...fieldForm, type: t.value })}
                      variant={fieldForm.type === t.value ? 'filled' : 'outlined'}
                      color={fieldForm.type === t.value ? 'primary' : 'default'}
                      sx={{ 
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        '&:hover': { 
                          bgcolor: fieldForm.type === t.value ? undefined : alpha(theme.palette.primary.main, 0.1),
                          transform: 'scale(1.02)',
                        },
                      }}
                    />
                  ))}
                </Box>
                {/* Field type description */}
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                  {fieldForm.type === 'text' && '📝 فیلد متنی ساده برای ورود متن کوتاه'}
                  {fieldForm.type === 'number' && '🔢 فیلد عددی با امکان تعیین محدوده و step'}
                  {fieldForm.type === 'boolean' && '✓ سوئیچ بله/خیر برای انتخاب دودویی'}
                  {fieldForm.type === 'select' && '📋 لیست کشویی برای انتخاب از بین گزینه‌ها'}
                  {fieldForm.type === 'radio' && '⚪ دکمه‌های رادیویی برای انتخاب یک گزینه'}
                  {fieldForm.type === 'checkbox' && '☑️ چک‌باکس‌ها برای انتخاب چندگانه'}
                  {fieldForm.type === 'textarea' && '📄 فیلد متنی چند سطری برای متن‌های بلند'}
                  {fieldForm.type === 'date' && '📅 انتخابگر تاریخ شمسی'}
                  {fieldForm.type === 'time' && '⏰ انتخابگر زمان'}
                  {fieldForm.type === 'email' && '📧 فیلد ایمیل با اعتبارسنجی خودکار'}
                  {fieldForm.type === 'tel' && '📞 فیلد شماره تلفن'}
                  {fieldForm.type === 'url' && '🔗 فیلد لینک وب'}
                  {fieldForm.type === 'file' && '📁 آپلود فایل'}
                  {fieldForm.type === 'equipment_row' && '📊 ردیف جدول پویا'}
                </Typography>
              </Paper>

              {/* Section 2: Basic Information */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <InfoIcon fontSize="small" color="primary" />
                  اطلاعات اصلی
                </Typography>
                <Stack spacing={2}>
                  <Stack direction="row" spacing={2}>
                    <TextField
                      fullWidth 
                      size="small" 
                      label="برچسب فیلد"
                      required
                      value={fieldForm.label}
                      onChange={(e) => setFieldForm({ ...fieldForm, label: e.target.value })}
                      helperText="نام فیلد که به کاربر نمایش داده می‌شود"
                      InputProps={{
                        startAdornment: <LabelIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
                      }}
                    />
                    <TextField
                      fullWidth 
                      size="small" 
                      label="شناسه (ID)"
                      value={fieldForm.id}
                      onChange={(e) => setFieldForm({ ...fieldForm, id: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })}
                      disabled={!!fieldDialog.field}
                      dir="ltr"
                      helperText={fieldDialog.field ? 'شناسه قابل تغییر نیست' : 'فقط حروف انگلیسی، اعداد و _'}
                      InputProps={{
                        startAdornment: <CodeIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
                      }}
                    />
                  </Stack>

                  <TextField
                    fullWidth 
                    size="small" 
                    label="توضیحات / راهنما"
                    multiline
                    minRows={2}
                    maxRows={4}
                    value={fieldForm.description || ''}
                    onChange={(e) => setFieldForm({ ...fieldForm, description: e.target.value })}
                    helperText="متن راهنما که زیر فیلد نمایش داده می‌شود"
                    InputProps={{
                      startAdornment: <HelpIcon fontSize="small" sx={{ mr: 1, mt: 0.5, color: 'text.secondary', alignSelf: 'flex-start' }} />,
                    }}
                  />

                  <Stack direction="row" spacing={2}>
                    <TextField
                      fullWidth 
                      size="small" 
                      label="متن جایگزین (Placeholder)"
                      value={fieldForm.placeholder || ''}
                      onChange={(e) => setFieldForm({ ...fieldForm, placeholder: e.target.value })}
                      helperText="متنی که قبل از ورود داده نمایش داده می‌شود"
                    />
                    <TextField
                      fullWidth 
                      size="small" 
                      label="مقدار پیش‌فرض"
                      value={(fieldForm.defaultValue as string) || ''}
                      onChange={(e) => setFieldForm({ ...fieldForm, defaultValue: e.target.value })}
                      helperText="مقداری که هنگام بارگذاری فرم پر می‌شود"
                    />
                  </Stack>
                </Stack>
              </Paper>

              {/* Section: Default value source — static, context, or API */}
              <Paper variant="outlined" sx={{ p: 2, borderColor: 'success.main', borderStyle: 'dashed' }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <LabelIcon fontSize="small" color="success" />
                  منبع مقدار اولیه
                  {fieldForm.defaultValueSource?.type === 'context' && (
                    <Chip label="context" size="small" color="success" sx={{ ml: 'auto' }} />
                  )}
                  {fieldForm.defaultValueSource?.type === 'api' && (
                    <Chip label="API" size="small" color="primary" sx={{ ml: 'auto' }} />
                  )}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                  <Chip
                    label="ثابت (پیش‌فرض)"
                    size="small"
                    onClick={() => setFieldForm({ ...fieldForm, defaultValueSource: undefined })}
                    variant={!fieldForm.defaultValueSource ? 'filled' : 'outlined'}
                    color={!fieldForm.defaultValueSource ? 'primary' : 'default'}
                    sx={{ cursor: 'pointer' }}
                  />
                  <Chip
                    label="از context"
                    size="small"
                    onClick={() => setFieldForm({
                      ...fieldForm,
                      defaultValueSource: fieldForm.defaultValueSource?.type === 'context'
                        ? fieldForm.defaultValueSource
                        : { type: 'context', key: '' },
                    })}
                    variant={fieldForm.defaultValueSource?.type === 'context' ? 'filled' : 'outlined'}
                    color={fieldForm.defaultValueSource?.type === 'context' ? 'success' : 'default'}
                    sx={{ cursor: 'pointer' }}
                  />
                  <Chip
                    label="از API"
                    size="small"
                    onClick={() => setFieldForm({
                      ...fieldForm,
                      defaultValueSource: fieldForm.defaultValueSource?.type === 'api'
                        ? fieldForm.defaultValueSource
                        : { type: 'api', endpoint: '', method: 'GET', params: {}, responsePath: '' },
                    })}
                    variant={fieldForm.defaultValueSource?.type === 'api' ? 'filled' : 'outlined'}
                    color={fieldForm.defaultValueSource?.type === 'api' ? 'primary' : 'default'}
                    sx={{ cursor: 'pointer' }}
                  />
                </Stack>
                {fieldForm.defaultValueSource?.type === 'context' && (
                  <TextField
                    fullWidth
                    size="small"
                    label="کلید در context (مسیر نقطه‌ای)"
                    placeholder="currentSchool.localId یا user.name"
                    value={fieldForm.defaultValueSource.key}
                    onChange={(e) => setFieldForm({
                      ...fieldForm,
                      defaultValueSource: { type: 'context', key: e.target.value },
                    })}
                    helperText="هست (اپ) هنگام رندر فرم باید context را با این کلیدها پر کند."
                  />
                )}
                {fieldForm.defaultValueSource?.type === 'api' && (() => {
                  const api = fieldForm.defaultValueSource;
                  const updateApi = (patch: Partial<typeof api>) => setFieldForm({
                    ...fieldForm,
                    defaultValueSource: { type: 'api', endpoint: api.endpoint, method: api.method ?? 'GET', params: api.params ?? {}, responsePath: api.responsePath, ...patch },
                  });
                  return (
                    <Stack spacing={2}>
                      <TextField
                        fullWidth
                        size="small"
                        label="مسیر endpoint"
                        placeholder="exam/center/current"
                        value={api.endpoint}
                        onChange={(e) => updateApi({ endpoint: e.target.value })}
                      />
                      <Stack direction="row" spacing={2}>
                        <FormControl size="small" sx={{ minWidth: 100 }}>
                          <InputLabel>متد</InputLabel>
                          <Select
                            value={api.method ?? 'GET'}
                            label="متد"
                            onChange={(e) => updateApi({ method: e.target.value as 'GET' | 'POST' })}
                          >
                            <MenuItem value="GET">GET</MenuItem>
                            <MenuItem value="POST">POST</MenuItem>
                          </Select>
                        </FormControl>
                        <TextField
                          fullWidth
                          size="small"
                          label="مسیر مقدار در پاسخ (responsePath)"
                          placeholder="data.code"
                          value={api.responsePath ?? ''}
                          onChange={(e) => updateApi({ responsePath: e.target.value || undefined })}
                        />
                      </Stack>
                    </Stack>
                  );
                })()}
              </Paper>

              {/* Section 3: Options for select/radio/checkbox — static list or DataSource (API) */}
              {['select', 'radio', 'checkbox'].includes(fieldForm.type) && (
                <Paper variant="outlined" sx={{ p: 2, borderColor: 'info.main', borderStyle: 'dashed' }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ListIcon fontSize="small" color="info" />
                    گزینه‌ها
                    {!fieldForm.dataSource && (
                      <Chip label={`${(fieldForm.options || []).length} گزینه`} size="small" color="info" sx={{ ml: 'auto' }} />
                    )}
                    {fieldForm.dataSource && (
                      <Chip label="دیتاسورس (API)" size="small" color="primary" sx={{ ml: 'auto' }} />
                    )}
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                    <Chip
                      label="لیست ثابت"
                      size="small"
                      onClick={() => setFieldForm({ ...fieldForm, dataSource: undefined })}
                      variant={!fieldForm.dataSource ? 'filled' : 'outlined'}
                      color={!fieldForm.dataSource ? 'primary' : 'default'}
                      sx={{ cursor: 'pointer' }}
                    />
                    <Chip
                      label="از API (دیتاسورس)"
                      size="small"
                      onClick={() => setFieldForm({
                        ...fieldForm,
                        dataSource: fieldForm.dataSource ?? {
                          endpoint: '', method: 'GET', params: {}, valueKey: 'value', labelKey: 'label', responsePath: 'Result.data',
                        },
                      })}
                      variant={!!fieldForm.dataSource ? 'filled' : 'outlined'}
                      color={!!fieldForm.dataSource ? 'primary' : 'default'}
                      sx={{ cursor: 'pointer' }}
                    />
                  </Stack>
                  {!fieldForm.dataSource ? (
                    <OptionsEditor field={fieldForm} onChange={setFieldForm} />
                  ) : (
                    <DataSourceEditor field={fieldForm} onChange={setFieldForm} />
                  )}
                  {fieldForm.type === 'radio' && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>چیدمان گزینه‌ها:</Typography>
                      <Stack direction="row" spacing={1}>
                        {LAYOUT_OPTIONS.map((l) => (
                          <Chip
                            key={l.value}
                            label={l.label}
                            icon={l.value === 'vertical' ? <VerticalIcon fontSize="small" /> : <HorizontalIcon fontSize="small" />}
                            onClick={() => setFieldForm({ ...fieldForm, layout: l.value })}
                            variant={(fieldForm.layout || 'vertical') === l.value ? 'filled' : 'outlined'}
                            color={(fieldForm.layout || 'vertical') === l.value ? 'primary' : 'default'}
                            sx={{ cursor: 'pointer' }}
                          />
                        ))}
                      </Stack>
                    </Box>
                  )}
                </Paper>
              )}

              {/* Section 5: Number field specific */}
              {fieldForm.type === 'number' && (
                <Paper variant="outlined" sx={{ p: 2, borderColor: 'warning.main', borderStyle: 'dashed' }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <NumbersIcon fontSize="small" color="warning" />
                    تنظیمات عدد
                  </Typography>
                  <Stack spacing={2}>
                    <Stack direction="row" spacing={2}>
                      <TextField
                        fullWidth size="small" type="number" label="حداقل مقدار"
                        value={fieldForm.min ?? ''}
                        onChange={(e) => setFieldForm({ ...fieldForm, min: e.target.value ? Number(e.target.value) : undefined })}
                        helperText="کمترین عدد قابل قبول"
                      />
                      <TextField
                        fullWidth size="small" type="number" label="حداکثر مقدار"
                        value={fieldForm.max ?? ''}
                        onChange={(e) => setFieldForm({ ...fieldForm, max: e.target.value ? Number(e.target.value) : undefined })}
                        helperText="بیشترین عدد قابل قبول"
                      />
                      <TextField
                        fullWidth size="small" type="number" label="گام (Step)"
                        value={fieldForm.step ?? 1}
                        onChange={(e) => setFieldForm({ ...fieldForm, step: Number(e.target.value) })}
                        helperText="مقدار افزایش/کاهش"
                      />
                    </Stack>
                    <Stack direction="row" spacing={2}>
                      <FormControlLabel
                        control={
                          <Switch 
                            size="small" 
                            checked={fieldForm.showButtons !== false}
                            onChange={(e) => setFieldForm({ ...fieldForm, showButtons: e.target.checked })}
                          />
                        }
                        label="دکمه‌های +/-"
                      />
                      <FormControlLabel
                        control={
                          <Switch 
                            size="small" 
                            checked={fieldForm.thousandSeparator || false}
                            onChange={(e) => setFieldForm({ ...fieldForm, thousandSeparator: e.target.checked })}
                          />
                        }
                        label="جداکننده هزارگان"
                      />
                      <FormControlLabel
                        control={
                          <Switch 
                            size="small" 
                            checked={fieldForm.persianDigits || false}
                            onChange={(e) => setFieldForm({ ...fieldForm, persianDigits: e.target.checked })}
                          />
                        }
                        label="ارقام فارسی"
                      />
                    </Stack>
                  </Stack>
                </Paper>
              )}

              {/* Section 6: Textarea specific */}
              {fieldForm.type === 'textarea' && (
                <Paper variant="outlined" sx={{ p: 2, borderColor: 'secondary.main', borderStyle: 'dashed' }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <NotesIcon fontSize="small" color="secondary" />
                    تنظیمات متن بلند
                  </Typography>
                  <Stack direction="row" spacing={2}>
                    <TextField
                      fullWidth size="small" type="number" label="حداقل سطر"
                      value={fieldForm.minRows || 3}
                      onChange={(e) => setFieldForm({ ...fieldForm, minRows: Number(e.target.value) })}
                      inputProps={{ min: 1, max: 20 }}
                    />
                    <TextField
                      fullWidth size="small" type="number" label="حداکثر سطر"
                      value={fieldForm.maxRows || 10}
                      onChange={(e) => setFieldForm({ ...fieldForm, maxRows: Number(e.target.value) })}
                      inputProps={{ min: 1, max: 50 }}
                    />
                    <FormControlLabel
                      control={
                        <Switch 
                          size="small" 
                          checked={fieldForm.resizable !== false}
                          onChange={(e) => setFieldForm({ ...fieldForm, resizable: e.target.checked })}
                        />
                      }
                      label="قابل تغییر اندازه"
                    />
                  </Stack>
                </Paper>
              )}

              {/* Section 7: Date/Time specific */}
              {['date', 'time'].includes(fieldForm.type) && (
                <Paper variant="outlined" sx={{ p: 2, borderColor: 'success.main', borderStyle: 'dashed' }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                    {fieldForm.type === 'date' ? <DateIcon fontSize="small" color="success" /> : <TimeIcon fontSize="small" color="success" />}
                    تنظیمات {fieldForm.type === 'date' ? 'تاریخ' : 'زمان'}
                  </Typography>
                  <Stack spacing={2}>
                    {fieldForm.type === 'date' && (
                      <Stack direction="row" spacing={2}>
                        <TextField
                          fullWidth size="small" label="تاریخ حداقل"
                          placeholder="1403/01/01"
                          value={(fieldForm as Record<string, unknown>).minDate || ''}
                          onChange={(e) => setFieldForm({ ...fieldForm, minDate: e.target.value } as typeof fieldForm)}
                          helperText="فرمت: YYYY/MM/DD شمسی"
                        />
                        <TextField
                          fullWidth size="small" label="تاریخ حداکثر"
                          placeholder="1405/12/29"
                          value={(fieldForm as Record<string, unknown>).maxDate || ''}
                          onChange={(e) => setFieldForm({ ...fieldForm, maxDate: e.target.value } as typeof fieldForm)}
                          helperText="فرمت: YYYY/MM/DD شمسی"
                        />
                      </Stack>
                    )}
                    <Stack direction="row" spacing={2}>
                      <FormControlLabel
                        control={
                          <Switch 
                            size="small" 
                            checked={(fieldForm as Record<string, unknown>).showTodayButton !== false}
                            onChange={(e) => setFieldForm({ ...fieldForm, showTodayButton: e.target.checked } as typeof fieldForm)}
                          />
                        }
                        label={fieldForm.type === 'date' ? 'دکمه امروز' : 'دکمه الان'}
                      />
                      {fieldForm.type === 'date' && (
                        <FormControlLabel
                          control={
                            <Switch 
                              size="small" 
                              checked={(fieldForm as Record<string, unknown>).jalali !== false}
                              onChange={(e) => setFieldForm({ ...fieldForm, jalali: e.target.checked } as typeof fieldForm)}
                            />
                          }
                          label="تقویم شمسی"
                        />
                      )}
                    </Stack>
                  </Stack>
                </Paper>
              )}

              {/* Section 8: File upload specific */}
              {fieldForm.type === 'file' && (
                <Paper variant="outlined" sx={{ p: 2, borderColor: 'error.main', borderStyle: 'dashed' }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FileIcon fontSize="small" color="error" />
                    تنظیمات فایل
                  </Typography>
                  <Stack spacing={2}>
                    <TextField
                      fullWidth size="small" label="فرمت‌های مجاز"
                      placeholder=".pdf,.jpg,.png,.doc,.docx"
                      value={(fieldForm as Record<string, unknown>).accept || ''}
                      onChange={(e) => setFieldForm({ ...fieldForm, accept: e.target.value } as typeof fieldForm)}
                      helperText="فرمت‌ها را با کاما جدا کنید"
                    />
                    <Stack direction="row" spacing={2}>
                      <TextField
                        fullWidth size="small" type="number" label="حداکثر حجم (MB)"
                        value={(fieldForm as Record<string, unknown>).maxSize || ''}
                        onChange={(e) => setFieldForm({ ...fieldForm, maxSize: e.target.value ? Number(e.target.value) : undefined } as typeof fieldForm)}
                      />
                      <TextField
                        fullWidth size="small" type="number" label="حداکثر تعداد فایل"
                        inputProps={{ min: 1, max: 99 }}
                        value={(fieldForm as Record<string, unknown>).maxFiles ?? ''}
                        onChange={(e) =>
                          setFieldForm({
                            ...fieldForm,
                            maxFiles: e.target.value === '' ? undefined : Number(e.target.value),
                          } as typeof fieldForm)
                        }
                        helperText="برای submit سرور؛ اگر خالی باشد با «چند فایل» حدس زده می‌شود"
                      />
                      <FormControlLabel
                        control={
                          <Switch 
                            size="small" 
                            checked={Boolean((fieldForm as Record<string, unknown>).multiple)}
                            onChange={(e) => setFieldForm({ ...fieldForm, multiple: e.target.checked } as typeof fieldForm)}
                          />
                        }
                        label="چند فایل"
                      />
                    </Stack>
                  </Stack>
                </Paper>
              )}

              {/* Section 9: Field State Flags */}
              <Paper variant="outlined" sx={{ p: 2, bgcolor: alpha(theme.palette.warning.main, 0.02) }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ToggleIcon fontSize="small" color="warning" />
                  وضعیت فیلد
                </Typography>
                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                  <Paper 
                    variant="outlined" 
                    sx={{ 
                      p: 1.5, 
                      flex: 1, 
                      minWidth: 120,
                      cursor: 'pointer',
                      borderColor: fieldForm.required ? 'error.main' : 'divider',
                      bgcolor: fieldForm.required ? alpha(theme.palette.error.main, 0.05) : 'transparent',
                      transition: 'all 0.2s',
                      '&:hover': { borderColor: 'error.main' },
                    }}
                    onClick={() => setFieldForm({ ...fieldForm, required: !fieldForm.required })}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Switch size="small" checked={fieldForm.required || false} color="error" />
                      <Box>
                        <Typography variant="body2" fontWeight={500}>الزامی ⭐</Typography>
                        <Typography variant="caption" color="text.secondary">پر کردن اجباری است</Typography>
                      </Box>
                    </Stack>
                  </Paper>
                  
                  <Paper 
                    variant="outlined" 
                    sx={{ 
                      p: 1.5, 
                      flex: 1, 
                      minWidth: 120,
                      cursor: 'pointer',
                      borderColor: fieldForm.readonly ? 'info.main' : 'divider',
                      bgcolor: fieldForm.readonly ? alpha(theme.palette.info.main, 0.05) : 'transparent',
                      transition: 'all 0.2s',
                      '&:hover': { borderColor: 'info.main' },
                    }}
                    onClick={() => setFieldForm({ ...fieldForm, readonly: !fieldForm.readonly })}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Switch size="small" checked={fieldForm.readonly || false} color="info" />
                      <Box>
                        <Typography variant="body2" fontWeight={500}>فقط‌خواندنی 🔒</Typography>
                        <Typography variant="caption" color="text.secondary">قابل ویرایش نیست</Typography>
                      </Box>
                    </Stack>
                  </Paper>
                  
                  <Paper 
                    variant="outlined" 
                    sx={{ 
                      p: 1.5, 
                      flex: 1, 
                      minWidth: 120,
                      cursor: 'pointer',
                      borderColor: fieldForm.hidden ? 'warning.main' : 'divider',
                      bgcolor: fieldForm.hidden ? alpha(theme.palette.warning.main, 0.05) : 'transparent',
                      transition: 'all 0.2s',
                      '&:hover': { borderColor: 'warning.main' },
                    }}
                    onClick={() => setFieldForm({ ...fieldForm, hidden: !fieldForm.hidden })}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Switch size="small" checked={fieldForm.hidden || false} color="warning" />
                      <Box>
                        <Typography variant="body2" fontWeight={500}>مخفی 👁️‍🗨️</Typography>
                        <Typography variant="caption" color="text.secondary">به کاربر نمایش داده نمی‌شود</Typography>
                      </Box>
                    </Stack>
                  </Paper>
                  
                  <Paper 
                    variant="outlined" 
                    sx={{ 
                      p: 1.5, 
                      flex: 1, 
                      minWidth: 120,
                      cursor: 'pointer',
                      borderColor: fieldForm.disabled ? 'default' : 'divider',
                      bgcolor: fieldForm.disabled ? alpha(theme.palette.grey[500], 0.1) : 'transparent',
                      transition: 'all 0.2s',
                      '&:hover': { borderColor: 'grey.500' },
                    }}
                    onClick={() => setFieldForm({ ...fieldForm, disabled: !fieldForm.disabled })}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Switch size="small" checked={fieldForm.disabled || false} />
                      <Box>
                        <Typography variant="body2" fontWeight={500}>غیرفعال 🚫</Typography>
                        <Typography variant="caption" color="text.secondary">کاملاً غیرفعال</Typography>
                      </Box>
                    </Stack>
                  </Paper>
                </Stack>
              </Paper>

              {/* Quick Info Box */}
              <Alert severity="info" icon={<TipsIcon />} sx={{ '& .MuiAlert-message': { width: '100%' } }}>
                <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>نکات سریع:</Typography>
                <Typography variant="caption" component="div">
                  • برای اعتبارسنجی پیشرفته به تب "اعتبارسنجی" بروید
                  <br />
                  • برای تنظیمات ظاهری مثل عرض، رنگ و آیکون به تب "ظاهر" بروید
                  <br />
                  • برای نمایش/مخفی شدن شرطی به تب "شرطی" بروید
                </Typography>
              </Alert>
            </Stack>
          </TabPanel>

          {/* Tab 1: Validation */}
          <TabPanel value={fieldDialog.activeTab} index={1}>
            <ValidationEditor field={fieldForm} onChange={setFieldForm} />
          </TabPanel>

          {/* Tab 2: Appearance */}
          <TabPanel value={fieldDialog.activeTab} index={2}>
            <Stack spacing={3}>
              {/* Section: Layout */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <GridViewIcon fontSize="small" color="primary" />
                  چیدمان و اندازه
                </Typography>
                
                {/* Width with visual indicator */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>عرض فیلد در فرم</Typography>
                  <Stack direction="row" spacing={1}>
                    {WIDTH_OPTIONS.map((w) => (
                      <Paper
                        key={w.value}
                        variant={fieldForm.width === w.value ? 'elevation' : 'outlined'}
                        elevation={fieldForm.width === w.value ? 2 : 0}
                        onClick={() => setFieldForm({ ...fieldForm, width: w.value as FormFieldExtended['width'] })}
                        sx={{
                          flex: w.value === 'full' ? 4 : w.value === 'half' ? 2 : w.value === 'third' ? 1.33 : 1,
                          p: 1,
                          textAlign: 'center',
                          cursor: 'pointer',
                          bgcolor: fieldForm.width === w.value ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                          borderColor: fieldForm.width === w.value ? 'primary.main' : 'divider',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main', transform: 'translateY(-2px)' },
                        }}
                      >
                        <Typography variant="caption">{w.label}</Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Box>

                {/* Size */}
                <Box>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>اندازه فیلد</Typography>
                  <Stack direction="row" spacing={1}>
                    {[
                      { value: 'small', label: 'کوچک', icon: '🔹' },
                      { value: 'medium', label: 'متوسط', icon: '🔷' },
                      { value: 'large', label: 'بزرگ', icon: '🔶' },
                    ].map((s) => (
                      <Paper
                        key={s.value}
                        variant={(fieldForm as Record<string, unknown>).size === s.value ? 'elevation' : 'outlined'}
                        elevation={(fieldForm as Record<string, unknown>).size === s.value ? 2 : 0}
                        onClick={() => setFieldForm({ ...fieldForm, size: s.value } as FormFieldExtended)}
                        sx={{
                          flex: 1,
                          p: 1.5,
                          textAlign: 'center',
                          cursor: 'pointer',
                          bgcolor: (fieldForm as Record<string, unknown>).size === s.value ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                          borderColor: (fieldForm as Record<string, unknown>).size === s.value ? 'primary.main' : 'divider',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main' },
                        }}
                      >
                        <Typography variant="body2">{s.icon} {s.label}</Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Box>
              </Paper>

              {/* Section: Text & Direction */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TextFieldsIcon fontSize="small" color="primary" />
                  متن و جهت
                </Typography>
                
                {/* Direction */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>جهت متن</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                    برای فیلدهایی مثل کد پستی یا شماره حساب که باید چپ به راست باشند
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    {[
                      { value: 'auto', label: 'خودکار', desc: 'بر اساس محتوا', icon: '🔄' },
                      { value: 'rtl', label: 'راست به چپ', desc: 'فارسی', icon: '➡️' },
                      { value: 'ltr', label: 'چپ به راست', desc: 'انگلیسی/اعداد', icon: '⬅️' },
                    ].map((d) => (
                      <Paper
                        key={d.value}
                        variant={fieldForm.dir === d.value ? 'elevation' : 'outlined'}
                        elevation={fieldForm.dir === d.value ? 2 : 0}
                        onClick={() => setFieldForm({ ...fieldForm, dir: d.value as 'ltr'|'rtl'|'auto' })}
                        sx={{
                          flex: 1,
                          p: 1.5,
                          textAlign: 'center',
                          cursor: 'pointer',
                          bgcolor: fieldForm.dir === d.value ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                          borderColor: fieldForm.dir === d.value ? 'primary.main' : 'divider',
                          transition: 'all 0.2s',
                          '&:hover': { borderColor: 'primary.main' },
                        }}
                      >
                        <Typography variant="body1">{d.icon}</Typography>
                        <Typography variant="body2">{d.label}</Typography>
                        <Typography variant="caption" color="text.secondary">{d.desc}</Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Box>

                {/* Text Alignment */}
                <Box>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>تراز متن</Typography>
                  <Stack direction="row" spacing={1}>
                    {[
                      { value: 'right', label: 'راست', icon: '▐' },
                      { value: 'center', label: 'وسط', icon: '▌' },
                      { value: 'left', label: 'چپ', icon: '▌' },
                    ].map((a) => (
                      <Paper
                        key={a.value}
                        variant={(fieldForm as Record<string, unknown>).textAlign === a.value ? 'elevation' : 'outlined'}
                        elevation={(fieldForm as Record<string, unknown>).textAlign === a.value ? 2 : 0}
                        onClick={() => setFieldForm({ ...fieldForm, textAlign: a.value } as FormFieldExtended)}
                        sx={{
                          flex: 1,
                          p: 1,
                          textAlign: 'center',
                          cursor: 'pointer',
                          bgcolor: (fieldForm as Record<string, unknown>).textAlign === a.value ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                          borderColor: (fieldForm as Record<string, unknown>).textAlign === a.value ? 'primary.main' : 'divider',
                          '&:hover': { borderColor: 'primary.main' },
                        }}
                      >
                        <Typography variant="caption">{a.label}</Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Box>
              </Paper>

              {/* Section: Input Behavior */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TuneIcon fontSize="small" color="primary" />
                  رفتار ورودی
                </Typography>
                
                {/* Input Mode */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>نوع کیبورد موبایل</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                    در موبایل کیبورد مناسب نمایش داده شود
                  </Typography>
                  <FormControl fullWidth size="small">
                    <Select
                      value={fieldForm.inputMode || 'text'}
                      onChange={(e) => setFieldForm({ ...fieldForm, inputMode: e.target.value })}
                    >
                      <MenuItem value="text">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>⌨️</span>
                          <span>متن - کیبورد کامل</span>
                        </Stack>
                      </MenuItem>
                      <MenuItem value="numeric">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>🔢</span>
                          <span>عددی - فقط اعداد ۰-۹</span>
                        </Stack>
                      </MenuItem>
                      <MenuItem value="decimal">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>🔣</span>
                          <span>اعشاری - اعداد با نقطه</span>
                        </Stack>
                      </MenuItem>
                      <MenuItem value="tel">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>📞</span>
                          <span>تلفن - کیبورد شماره‌گیری</span>
                        </Stack>
                      </MenuItem>
                      <MenuItem value="email">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>📧</span>
                          <span>ایمیل - با @ و .com</span>
                        </Stack>
                      </MenuItem>
                      <MenuItem value="url">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>🔗</span>
                          <span>آدرس وب - با / و .com</span>
                        </Stack>
                      </MenuItem>
                      <MenuItem value="search">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <span>🔍</span>
                          <span>جستجو - با دکمه Search</span>
                        </Stack>
                      </MenuItem>
                    </Select>
                  </FormControl>
                </Box>

                {/* Autocomplete */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>تکمیل خودکار مرورگر</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                    مرورگر اطلاعات ذخیره شده کاربر را پیشنهاد دهد
                  </Typography>
                  <FormControl fullWidth size="small">
                    <Select
                      value={(fieldForm as Record<string, unknown>).autocomplete || 'off'}
                      onChange={(e) => setFieldForm({ ...fieldForm, autocomplete: e.target.value } as FormFieldExtended)}
                    >
                      <MenuItem value="off">غیرفعال</MenuItem>
                      <MenuItem value="on">فعال (عمومی)</MenuItem>
                      <MenuItem value="name">نام کامل</MenuItem>
                      <MenuItem value="given-name">نام</MenuItem>
                      <MenuItem value="family-name">نام خانوادگی</MenuItem>
                      <MenuItem value="email">ایمیل</MenuItem>
                      <MenuItem value="tel">شماره تلفن</MenuItem>
                      <MenuItem value="tel-national">شماره تلفن ملی</MenuItem>
                      <MenuItem value="street-address">آدرس خیابان</MenuItem>
                      <MenuItem value="postal-code">کد پستی</MenuItem>
                      <MenuItem value="country-name">کشور</MenuItem>
                      <MenuItem value="organization">سازمان/شرکت</MenuItem>
                      <MenuItem value="username">نام کاربری</MenuItem>
                      <MenuItem value="new-password">رمز عبور جدید</MenuItem>
                      <MenuItem value="current-password">رمز عبور فعلی</MenuItem>
                      <MenuItem value="one-time-code">کد یکبار مصرف (OTP)</MenuItem>
                      <MenuItem value="cc-number">شماره کارت اعتباری</MenuItem>
                      <MenuItem value="bday">تاریخ تولد</MenuItem>
                    </Select>
                  </FormControl>
                </Box>

                {/* Spellcheck & Autocorrect */}
                <Stack direction="row" spacing={2}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={(fieldForm as Record<string, unknown>).spellCheck !== false}
                        onChange={(e) => setFieldForm({ ...fieldForm, spellCheck: e.target.checked } as FormFieldExtended)}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2">بررسی املا</Typography>
                        <Typography variant="caption" color="text.secondary">خط قرمز زیر کلمات اشتباه</Typography>
                      </Box>
                    }
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={(fieldForm as Record<string, unknown>).autoCapitalize !== 'none'}
                        onChange={(e) => setFieldForm({ ...fieldForm, autoCapitalize: e.target.checked ? 'sentences' : 'none' } as FormFieldExtended)}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2">حروف بزرگ خودکار</Typography>
                        <Typography variant="caption" color="text.secondary">اول جمله بزرگ شود (انگلیسی)</Typography>
                      </Box>
                    }
                  />
                </Stack>
              </Paper>

              {/* Section: Visual Enhancements */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SettingsIcon fontSize="small" color="primary" />
                  تزئینات ظاهری
                </Typography>
                
                {/* Prefix/Suffix */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>پیشوند و پسوند</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                    مثلاً "ریال" برای قیمت یا "متر" برای طول
                  </Typography>
                  <Stack direction="row" spacing={2}>
                    <TextField
                      fullWidth size="small" label="پیشوند"
                      value={fieldForm.prefix || ''}
                      onChange={(e) => setFieldForm({ ...fieldForm, prefix: e.target.value })}
                      placeholder="مثال: $"
                      InputProps={{
                        startAdornment: fieldForm.prefix ? (
                          <Box sx={{ px: 1, py: 0.5, bgcolor: 'action.selected', borderRadius: 1, mr: 1 }}>
                            <Typography variant="caption">{fieldForm.prefix}</Typography>
                          </Box>
                        ) : null,
                      }}
                    />
                    <TextField
                      fullWidth size="small" label="پسوند"
                      value={fieldForm.suffix || ''}
                      onChange={(e) => setFieldForm({ ...fieldForm, suffix: e.target.value })}
                      placeholder="مثال: ریال"
                      InputProps={{
                        endAdornment: fieldForm.suffix ? (
                          <Box sx={{ px: 1, py: 0.5, bgcolor: 'action.selected', borderRadius: 1, ml: 1 }}>
                            <Typography variant="caption">{fieldForm.suffix}</Typography>
                          </Box>
                        ) : null,
                      }}
                    />
                  </Stack>
                </Box>

                {/* Icon */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>آیکون فیلد</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                    آیکون در کنار فیلد نمایش داده شود
                  </Typography>
                  <Stack direction="row" spacing={2}>
                    <FormControl fullWidth size="small">
                      <InputLabel>آیکون</InputLabel>
                      <Select
                        value={(fieldForm as Record<string, unknown>).icon || ''}
                        label="آیکون"
                        onChange={(e) => setFieldForm({ ...fieldForm, icon: e.target.value } as FormFieldExtended)}
                      >
                        <MenuItem value="">بدون آیکون</MenuItem>
                        <MenuItem value="person">👤 کاربر</MenuItem>
                        <MenuItem value="email">📧 ایمیل</MenuItem>
                        <MenuItem value="phone">📞 تلفن</MenuItem>
                        <MenuItem value="location">📍 مکان</MenuItem>
                        <MenuItem value="calendar">📅 تاریخ</MenuItem>
                        <MenuItem value="time">⏰ زمان</MenuItem>
                        <MenuItem value="money">💰 پول</MenuItem>
                        <MenuItem value="percent">% درصد</MenuItem>
                        <MenuItem value="number">🔢 عدد</MenuItem>
                        <MenuItem value="text">📝 متن</MenuItem>
                        <MenuItem value="link">🔗 لینک</MenuItem>
                        <MenuItem value="file">📎 فایل</MenuItem>
                        <MenuItem value="image">🖼 تصویر</MenuItem>
                        <MenuItem value="search">🔍 جستجو</MenuItem>
                        <MenuItem value="lock">🔒 رمز</MenuItem>
                        <MenuItem value="star">⭐ امتیاز</MenuItem>
                        <MenuItem value="tag">🏷 برچسب</MenuItem>
                        <MenuItem value="code">💻 کد</MenuItem>
                        <MenuItem value="building">🏢 سازمان</MenuItem>
                        <MenuItem value="school">🏫 مدرسه</MenuItem>
                      </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 120 }}>
                      <InputLabel>موقعیت</InputLabel>
                      <Select
                        value={(fieldForm as Record<string, unknown>).iconPosition || 'start'}
                        label="موقعیت"
                        onChange={(e) => setFieldForm({ ...fieldForm, iconPosition: e.target.value } as FormFieldExtended)}
                        disabled={!(fieldForm as Record<string, unknown>).icon}
                      >
                        <MenuItem value="start">ابتدا</MenuItem>
                        <MenuItem value="end">انتها</MenuItem>
                      </Select>
                    </FormControl>
                  </Stack>
                </Box>

                {/* Variant */}
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>استایل فیلد</Typography>
                  <Stack direction="row" spacing={1}>
                    {[
                      { value: 'outlined', label: 'خط‌دار', desc: 'با حاشیه' },
                      { value: 'filled', label: 'پر شده', desc: 'با پس‌زمینه' },
                      { value: 'standard', label: 'ساده', desc: 'فقط خط زیر' },
                    ].map((v) => (
                      <Paper
                        key={v.value}
                        variant={(fieldForm as Record<string, unknown>).variant === v.value ? 'elevation' : 'outlined'}
                        elevation={(fieldForm as Record<string, unknown>).variant === v.value ? 2 : 0}
                        onClick={() => setFieldForm({ ...fieldForm, variant: v.value } as FormFieldExtended)}
                        sx={{
                          flex: 1,
                          p: 1.5,
                          textAlign: 'center',
                          cursor: 'pointer',
                          bgcolor: (fieldForm as Record<string, unknown>).variant === v.value ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                          borderColor: (fieldForm as Record<string, unknown>).variant === v.value ? 'primary.main' : 'divider',
                          '&:hover': { borderColor: 'primary.main' },
                        }}
                      >
                        <Typography variant="body2">{v.label}</Typography>
                        <Typography variant="caption" color="text.secondary">{v.desc}</Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Box>

                {/* Color Theme */}
                <Box>
                  <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>رنگ تم فیلد</Typography>
                  <Stack direction="row" spacing={1}>
                    {[
                      { value: 'primary', label: 'اصلی', color: theme.palette.primary.main },
                      { value: 'secondary', label: 'ثانویه', color: theme.palette.secondary.main },
                      { value: 'success', label: 'موفقیت', color: theme.palette.success.main },
                      { value: 'warning', label: 'هشدار', color: theme.palette.warning.main },
                      { value: 'error', label: 'خطا', color: theme.palette.error.main },
                      { value: 'info', label: 'اطلاعات', color: theme.palette.info.main },
                    ].map((c) => (
                      <Tooltip key={c.value} title={c.label}>
                        <Paper
                          variant={(fieldForm as Record<string, unknown>).color === c.value ? 'elevation' : 'outlined'}
                          elevation={(fieldForm as Record<string, unknown>).color === c.value ? 3 : 0}
                          onClick={() => setFieldForm({ ...fieldForm, color: c.value } as FormFieldExtended)}
                          sx={{
                            width: 40,
                            height: 40,
                            cursor: 'pointer',
                            bgcolor: c.color,
                            borderRadius: '50%',
                            border: (fieldForm as Record<string, unknown>).color === c.value ? '3px solid white' : 'none',
                            boxShadow: (fieldForm as Record<string, unknown>).color === c.value ? `0 0 0 2px ${c.color}` : 'none',
                            transition: 'all 0.2s',
                            '&:hover': { transform: 'scale(1.1)' },
                          }}
                        />
                      </Tooltip>
                    ))}
                  </Stack>
                </Box>
              </Paper>

              {/* Section: Special Options for Number Fields */}
              {(fieldForm.type === 'number' || fieldForm.type === 'equipment_row') && (
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <NumbersIcon fontSize="small" color="primary" />
                    تنظیمات فیلد عددی
                  </Typography>
                  
                  <Stack spacing={2}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={(fieldForm as Record<string, unknown>).showButtons !== false}
                          onChange={(e) => setFieldForm({ ...fieldForm, showButtons: e.target.checked } as FormFieldExtended)}
                        />
                      }
                      label={
                        <Box>
                          <Typography variant="body2">دکمه‌های +/-</Typography>
                          <Typography variant="caption" color="text.secondary">نمایش دکمه افزایش و کاهش</Typography>
                        </Box>
                      }
                    />
                    
                    <FormControlLabel
                      control={
                        <Switch
                          checked={(fieldForm as Record<string, unknown>).thousandSeparator === true}
                          onChange={(e) => setFieldForm({ ...fieldForm, thousandSeparator: e.target.checked } as FormFieldExtended)}
                        />
                      }
                      label={
                        <Box>
                          <Typography variant="body2">جداکننده هزارگان</Typography>
                          <Typography variant="caption" color="text.secondary">نمایش عدد با کاما (۱,۲۳۴,۵۶۷)</Typography>
                        </Box>
                      }
                    />
                    
                    <FormControlLabel
                      control={
                        <Switch
                          checked={(fieldForm as Record<string, unknown>).persianDigits === true}
                          onChange={(e) => setFieldForm({ ...fieldForm, persianDigits: e.target.checked } as FormFieldExtended)}
                        />
                      }
                      label={
                        <Box>
                          <Typography variant="body2">اعداد فارسی</Typography>
                          <Typography variant="caption" color="text.secondary">نمایش اعداد به فارسی (۱۲۳۴ به جای 1234)</Typography>
                        </Box>
                      }
                    />
                  </Stack>
                </Paper>
              )}

              {/* Section: Special Options for Textarea */}
              {fieldForm.type === 'textarea' && (
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <NotesIcon fontSize="small" color="primary" />
                    تنظیمات متن چند خطی
                  </Typography>
                  
                  <Stack direction="row" spacing={2}>
                    <TextField
                      fullWidth size="small"
                      type="number"
                      label="حداقل سطرها"
                      value={(fieldForm as Record<string, unknown>).minRows || 3}
                      onChange={(e) => setFieldForm({ ...fieldForm, minRows: parseInt(e.target.value) || 3 } as FormFieldExtended)}
                      inputProps={{ min: 1, max: 20 }}
                    />
                    <TextField
                      fullWidth size="small"
                      type="number"
                      label="حداکثر سطرها"
                      value={(fieldForm as Record<string, unknown>).maxRows || 10}
                      onChange={(e) => setFieldForm({ ...fieldForm, maxRows: parseInt(e.target.value) || 10 } as FormFieldExtended)}
                      inputProps={{ min: 1, max: 50 }}
                    />
                  </Stack>
                  
                  <FormControlLabel
                    sx={{ mt: 2 }}
                    control={
                      <Switch
                        checked={(fieldForm as Record<string, unknown>).resizable !== false}
                        onChange={(e) => setFieldForm({ ...fieldForm, resizable: e.target.checked } as FormFieldExtended)}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2">قابل تغییر اندازه</Typography>
                        <Typography variant="caption" color="text.secondary">کاربر بتواند ارتفاع را تغییر دهد</Typography>
                      </Box>
                    }
                  />
                </Paper>
              )}

            </Stack>
          </TabPanel>

          {/* Tab 3: Dependencies */}
          <TabPanel value={fieldDialog.activeTab} index={3}>
            <DependenciesEditor field={fieldForm} allFields={allFields} onChange={setFieldForm} />
          </TabPanel>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setFieldDialog({ open: false, sectionId: '', field: null, activeTab: 0 })}>
            انصراف
          </Button>
          <Button variant="contained" onClick={handleSaveField} disabled={!fieldForm.id || !fieldForm.label}>
            ذخیره
          </Button>
        </DialogActions>
      </Dialog>

      {/* JSON Dialog - Editable */}
      <Dialog open={jsonDialogOpen} onClose={() => setJsonDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CodeIcon color="primary" />
            <span>JSON فرم</span>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button size="small" startIcon={<CopyIcon />} onClick={handleCopyJson}>کپی</Button>
            <Button 
              size="small" 
              variant="outlined"
              onClick={() => setJsonEditValue(JSON.stringify({ sections }, null, 2))}
            >
              بازنشانی
            </Button>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            می‌توانید JSON را ویرایش کنید یا از بیرون کپی و paste کنید. سپس «اعمال» بزنید تا تغییرات در فرم اعمال شود.
            برای فیلدهای select/radio/checkbox می‌توانید در هر فیلد dataSource با endpoint، params، responsePath و در صورت نیاز valueKey/labelKey تعریف کنید تا گزینه‌ها از API لود شوند.
          </Alert>
          {jsonError && <Alert severity="error" sx={{ mb: 2 }}>{jsonError}</Alert>}
          <TextField
            fullWidth
            multiline
            rows={20}
            value={jsonEditValue}
            onChange={(e) => setJsonEditValue(e.target.value)}
            inputProps={{
              dir: 'ltr',
              style: {
                textAlign: 'left',
                direction: 'ltr',
                fontFamily: 'monospace',
                fontSize: 12,
              },
            }}
            sx={{
              '& .MuiInputBase-root': {
                fontFamily: 'monospace',
                fontSize: 12,
                bgcolor: 'grey.900',
                color: 'grey.100',
              },
              '& textarea, & .MuiInputBase-input, & .MuiOutlinedInput-input': {
                textAlign: 'left !important',
                direction: 'ltr !important',
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setJsonDialogOpen(false)}>بستن</Button>
          {!isReadOnly && (
            <Button variant="contained" onClick={handleApplyJson}>
              اعمال تغییرات
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Section JSON Dialog - Editable */}
      <Dialog 
        open={sectionJsonDialog.open} 
        onClose={() => setSectionJsonDialog({ open: false, sectionId: null })} 
        maxWidth="sm" 
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CodeIcon color="primary" />
            <span>JSON بخش</span>
          </Box>
          <Button size="small" startIcon={<CopyIcon />} onClick={handleCopySectionJson}>کپی</Button>
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            JSON این بخش را می‌توانید ویرایش کنید. شامل فیلدها و تنظیمات بخش است.
          </Alert>
          {sectionJsonError && <Alert severity="error" sx={{ mb: 2 }}>{sectionJsonError}</Alert>}
          <TextField
            fullWidth
            multiline
            rows={15}
            value={sectionJsonValue}
            onChange={(e) => setSectionJsonValue(e.target.value)}
            inputProps={{
              dir: 'ltr',
              style: {
                textAlign: 'left',
                direction: 'ltr',
                fontFamily: 'monospace',
                fontSize: 12,
              },
            }}
            sx={{
              '& .MuiInputBase-root': {
                fontFamily: 'monospace',
                fontSize: 12,
                bgcolor: 'grey.900',
                color: 'grey.100',
              },
              '& textarea, & .MuiInputBase-input, & .MuiOutlinedInput-input': {
                textAlign: 'left !important',
                direction: 'ltr !important',
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setSectionJsonDialog({ open: false, sectionId: null })}>بستن</Button>
          {!isReadOnly && (
            <Button variant="contained" onClick={handleApplySectionJson}>
              اعمال تغییرات
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Form Preview Dialog - Using DynamicFormRenderer */}
      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { minHeight: '80vh', bgcolor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50' } }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'background.paper' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PreviewIcon color="primary" />
            <Box>
              <Typography variant="h6" fontWeight={600}>{form?.name}</Typography>
              <Typography variant="caption" color="text.secondary">
                پیش‌نمایش زنده فرم؛ بلوک‌های extensions (مثل تصویر پرسنلی wizard_01) جدا از فیلدهای sections نمایش داده
                می‌شوند.
              </Typography>
            </Box>
          </Box>
          <IconButton size="small" onClick={() => setPreviewOpen(false)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 3 }}>
          {(() => {
            const parsed = safeJsonParse(extensionsJson);
            if (!parsed.ok) {
              return <Alert severity="error">خطا در Extensions JSON: {parsed.error}</Alert>;
            }
            const ext = parsed.value;
            const scoringPreview = readFormScoringExtensionPreview(ext);
            const wizardUiHint = preRegistrationWizardPreviewHint(form?.key);

            return (
              <Stack spacing={2}>
                {wizardUiHint ? (
                  <Alert severity="info" sx={{ borderRadius: 2 }}>
                    <Typography variant="body2" component="div">
                      <strong>ویزارد پیش‌ثبت‌نام:</strong> {wizardUiHint} پیش‌نمایش پایین فقط فیلدهای{' '}
                      <code>sections</code> را نشان می‌دهد؛ چیدمان کامل در MF پیش‌ثبت‌نام است.
                    </Typography>
                  </Alert>
                ) : null}
                {form?.key === 'pre_registration.wizard_01_student_profile' ? (
                  <StudentPortraitExtensionPreviewPanel extensionsJson={extensionsJson} />
                ) : null}
                {scoringPreview ? <FormScoringExtensionPreviewPanel ext={scoringPreview} /> : null}

                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography fontWeight={800} sx={{ mb: 1 }}>
                    پیش‌نمایش فیلدهای فرم (DynamicFormRenderer)
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    {form?.key === 'pre_registration.wizard_01_student_profile' ? (
                      <>
                        فقط <code>sections</code>؛ بلوک تصویر پرسنلی در ویزارد از <code>extensions.studentPortrait</code>{' '}
                        است و در همین دیالوگ <strong>بالا</strong> نمایش داده می‌شود.
                      </>
                    ) : (
                      <>فقط فیلدهای تعریف‌شده در بخش‌ها؛ کلیدهای <code>extensions</code> در صورت وجود بالاتر آمده‌اند.</>
                    )}
                  </Typography>
                  <DynamicFormRenderer
                    spec={{
                      key: form?.key || '',
                      name: form?.name || '',
                      description: form?.description,
                      extensions: previewExtensionsObject,
                      sections: sectionsForDynamicRenderer.map((section) => ({
                        ...section,
                        fields: section.fields || [],
                      })),
                    } as SharedFormSpec}
                    readonly={false}
                  />
                </Paper>
              </Stack>
            );
          })()}
        </DialogContent>
        <DialogActions sx={{ bgcolor: 'background.paper' }}>
          <Button onClick={() => setPreviewOpen(false)}>بستن</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
