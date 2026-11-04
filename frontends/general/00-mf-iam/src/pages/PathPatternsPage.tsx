import { useCallback, useEffect, useRef, useState } from 'react';
import { TextField as MuiTextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import RefreshIcon from '@mui/icons-material/Refresh';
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
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import { iamApi, type PathPatternItem } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const access = (componentName: string) => getComponentAccessObject('/path-patterns', '/', componentName);


const pathPatternColumns: DataGridColumn<PathPatternItem>[] = [
  { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as PathPatternItem & { _row?: number })._row ?? '' },
  { key: 'prefix', label: 'پیشوند (prefix)', cellSx: { direction: 'ltr', textAlign: 'left' }, render: (item) => <Box component="span" sx={{ fontFamily: 'monospace' }}>{item.prefix}</Box> },
  { key: 'param_name', label: 'نام پارامتر', cellSx: { direction: 'ltr', textAlign: 'left' }, render: (item) => <Box component="span" sx={{ fontFamily: 'monospace' }}>:{item.param_name}</Box> },
  { key: 'sort_order', label: 'ترتیب', render: (item) => item.sort_order ?? '—' },
];

export function PathPatternsPage() {
  const [list, setList] = useState<PathPatternItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PathPatternItem | null>(null);
  const [prefix, setPrefix] = useState('');
  const [paramName, setParamName] = useState('');
  const [sortOrder, setSortOrder] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PathPatternItem | null>(null);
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
      .getPathPatterns({ limit: rowsPerPage, offset })
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as PathPatternItem[]);
        setTotal(r.total ?? 0);
      })
      .catch((e: Error & { status?: number }) => {
        if (e.status === 403) setForbidden(true);
        else setList([]);
      })
      .finally(() => setLoading(false));
  }, [page, rowsPerPage]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setPrefix('');
    setParamName('');
    setSortOrder('');
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (item: PathPatternItem) => {
    setEditing(item);
    setPrefix(item.prefix);
    setParamName(item.param_name);
    setSortOrder(item.sort_order ?? '');
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const prefixNorm = prefix.trim() ? (prefix.trim().endsWith('/') ? prefix.trim() : prefix.trim() + '/') : '';
    if (!prefixNorm) {
      setError('پیشوند مسیر الزامی است.');
      return;
    }
    if (!paramName.trim()) {
      setError('نام پارامتر الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await iamApi.updatePathPattern(editing.id, {
          prefix: prefixNorm,
          param_name: paramName.trim(),
          sort_order: sortOrder === '' ? null : Number(sortOrder),
        });
      } else {
        await iamApi.createPathPattern({
          prefix: prefixNorm,
          param_name: paramName.trim(),
          sort_order: sortOrder === '' ? null : Number(sortOrder),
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
      await iamApi.deletePathPattern(deleteTarget.id);
      setDeleteTarget(null);
      fetchList();
    } finally {
      setDeleting(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const res = await iamApi.getPathPatterns({ limit: 10000, offset: 0 });
      const data = res.data ?? [];
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'iam-path-patterns.json';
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
        const obj = item as Partial<PathPatternItem>;
        if (!obj.prefix || !obj.param_name) continue;
        await iamApi.createPathPattern({
          prefix: obj.prefix,
          param_name: obj.param_name,
          sort_order: obj.sort_order ?? null,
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
        دسترسی غیرمجاز. شما به مدیریت الگوهای مسیر دسترسی ندارید.
      </Alert>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6">الگوهای مسیر گیت‌وی</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="secondary" size="small" onClick={handleExportJson} disabled={exporting} componentAccess={access('export-json')}>
            {exporting ? 'در حال اکسپورت...' : 'اکسپورت JSON'}
          </Button>
          <Button variant="secondary" size="small" onClick={handleImportClick} disabled={importing} componentAccess={access('import-json')}>
            {importing ? 'در حال ایمپورت...' : 'ایمپورت JSON'}
          </Button>
          <Button variant="primary" startIcon={<AddIcon />} onClick={openCreate} size="small" componentAccess={access('add-form')}>
            افزودن الگو
          </Button>
          <Button variant="secondary" startIcon={<RefreshIcon />} onClick={fetchList} size="small" componentAccess={access('path-patterns-list')}>
            بروزرسانی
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
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        این الگوها برای نرمال‌سازی مسیرهای API در گیت‌وی استفاده می‌شوند. مثلاً /api/v1/base-entity/persons/xxx به
        /api/v1/base-entity/persons/:personId تبدیل می‌شود. گیت‌وی این لیست را هر دقیقه از دیتابیس بارگذاری می‌کند.
      </Typography>

      <Box>
        {importMessage && (
          <Alert severity={importMessage.includes('موفق') ? 'success' : 'error'} className="mb-2" onClose={() => setImportMessage(null)}>
            {importMessage}
          </Alert>
        )}
        {loading && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            در حال بارگذاری...
          </Typography>
        )}
        {!loading && list.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            الگویی ثبت نشده است.
          </Typography>
        )}
        {!loading && list.length > 0 && (
          <DataGrid<PathPatternItem>
            columns={pathPatternColumns}
            data={list}
            keyExtractor={(item) => item.id}
            componentAccess={access('path-patterns-list')}
            actions={(item) => (
              <>
                <IconButton size="small" onClick={() => openEdit(item)} aria-label="ویرایش" componentAccess={access('edit-form')}>
                  <EditIcon />
                </IconButton>
                <IconButton size="small" color="error" onClick={() => setDeleteTarget(item)} aria-label="حذف" componentAccess={access('delete-item')}>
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
          componentAccess={access('path-patterns-list')}
        />
      </Box>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        componentAccess={access(editing ? 'edit-form' : 'add-form')}
      >
        <DialogTitle>{editing ? 'ویرایش الگو' : 'افزودن الگو'}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" className="mb-2" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <MuiTextField
            fullWidth
            label="پیشوند مسیر (prefix)"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            placeholder="/api/v1/base-entity/persons/"
            margin="normal"
            size="small"
            helperText="با اسلش (/) پایان یابد"
          />
          <MuiTextField
            fullWidth
            label="نام پارامتر (param_name)"
            value={paramName}
            onChange={(e) => setParamName(e.target.value)}
            placeholder="personId"
            margin="normal"
            size="small"
            helperText="مثال: personId → مسیر به :personId نرمال می‌شود"
          />
          <MuiTextField
            fullWidth
            type="number"
            label="ترتیب (sort_order)"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
            margin="normal"
            size="small"
            inputProps={{ min: 0 }}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} componentAccess={access('delete-item')}>
        <DialogTitle>حذف الگو</DialogTitle>
        <DialogContent>
          آیا از حذف این الگو اطمینان دارید؟ گیت‌وی پس از بروزرسانی کش دیگر از آن استفاده نخواهد کرد.
          {deleteTarget && (
            <Typography variant="body2" sx={{ mt: 1 }} fontFamily="monospace">
              {deleteTarget.prefix} → :{deleteTarget.param_name}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>انصراف</Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'در حال حذف...' : 'حذف'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
