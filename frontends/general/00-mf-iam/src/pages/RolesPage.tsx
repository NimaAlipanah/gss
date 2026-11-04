import { useCallback, useEffect, useRef, useState } from 'react';
import { TextField as MuiTextField } from '@mui/material';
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
import { iamApi, type IamRole, type IamAppItem, type IamPackageItem, type IamRoleNameItem, type IamOrganPathItem, type IamTagItem } from '../api/client';
import { RoleNotationEditor } from '../components/RoleNotationEditor';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const access = (componentName: string) => getComponentAccessObject('/roles', '/', componentName);

const roleColumns: DataGridColumn<IamRole>[] = [
  { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as IamRole & { _row?: number })._row ?? '' },
  { key: 'title', label: 'عنوان', render: (r) => r.title || '—', bold: true },
  {
    key: 'name',
    label: 'نام (نوتیشن)',
    cellSx: { fontFamily: 'monospace', fontSize: '0.85rem' },
    render: (r) => r.name,
  },
  { key: 'description', label: 'توضیح', render: (r) => r.description || '—' },
];

export function RolesPage() {
  const [list, setList] = useState<IamRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<IamRole | null>(null);
  const [notation, setNotation] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IamRole | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);
  const [refApps, setRefApps] = useState<IamAppItem[]>([]);
  const [refPackages, setRefPackages] = useState<IamPackageItem[]>([]);
  const [refRoleNames, setRefRoleNames] = useState<IamRoleNameItem[]>([]);
  const [refOrganPaths, setRefOrganPaths] = useState<IamOrganPathItem[]>([]);
  const [refTags, setRefTags] = useState<IamTagItem[]>([]);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchList = useCallback(() => {
    setLoading(true);
    setForbidden(false);
    const offset = page * rowsPerPage;
    iamApi
      .getRoles({ limit: rowsPerPage, offset })
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as IamRole[]);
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

  useEffect(() => {
    Promise.all([
      iamApi.getIamApps({ limit: 500 }).then((r) => setRefApps(r.data || [])),
      iamApi.getIamPackages({ limit: 500 }).then((r) => setRefPackages(r.data || [])),
      iamApi.getIamRoleNames({ limit: 500 }).then((r) => setRefRoleNames(r.data || [])),
      iamApi.getIamOrganPaths({ limit: 500 }).then((r) => setRefOrganPaths(r.data || [])),
      iamApi.getIamTags({ limit: 500 }).then((r) => setRefTags(r.data || [])),
    ]).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setNotation('');
    setTitle('');
    setDescription('');
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (r: IamRole) => {
    setEditing(r);
    setNotation(r.name);
    setTitle(r.title ?? '');
    setDescription(r.description ?? '');
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const nameTrim = notation.trim();
    if (!nameTrim) {
      setError('نوتیشن نقش الزامی است (نوع، نام نقش و در صورت نیاز اپ، پکیج و مسیر سازمان را پر کنید).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await iamApi.updateRole(editing.id, {
          name: nameTrim,
          title: title.trim() || null,
          description: description.trim() || null,
        });
      } else {
        await iamApi.createRole({
          name: nameTrim,
          title: title.trim() || null,
          description: description.trim() || null,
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
    setDeleteError(null);
    try {
      await iamApi.deleteRole(deleteTarget.id);
      setDeleteTarget(null);
      fetchList();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'امکان حذف وجود ندارد (نقش در استفاده است).');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const res = await iamApi.getRoles({ limit: 10000, offset: 0 });
      const data = res.data ?? [];
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'iam-roles.json';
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
        const obj = item as Partial<IamRole>;
        if (!obj.name) continue;
        await iamApi.createRole({
          name: obj.name,
          title: (obj.title ?? null) as string | null,
          description: (obj.description ?? null) as string | null,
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
        دسترسی غیرمجاز. شما به مدیریت نقش‌ها دسترسی ندارید.
      </Alert>
    );
  }

  return (
    <RequireComponentAccess componentAccess={access('roles-list')}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">نقش‌ها</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="secondary" size="small" onClick={handleExportJson} disabled={exporting} componentAccess={access('export-json')}>
            {exporting ? 'در حال اکسپورت...' : 'اکسپورت JSON'}
          </Button>
          <Button variant="secondary" size="small" onClick={handleImportClick} disabled={importing} componentAccess={access('import-json')}>
            {importing ? 'در حال ایمپورت...' : 'ایمپورت JSON'}
          </Button>
          <Button variant="primary" startIcon={<AddIcon />} onClick={openCreate} componentAccess={access('add-form')}>
            افزودن نقش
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
            نقشی ثبت نشده است.
          </Typography>
        )}
        {!loading && list.length > 0 && (
          <DataGrid<IamRole>
            columns={roleColumns}
            data={list}
            keyExtractor={(r) => r.id}
            componentAccess={access('roles-list')}
            actions={(r) => (
              <>
                <IconButton size="small" onClick={() => openEdit(r)} aria-label="ویرایش" componentAccess={access('edit-form')}>
                  <EditIcon />
                </IconButton>
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => {
                    setDeleteTarget(r);
                    setDeleteError(null);
                  }}
                  aria-label="حذف"
                  componentAccess={access('delete-item')}
                >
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
          componentAccess={access('roles-list')}
        />
      </Box>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        componentAccess={access(editing ? 'edit-form' : 'add-form')}
      >
        <DialogTitle>{editing ? 'ویرایش نقش' : 'افزودن نقش'}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" className="mb-2" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          <RoleNotationEditor
            initialValue={editing?.name ?? null}
            onNotationChange={setNotation}
            showActions={false}
            disabled={saving}
            apps={refApps}
            packages={refPackages}
            roleNames={refRoleNames}
            organPaths={refOrganPaths}
            tags={refTags}
          />
          <MuiTextField
            fullWidth
            label="عنوان"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: مدیر سیستم، توسعه‌دهنده اپ ساها"
            margin="normal"
          />
          <MuiTextField
            fullWidth
            label="توضیح"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="توضیح اختیاری برای این نقش"
            margin="normal"
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving || !notation.trim()}>
            {saving ? 'در حال ذخیره...' : editing ? 'بروزرسانی نقش' : 'ذخیره نقش'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => { setDeleteTarget(null); setDeleteError(null); }} componentAccess={access('delete-item')}>
        <DialogTitle>حذف نقش</DialogTitle>
        <DialogContent>
          {deleteError && (
            <Alert severity="error" className="mb-2">
              {deleteError}
            </Alert>
          )}
          آیا از حذف نقش «{deleteTarget?.name}» اطمینان دارید؟ در صورت استفاده در قوانین دسترسی یا تخصیص به کاربران، حذف امکان‌پذیر نیست.
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => { setDeleteTarget(null); setDeleteError(null); }}>انصراف</Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'در حال حذف...' : 'حذف'}
          </Button>
        </DialogActions>
      </Dialog>
    </RequireComponentAccess>
  );
}
