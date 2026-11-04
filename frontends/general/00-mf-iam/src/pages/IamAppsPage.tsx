import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Box,
  Typography,
  Alert,
  Autocomplete,
  DataGrid,
  TablePagination,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@integrated-systems/shared-ui';
import type { AutocompleteOption, DataGridColumn } from '@integrated-systems/shared-ui';
import { iamApi, type IamAppItem, type IamRole } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';


const access = (componentName: string) => getComponentAccessObject('/role-build-settings', '/apps', componentName);



const columns: DataGridColumn<IamAppItem>[] = [
  { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as IamAppItem & { _row?: number })._row ?? '' },
  { key: 'name', label: 'نام (انگلیسی)', bold: true, cellSx: { fontFamily: 'monospace', direction: 'ltr' } },
  { key: 'title', label: 'عنوان', render: (r) => r.title || '—' },
  { key: 'description', label: 'توضیح', render: (r) => r.description || '—' },
];

export function IamAppsPage() {
  const [list, setList] = useState<IamAppItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [q, setQ] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<IamAppItem | null>(null);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IamAppItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [roles, setRoles] = useState<IamRole[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);

  const roleOptions = useMemo<AutocompleteOption[]>(
    () =>
      roles.map((r) => ({
        value: r.name,
        label: r.title && r.title.trim() ? r.title : r.name,
      })),
    [roles],
  );

  const fetchList = useCallback(() => {
    setLoading(true);
    setForbidden(false);
    const offset = page * rowsPerPage;
    iamApi
      .getIamApps({ q: q.trim() || undefined, limit: rowsPerPage, offset })
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as IamAppItem[]);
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

  useEffect(() => {
    iamApi
      .getRoles({ limit: 1000 })
      .then((r) => setRoles(r.data || []))
      .catch(() => setRoles([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setTitle('');
    setDescription('');
    setSelectedRoles([]);
    setError(null);
    setDialogOpen(true);
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const res = await iamApi.getIamApps({ limit: 10000, offset: 0 });
      const data = res.data ?? [];
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'iam-apps.json';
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
        const obj = item as Partial<IamAppItem>;
        if (!obj.name) continue;
        await iamApi.createIamApp({
          name: obj.name,
          title: (obj.title ?? null) as string | null,
          description: (obj.description ?? null) as string | null,
          related_roles: Array.isArray(obj.related_roles)
            ? obj.related_roles
                .map((v) => (typeof v === 'string' ? v.trim() : ''))
                .filter((v) => v.length > 0)
            : undefined,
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

  const openEdit = (item: IamAppItem) => {
    setEditing(item);
    setName(item.name);
    setTitle(item.title ?? '');
    setDescription(item.description ?? '');
    setSelectedRoles(Array.isArray(item.related_roles) ? item.related_roles : []);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError('نام الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const cleanSelected = Array.from(new Set(selectedRoles.map((v) => v.trim()).filter((v) => v.length > 0)));
      if (editing) {
        await iamApi.updateIamApp(editing.id, {
          name: name.trim(),
          title: title.trim() || null,
          description: description.trim() || null,
          related_roles: cleanSelected,
        });
      } else {
        await iamApi.createIamApp({
          name: name.trim(),
          title: title.trim() || null,
          description: description.trim() || null,
          related_roles: cleanSelected,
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
      await iamApi.deleteIamApp(deleteTarget.id);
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
        <Typography variant="h6">اپ‌ها (مرجع نوتیشن نقش)</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="small"
            onClick={handleExportJson}
            disabled={exporting}
            componentAccess={access('export-json')}
          >
            {exporting ? 'در حال اکسپورت...' : 'اکسپورت JSON'}
          </Button>
          <Button
            variant="secondary"
            size="small"
            onClick={handleImportClick}
            disabled={importing}
            componentAccess={access('import-json')}
          >
            {importing ? 'در حال ایمپورت...' : 'ایمپورت JSON'}
          </Button>
          <Button
            variant="primary"
            startIcon={<AddIcon />}
            onClick={openCreate}
            componentAccess={access('add-form')}
          >
            افزودن اپ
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
        placeholder="جستجو..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
        sx={{ mb: 2, minWidth: 200 }}
        componentAccess={access('apps-list')}
      />
      {loading && <Typography color="text.secondary">در حال بارگذاری...</Typography>}
      {!loading && list.length === 0 && <Typography color="text.secondary">موردی یافت نشد.</Typography>}
      {!loading && list.length > 0 && (
        <>
          <DataGrid<IamAppItem>
            columns={columns}
            data={list}
            keyExtractor={(r) => r.id}
            componentAccess={access('apps-list')}
            actions={(r) => (
              <>
                <IconButton
                  size="small"
                  onClick={() => openEdit(r)}
                  aria-label="ویرایش"
                  componentAccess={access('edit-form')}
                >
                  <EditIcon />
                </IconButton>
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => setDeleteTarget(r)}
                  aria-label="حذف"
                  componentAccess={access('delete-item')}
                >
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
            componentAccess={access('apps-list')}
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
        <DialogTitle>{editing ? 'ویرایش اپ' : 'افزودن اپ'}</DialogTitle>
        <DialogContent>
          {error && (
            <Box sx={{ mb: 2 }}>
              <Alert severity="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            </Box>
          )}
          <TextField fullWidth label="نام (انگلیسی)" value={name} onChange={(e) => setName(e.target.value)} margin="normal" required placeholder="مثال: soha, final" />
          <TextField fullWidth label="عنوان" value={title} onChange={(e) => setTitle(e.target.value)} margin="normal" placeholder="عنوان نمایشی (فارسی یا هر زبان)" />
          <TextField fullWidth label="توضیح" value={description} onChange={(e) => setDescription(e.target.value)} margin="normal" multiline minRows={2} />
          <Box sx={{ mt: 2 }}>
            <Autocomplete
              multiple
              options={roleOptions}
              value={selectedRoles}
              onChange={setSelectedRoles}
              label="نقش‌های مرتبط با این اپ"
              placeholder="نقش‌ها را از لیست انتخاب کنید"
              fullWidth
              margin="normal"
            />
            <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
              این لیست فقط برای مستندسازی و استفاده در سرویس SSO است و منطق دسترسی API را تغییر نمی‌دهد.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}
        componentAccess={access('delete-item')}>
        <DialogTitle>حذف اپ</DialogTitle>
        <DialogContent>آیا از حذف «{deleteTarget?.title || deleteTarget?.name}» اطمینان دارید؟</DialogContent>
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
