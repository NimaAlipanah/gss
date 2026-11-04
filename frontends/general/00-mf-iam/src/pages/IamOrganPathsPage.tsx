import { useCallback, useEffect, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  DataGrid,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
  Alert,
  TablePagination,
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import { iamApi, type IamOrganPathItem } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';


const access = (componentName: string) => getComponentAccessObject('/role-build-settings', '/organ-paths', componentName);


const columns: DataGridColumn<IamOrganPathItem>[] = [
  { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as IamOrganPathItem & { _row?: number })._row ?? '' },
  { key: 'path', label: 'مسیر (نوتیشن)', cellSx: { fontFamily: 'monospace', direction: 'ltr' }, render: (r) => r.path },
  { key: 'title', label: 'عنوان', render: (r) => r.title || '—' },
];

export function IamOrganPathsPage() {
  const [list, setList] = useState<IamOrganPathItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [q, setQ] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<IamOrganPathItem | null>(null);
  const [path, setPath] = useState('');
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IamOrganPathItem | null>(null);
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
      .getIamOrganPaths({ q: q.trim() || undefined, limit: rowsPerPage, offset })
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as IamOrganPathItem[]);
        setTotal(r.total ?? 0);
      })
      .catch((e: Error & { status?: number }) => {
        if (e.status === 403) setForbidden(true);
        else setList([]);
      })
      .finally(() => setLoading(false));
  }, [q, page, rowsPerPage]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditing(null);
    setPath('');
    setTitle('');
    setError(null);
    setDialogOpen(true);
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const res = await iamApi.getIamOrganPaths({ limit: 10000, offset: 0 });
      const data = res.data ?? [];
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'iam-organ-paths.json';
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
        const obj = item as Partial<IamOrganPathItem>;
        if (!obj.path) continue;
        await iamApi.createIamOrganPath({
          path: obj.path,
          title: (obj.title ?? null) as string | null,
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

  const openEdit = (item: IamOrganPathItem) => {
    setEditing(item);
    setPath(item.path);
    setTitle(item.title ?? '');
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!path.trim()) {
      setError('مسیر الزامی است (مثال: IR2O2 یا IR2O2*).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await iamApi.updateIamOrganPath(editing.id, { path: path.trim(), title: title.trim() || null });
      } else {
        await iamApi.createIamOrganPath({ path: path.trim(), title: title.trim() || null });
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
      await iamApi.deleteIamOrganPath(deleteTarget.id);
      setDeleteTarget(null);
      fetchList();
    } finally {
      setDeleting(false);
    }
  };

  if (forbidden) {
    return (
      <Alert severity="error" className="mt-2 mb-2">
        دسترسی غیرمجاز.
      </Alert>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Typography variant="h6">مسیرهای سازمانی (مرجع نوتیشن)</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="secondary" size="small" onClick={handleExportJson} disabled={exporting} componentAccess={access('export-json')}>
            {exporting ? 'در حال اکسپورت...' : 'اکسپورت JSON'}
          </Button>
          <Button variant="secondary" size="small" onClick={handleImportClick} disabled={importing} componentAccess={access('import-json')}>
            {importing ? 'در حال ایمپورت...' : 'ایمپورت JSON'}
          </Button>
          <Button variant="primary" startIcon={<AddIcon />} onClick={openCreate} componentAccess={access('add-form')}>
            افزودن مسیر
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
      <TextField
        size="small"
        placeholder="جستجو در مسیر یا عنوان..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
        sx={{ mb: 2, minWidth: 200 }}
        componentAccess={access('organ-paths-list')}
      />
      {loading && <Typography color="text.secondary">در حال بارگذاری...</Typography>}
      {!loading && list.length === 0 && <Typography color="text.secondary">موردی یافت نشد.</Typography>}
      {!loading && list.length > 0 && (
        <>
          <DataGrid<IamOrganPathItem>
            columns={columns}
            data={list}
            keyExtractor={(r) => r.id}
            componentAccess={access('organ-paths-list')}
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
          <TablePagination
            count={total}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
            labelRowsPerPage="در هر صفحه:"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} از ${count !== -1 ? count : `بیش از ${to}`}`}
            componentAccess={access('organ-paths-list')}
          />
        </>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        componentAccess={access(editing ? 'edit-form' : 'add-form')}
      >
        <DialogTitle>{editing ? 'ویرایش مسیر سازمانی' : 'افزودن مسیر سازمانی'}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" className="mb-2" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <TextField
            fullWidth
            label="مسیر (نوتیشن)"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="IR2O2 یا IR2O2* یا IR2O2O(5)"
            margin="normal"
            required
          />
          <TextField fullWidth label="عنوان (اختیاری)" value={title} onChange={(e) => setTitle(e.target.value)} margin="normal" />
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} componentAccess={access('delete-item')}>
        <DialogTitle>حذف مسیر سازمانی</DialogTitle>
        <DialogContent>آیا از حذف «{deleteTarget?.path}» اطمینان دارید؟</DialogContent>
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
