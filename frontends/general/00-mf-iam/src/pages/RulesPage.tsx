import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Autocomplete,
  Chip,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField as MuiTextField,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Box,
  Typography,
  Alert,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DataGrid,
  TablePagination,
  RequireComponentAccess,
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import { iamApi, type ApiAccessRule, type IamRole } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const METHOD_OPTIONS = ['*', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const access = (componentName: string) => getComponentAccessObject('/rules', '/', componentName);

function getRuleColumns(roles: IamRole[]): DataGridColumn<ApiAccessRule>[] {
  return [
    { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as ApiAccessRule & { _row?: number })._row ?? '' },
    {
      key: 'path_prefix',
      label: 'مسیر (path_prefix)',
      cellSx: { direction: 'ltr', textAlign: 'left' },
      render: (r) => <Box component="span" sx={{ fontFamily: 'monospace' }}>{r.path_prefix}</Box>,
    },
    { key: 'method', label: 'متد' },
    {
      key: 'allowed_roles',
      label: 'نقش‌های مجاز',
      render: (r) =>
        r.is_public ? (
          <Chip label="عمومی" size="small" color="default" />
        ) : (r.allowed_roles || []).length === 0 ? (
          '—'
        ) : (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {(r.allowed_roles || []).map((roleName) => {
              const roleObj = roles.find((ro) => ro.name === roleName);
              const label = roleObj?.title?.trim() ? roleObj.title : roleName;
              return <Chip key={roleName} label={label} size="small" variant="outlined" />;
            })}
          </Box>
        ),
    },
    { key: 'is_public', label: 'عمومی', render: (r) => (r.is_public ? 'بله' : 'خیر') },
  ];
}

export function RulesPage() {
  const [list, setList] = useState<ApiAccessRule[]>([]);
  const [roles, setRoles] = useState<IamRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ApiAccessRule | null>(null);
  const [pathPrefix, setPathPrefix] = useState('');
  const [method, setMethod] = useState('*');
  const [allowedRoles, setAllowedRoles] = useState<string[]>([]);
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApiAccessRule | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchList = useCallback(() => {
    setLoading(true);
    setForbidden(false);
    const offset = page * rowsPerPage;
    iamApi
      .getRules({ limit: rowsPerPage, offset: page * rowsPerPage })
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items);
        setTotal(r.total ?? 0);
      })
      .catch((e: Error & { status?: number }) => {
        if (e.status === 403) setForbidden(true);
        else setList([]);
      })
      .finally(() => setLoading(false));
  }, [page, rowsPerPage]);

  const fetchRoles = useCallback(() => {
    iamApi
      .getRoles({ limit: 200 })
      .then((r) => setRoles(r.data || []))
      .catch(() => setRoles([]));
  }, []);

  useEffect(() => {
    fetchList();
    fetchRoles();
  }, [fetchList, fetchRoles]);

  const openCreate = () => {
    setEditing(null);
    setPathPrefix('');
    setMethod('*');
    setAllowedRoles([]);
    setIsPublic(false);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (r: ApiAccessRule) => {
    setEditing(r);
    setPathPrefix(r.path_prefix);
    setMethod(r.method);
    setAllowedRoles(Array.isArray(r.allowed_roles) ? r.allowed_roles : []);
    setIsPublic(r.is_public);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!pathPrefix.trim()) {
      setError('مسیر (path_prefix) الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await iamApi.updateRule(editing.id, {
          path_prefix: pathPrefix.trim(),
          method,
          allowed_roles: isPublic ? [] : allowedRoles,
          is_public: isPublic,
        });
      } else {
        await iamApi.createRule({
          path_prefix: pathPrefix.trim(),
          method,
          allowed_roles: isPublic ? [] : allowedRoles,
          is_public: isPublic,
        });
      }
      setDialogOpen(false);
      fetchList();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ذخیره.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await iamApi.deleteRule(deleteTarget.id);
      setDeleteTarget(null);
      fetchList();
    } finally {
      setDeleting(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const res = await iamApi.getRules({ limit: 10000, offset: 0 });
      const data = res.data ?? [];
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'iam-rules.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'خطا در اکسپورت JSON.');
    } finally {
      setExporting(false);
    }
  };

  const handleImportClick = () => {
    setImportMessage(null);
    fileInputRef.current?.click();
  };

  const handleImportFileChange: React.ChangeEventHandler<HTMLInputElement> = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setImportMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error('فرمت فایل نامعتبر است. انتظار آرایه JSON داریم.');
      }
      for (const item of parsed) {
        const obj = item as Partial<ApiAccessRule>;
        if (!obj.path_prefix) continue;
        await iamApi.createRule({
          path_prefix: obj.path_prefix,
          method: obj.method ?? '*',
          allowed_roles: Array.isArray(obj.allowed_roles) ? obj.allowed_roles : [],
          is_public: !!obj.is_public,
        });
      }
      setImportMessage('ایمپورت JSON با موفقیت انجام شد.');
      fetchList();
    } catch (e) {
      setImportMessage(e instanceof Error ? e.message : 'خطا در ایمپورت JSON.');
    } finally {
      setImporting(false);
    }
  };

  if (forbidden) {
    return (
      <Alert severity="error" className="mt-2">
        دسترسی غیرمجاز. شما به مدیریت قوانین دسترسی دسترسی ندارید.
      </Alert>
    );
  }

  return (
    <RequireComponentAccess componentAccess={access('rules-list')}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">قوانین دسترسی API</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="secondary" size="small" onClick={handleExportJson} disabled={exporting} componentAccess={access('export-json')}>
            {exporting ? 'در حال اکسپورت...' : 'اکسپورت JSON'}
          </Button>
          <Button variant="secondary" size="small" onClick={handleImportClick} disabled={importing} componentAccess={access('import-json')}>
            {importing ? 'در حال ایمپورت...' : 'ایمپورت JSON'}
          </Button>
          <Button variant="primary" startIcon={<AddIcon />} onClick={openCreate} componentAccess={access('add-form')}>
            افزودن قانون
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportFileChange}
          />
        </Box>
      </Box>
      {importMessage && (
        <Alert severity={importMessage.includes('موفق') ? 'success' : 'error'} className="mb-2" onClose={() => setImportMessage(null)}>
          {importMessage}
        </Alert>
      )}

      <Box>
        {loading && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            در حال بارگذاری...
          </Typography>
        )}
        {!loading && list.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            قانونی ثبت نشده است.
          </Typography>
        )}
        {!loading && list.length > 0 && (
          <DataGrid<ApiAccessRule>
            columns={getRuleColumns(roles)}
            data={list}
            keyExtractor={(r) => r.id}
            componentAccess={access('rules-list')}
            actions={(r) => (
              <>
                <IconButton size="small" onClick={() => openEdit(r)} aria-label="ویرایش" componentAccess={access('edit-form')}>
                  <EditIcon />
                </IconButton>
                <IconButton size="small" color="error" onClick={() => setDeleteTarget(r)} aria-label="حذف" componentAccess={access('delete-item')}>
                  <DeleteIcon />
                </IconButton>
              </>
            )}
          />
        )}
        <TablePagination
          count={total}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelRowsPerPage="در هر صفحه:"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} از ${count !== -1 ? count : `بیش از ${to}`}`}
          componentAccess={access('rules-list')}
        />
      </Box>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        componentAccess={access(editing ? 'edit-form' : 'add-form')}
      >
        <DialogTitle>{editing ? 'ویرایش قانون' : 'افزودن قانون'}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" className="mb-2" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <MuiTextField
            fullWidth
            label="مسیر (path_prefix)"
            value={pathPrefix}
            onChange={(e) => setPathPrefix(e.target.value)}
            placeholder="/api/v1/example"
            margin="normal"
            required
          />
          <MuiTextField
            select
            fullWidth
            label="متد"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            margin="normal"
          >
            {METHOD_OPTIONS.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
              </MenuItem>
            ))}
          </MuiTextField>
          <FormControlLabel
            control={<Switch checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />}
            label="عمومی (بدون نیاز به نقش)"
            sx={{ mt: 1, display: 'block' }}
          />
          {!isPublic && (
            <Box sx={{ mt: 2 }}>
              <Autocomplete<IamRole, true>
                multiple
                options={roles}
                getOptionLabel={(r) => (r.title && r.title.trim() ? r.title : r.name)}
                value={roles.filter((r) => allowedRoles.includes(r.name))}
                onChange={(_, newValue) => setAllowedRoles(newValue.map((r) => r.name))}
                isOptionEqualToValue={(opt, val) => opt.id === val.id}
                renderInput={(params) => (
                  <MuiTextField
                    {...params}
                    label="نقش‌های مجاز"
                    placeholder="از لیست نقش‌ها انتخاب کنید"
                  />
                )}
                renderTags={(value, getTagProps) =>
                  value.map((option, index) => (
                    <Chip
                      label={option.title && option.title.trim() ? option.title : option.name}
                      size="small"
                      {...getTagProps({ index })}
                    />
                  ))
                }
              />
              <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                فقط از نقش‌های تعریف‌شده در بخش «نقش‌ها» انتخاب کنید. برای افزودن نقش با نوتیشن (نقش · اپ · پکیج · مسیر سازمان) به بخش نقش‌ها بروید.
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} componentAccess={access('delete-item')}>
        <DialogTitle>حذف قانون</DialogTitle>
        <DialogContent>
          آیا از حذف قانون «{deleteTarget?.path_prefix}» اطمینان دارید؟
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>انصراف</Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'در حال حذف...' : 'حذف'}
          </Button>
        </DialogActions>
      </Dialog>

    </RequireComponentAccess>
  );
}
