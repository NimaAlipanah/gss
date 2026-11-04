import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  TextField,
  Typography,
  MenuItem,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ClearIcon from '@mui/icons-material/Clear';
import {
  type RoleNotationFields,
  type NotationType,
  type OrganPathMode,
  buildNotation,
  parseNotation,
  getDefaultFields,
  mergeParsedIntoFields,
} from '../utils/roleNotation';
import type { IamAppItem, IamPackageItem, IamRoleNameItem, IamOrganPathItem, IamTagItem } from '../api/client';
import { getBaseEntityOrgans, type BaseEntityOrganItem } from '../api/client';

const NOTATION_TYPES: { value: NotationType; label: string }[] = [
  { value: 'simple', label: 'نقش ساده' },
  { value: 'app', label: 'نقش در اپ' },
  { value: 'package', label: 'نقش در پکیج' },
  { value: 'app_package', label: 'نقش در اپ + پکیج' },
];

const ORGAN_PATH_MODES: { value: OrganPathMode; label: string }[] = [
  { value: 'none', label: 'بدون مسیر سازمان' },
  { value: 'exact', label: 'مسیر دقیق' },
  { value: 'pattern', label: 'الگوی مسیر' },
];

export interface RoleNotationEditorProps {
  /** مقدار اولیه برای ویرایش (نوتیشن رشته‌ای) */
  initialValue?: string | null;
  /** وقتی کاربر «افزودن» می‌زند، نوتیشن ساخته‌شده به این تابع پاس داده می‌شود */
  onAdd?: (notation: string) => void;
  /** در حالت ویرایش، با «بروزرسانی» این تابع فراخوانی می‌شود */
  onUpdate?: (notation: string) => void;
  /** هر بار نوتیشن ساخته‌شده عوض شد این تابع با رشتهٔ جدید فراخوانی می‌شود (برای ذخیره در والد) */
  onNotationChange?: (notation: string) => void;
  /** نمایش دکمه‌های افزودن/بروزرسانی و پاک کردن (در حالت ادیتور داخل دیالوگ نقش‌ها false) */
  showActions?: boolean;
  /** برچسب دکمهٔ افزودن */
  addButtonLabel?: string;
  /** غیرفعال کردن کل ادیتور */
  disabled?: boolean;
  /** لیست اپ‌ها از دیتابیس (برای انتخاب قابل جستجو) */
  apps?: IamAppItem[];
  /** لیست پک‌ها از دیتابیس */
  packages?: IamPackageItem[];
  /** لیست نام نقش‌ها از دیتابیس */
  roleNames?: IamRoleNameItem[];
  /** لیست مسیرهای سازمانی از دیتابیس */
  organPaths?: IamOrganPathItem[];
  /** لیست تگ‌ها از دیتابیس */
  tags?: IamTagItem[];
  /** اگر true، بخش مسیر سازمان نمایش داده نمی‌شود و خروجی بدون @organ_path ساخته می‌شود (برای برنچ پروفایل که سازمان جدا انتخاب شده) */
  skipOrganPath?: boolean;
}

export function RoleNotationEditor({
  initialValue,
  onAdd,
  onUpdate,
  onNotationChange,
  showActions = true,
  addButtonLabel = 'افزودن به لیست نقش‌ها',
  disabled = false,
  apps = [],
  packages = [],
  roleNames = [],
  organPaths = [],
  tags = [],
  skipOrganPath = false,
}: RoleNotationEditorProps) {
  const isEditMode = Boolean(initialValue && initialValue.trim() && onUpdate);
  const [exactOrganOptions, setExactOrganOptions] = useState<BaseEntityOrganItem[]>([]);
  const [exactOrganLoading, setExactOrganLoading] = useState(false);
  const exactOrganQueryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedFromInitialValueRef = useRef(false);

  const [fields, setFields] = useState<RoleNotationFields>(() => {
    if (initialValue && initialValue.trim()) {
      const parsed = parseNotation(initialValue);
      return mergeParsedIntoFields(parsed);
    }
    return getDefaultFields();
  });

  useEffect(() => {
    if (initialValue != null && initialValue.trim()) {
      const parsed = parseNotation(initialValue);
      setFields((prev) => mergeParsedIntoFields(parsed, prev));
      initializedFromInitialValueRef.current = true;
    }
  }, [initialValue]);

  // وقتی حالت «مسیر دقیق» است و مقدار اولیه از نوتیشن داریم ولی در لیست نیست،
  // فقط یک بار (در حالت ادیت) از base-entity جستجو کن.
  useEffect(() => {
    if (!initializedFromInitialValueRef.current) return;
    if (fields.organPathMode !== 'exact' || !fields.organPath.trim()) return;
    const pathStr = fields.organPath.trim();
    // اگر همین مسیر از قبل در options هست، دوباره فراخوانی نکن
    if (exactOrganOptions.some((o) => (o.path?.[0] ?? '') === pathStr)) return;
    setExactOrganLoading(true);
    getBaseEntityOrgans({ q: pathStr, limit: 20 })
      .then((r) => setExactOrganOptions(r.data ?? []))
      .catch(() => {})
      .finally(() => setExactOrganLoading(false));
  }, [fields.organPathMode, fields.organPath]);

  const update = useCallback((updates: Partial<RoleNotationFields>) => {
    setFields((prev) => ({ ...prev, ...updates }));
  }, []);

  const fieldsForNotation = skipOrganPath ? { ...fields, organPath: '', organPathMode: 'none' as const } : fields;
  const notation = buildNotation(fieldsForNotation);
  const isValid = !!fields.role.trim();

  useEffect(() => {
    onNotationChange?.(notation);
  }, [notation, onNotationChange]);

  const handleAdd = () => {
    if (!isValid || !notation) return;
    if (isEditMode && onUpdate) {
      onUpdate(notation);
    } else if (onAdd) {
      onAdd(notation);
      setFields(getDefaultFields());
    }
  };

  const handleReset = () => {
    setFields(getDefaultFields());
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle2" color="text.secondary" gutterBottom>
        {skipOrganPath ? 'ادیتور نوتیشن نقش (نقش · اپ · پکیج · برچسب — بدون مسیر سازمان)' : 'ادیتور نوتیشن نقش (نقش · اپ · پکیج · مسیر سازمان)'}
      </Typography>

      <TextField
        select
        fullWidth
        size="small"
        label="نوع"
        value={fields.type}
        onChange={(e) => update({ type: e.target.value as NotationType })}
        margin="normal"
        disabled={disabled}
      >
        {NOTATION_TYPES.map((opt) => (
          <MenuItem key={opt.value} value={opt.value}>
            {opt.label}
          </MenuItem>
        ))}
      </TextField>

      {(fields.type === 'app' || fields.type === 'app_package') && (
        apps.length > 0 ? (
          <Autocomplete<IamAppItem | string, false, true>
            freeSolo
            fullWidth
            size="small"
            options={apps}
            getOptionLabel={(o) => (typeof o === 'string' ? o : (o.title?.trim() || o.name))}
            isOptionEqualToValue={(opt, val) => (typeof val === 'string' ? (opt as IamAppItem).name === val : (opt as IamAppItem).name === (val as IamAppItem)?.name)}
            value={fields.app}
            onInputChange={(_, v) => update({ app: v })}
            onChange={(_, v) => update({ app: typeof v === 'string' ? v : v ? (v as IamAppItem).name : '' })}
            renderInput={(params) => (
              <TextField {...params} label="نام اپ" placeholder="جستجو یا وارد کنید..." margin="normal" />
            )}
            disabled={disabled}
          />
        ) : (
          <TextField
            fullWidth
            size="small"
            label="نام اپ"
            value={fields.app}
            onChange={(e) => update({ app: e.target.value })}
            placeholder="مثال: soha, final"
            margin="normal"
            disabled={disabled}
          />
        )
      )}

      {(fields.type === 'package' || fields.type === 'app_package') && (
        packages.length > 0 ? (
          <Autocomplete<IamPackageItem | string, false, true>
            freeSolo
            fullWidth
            size="small"
            options={packages}
            getOptionLabel={(o) => (typeof o === 'string' ? o : (o.title?.trim() || o.name))}
            isOptionEqualToValue={(opt, val) => (typeof val === 'string' ? (opt as IamPackageItem).name === val : (opt as IamPackageItem).name === (val as IamPackageItem)?.name)}
            value={fields.package}
            onInputChange={(_, v) => update({ package: v })}
            onChange={(_, v) => update({ package: typeof v === 'string' ? v : v ? (v as IamPackageItem).name : '' })}
            renderInput={(params) => (
              <TextField {...params} label="مسیر پکیج" placeholder="جستجو یا وارد کنید..." margin="normal" />
            )}
            disabled={disabled}
          />
        ) : (
          <TextField
            fullWidth
            size="small"
            label="مسیر پکیج"
            value={fields.package}
            onChange={(e) => update({ package: e.target.value })}
            placeholder="مثال: final, Fava"
            margin="normal"
            disabled={disabled}
          />
        )
      )}

      {roleNames.length > 0 ? (
        <Autocomplete<IamRoleNameItem | string, false, true>
          freeSolo
          fullWidth
          size="small"
          options={roleNames}
          getOptionLabel={(o) => (typeof o === 'string' ? o : (o.title?.trim() || o.name))}
          isOptionEqualToValue={(opt, val) => (typeof val === 'string' ? (opt as IamRoleNameItem).name === val : (opt as IamRoleNameItem).name === (val as IamRoleNameItem)?.name)}
          value={fields.role}
          onInputChange={(_, v) => update({ role: v })}
          onChange={(_, v) => update({ role: typeof v === 'string' ? v : v ? (v as IamRoleNameItem).name : '' })}
          renderInput={(params) => (
            <TextField {...params} label="نام نقش" placeholder="جستجو یا وارد کنید..." margin="normal" required />
          )}
          disabled={disabled}
        />
      ) : (
        <TextField
          fullWidth
          size="small"
          label="نام نقش"
          value={fields.role}
          onChange={(e) => update({ role: e.target.value })}
          placeholder="مثال: admin, developer, app-manager"
          margin="normal"
          required
          disabled={disabled}
        />
      )}

      {!skipOrganPath && (
        <>
          <TextField
            select
            fullWidth
            size="small"
            label="مسیر سازمان"
            value={fields.organPathMode}
            onChange={(e) => {
              const mode = e.target.value as OrganPathMode;
              if (mode !== 'exact') setExactOrganOptions([]);
              update({ organPathMode: mode });
            }}
            margin="normal"
            disabled={disabled}
          >
            {ORGAN_PATH_MODES.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>

          {fields.organPathMode === 'exact' && (
            <Box sx={{ mt: 0 }}>
              <Autocomplete<BaseEntityOrganItem, false, true>
                size="small"
                fullWidth
                options={exactOrganOptions}
                getOptionLabel={(o) => {
                  const pathStr = o.path?.[0] ?? '';
                  return o.name ? `${o.name} — ${pathStr}` : pathStr || '—';
                }}
                value={exactOrganOptions.find((o) => (o.path?.[0] ?? '') === fields.organPath) ?? null}
                isOptionEqualToValue={(opt, val) => (opt.path?.[0] ?? '') === (val?.path?.[0] ?? '')}
                onInputChange={(_, v, reason) => {
                  // فقط وقتی کاربر در ورودی تایپ می‌کند جستجو کن، نه هنگام انتخاب/ریست
                  if (reason !== 'input') return;
                  if (exactOrganQueryRef.current) clearTimeout(exactOrganQueryRef.current);
                  exactOrganQueryRef.current = setTimeout(() => {
                    if (!v.trim()) {
                      setExactOrganOptions([]);
                      setExactOrganLoading(false);
                      return;
                    }
                    setExactOrganLoading(true);
                    getBaseEntityOrgans({ q: v.trim(), limit: 50 })
                      .then((r) => setExactOrganOptions(r.data ?? []))
                      .catch(() => setExactOrganOptions([]))
                      .finally(() => setExactOrganLoading(false));
                  }, 300);
                }}
                onChange={(_, v) => update({ organPath: v ? (v.path?.[0] ?? '') : '' })}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="سازمان (جستجو با نام یا مسیر)"
                    placeholder="نام سازمان یا مسیر..."
                    margin="normal"
                    size="small"
                  />
                )}
                loading={exactOrganLoading}
                disabled={disabled}
              />
            </Box>
          )}

          {fields.organPathMode === 'pattern' && (
            <Box sx={{ mt: 0 }}>
              {organPaths.length > 0 ? (
                <Autocomplete<IamOrganPathItem | string, false, true>
                  freeSolo
                  size="small"
                  fullWidth
                  options={organPaths}
                  getOptionLabel={(o) => (typeof o === 'string' ? o : o.title?.trim() || o.path)}
                  value={organPaths.find((o) => o.path === fields.organPath) ?? fields.organPath}
                  isOptionEqualToValue={(opt, val) =>
                    typeof val === 'string' ? (opt as IamOrganPathItem).path === val : (val as IamOrganPathItem)?.path === (opt as IamOrganPathItem).path
                  }
                  onInputChange={(_, v) => update({ organPath: v })}
                  onChange={(_, v) => update({ organPath: typeof v === 'string' ? v : v ? (v as IamOrganPathItem).path : '' })}
                  renderInput={(params) => (
                    <TextField {...params} label="الگوی مسیر (از مرجع IAM)" placeholder="جستجو یا وارد کنید..." margin="normal" />
                  )}
                  disabled={disabled}
                />
              ) : (
                <TextField
                  fullWidth
                  size="small"
                  label="الگوی مسیر"
                  value={fields.organPath}
                  onChange={(e) => update({ organPath: e.target.value })}
                  placeholder="IR2O2* یا IR2O2O(5)"
                  margin="normal"
                  disabled={disabled}
                />
              )}
            </Box>
          )}
        </>
      )}

      {tags.length > 0 ? (
        <Autocomplete<IamTagItem | string, false, true>
          freeSolo
          fullWidth
          size="small"
          options={tags}
          getOptionLabel={(o) => (typeof o === 'string' ? o : (o.title?.trim() || o.name))}
          isOptionEqualToValue={(opt, val) => (typeof val === 'string' ? (opt as IamTagItem).name === val : (opt as IamTagItem).name === (val as IamTagItem)?.name)}
          value={fields.tag}
          onInputChange={(_, v) => update({ tag: v })}
          onChange={(_, v) => update({ tag: typeof v === 'string' ? v : v ? (v as IamTagItem).name : '' })}
          renderInput={(params) => (
            <TextField {...params} label="برچسب (اختیاری)" placeholder="#tag یا جستجو..." margin="normal" />
          )}
          disabled={disabled}
        />
      ) : (
        <TextField
          fullWidth
          size="small"
          label="برچسب (اختیاری)"
          value={fields.tag}
          onChange={(e) => update({ tag: e.target.value })}
          placeholder="#tag"
          margin="normal"
          disabled={disabled}
        />
      )}

      {notation && (
        <Box sx={{ mt: 1, mb: 1 }}>
          <Typography variant="caption" color="text.secondary">
            پیش‌نمایش:
          </Typography>
          <Typography
            component="code"
            sx={{
              display: 'block',
              fontFamily: 'monospace',
              fontSize: '0.85rem',
              wordBreak: 'break-all',
              bgcolor: 'action.hover',
              px: 1,
              py: 0.5,
              borderRadius: 1,
            }}
          >
            {notation}
          </Typography>
        </Box>
      )}

      {showActions && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={handleAdd}
            disabled={disabled || !isValid || !notation || (isEditMode ? false : !onAdd)}
          >
            {isEditMode ? 'بروزرسانی' : addButtonLabel}
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<ClearIcon />}
            onClick={handleReset}
            disabled={disabled}
          >
            پاک کردن
          </Button>
        </Box>
      )}
    </Paper>
  );
}
