import { useCallback, useEffect, useState } from 'react';
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  FormControlLabel,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  Chip,
  Box,
  Typography,
  TextField,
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
import { iamApi, type GatewayApiItem } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';



function formatDate(s: string | null): string {
  if (!s) return '—';
  try {
    const d = new Date(s);
    return d.toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return s;
  }
}

const access = (componentName: string) => getComponentAccessObject('/gateway-apis', '/', componentName);


const gatewayApiColumns: DataGridColumn<GatewayApiItem>[] = [
  { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as GatewayApiItem & { _row?: number })._row ?? '' },
  {
    key: 'path',
    label: 'مسیر',
    cellSx: { direction: 'ltr', textAlign: 'left' },
    render: (item) => (
      <Box component="span" sx={{ fontFamily: 'monospace', maxWidth: 320 }} title={item.path}>
        {item.path.length > 48 ? item.path.slice(0, 48) + '…' : item.path}
      </Box>
    ),
  },
  { key: 'method', label: 'متد' },
  {
    key: 'is_enabled',
    label: 'وضعیت',
    render: (item) =>
      item.is_enabled ? (
        <Chip label="فعال" size="small" color="success" />
      ) : (
        <Chip label="بسته" size="small" color="error" />
      ),
  },
  { key: 'first_seen_at', label: 'اولین دیده‌شده', render: (item) => formatDate(item.first_seen_at) },
  { key: 'last_seen_at', label: 'آخرین دیده‌شده', render: (item) => formatDate(item.last_seen_at) },
];

export function GatewayApisPage() {
  const [list, setList] = useState<GatewayApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GatewayApiItem | null>(null);
  const [isEnabled, setIsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GatewayApiItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);

  const fetchList = useCallback(() => {
    setLoading(true);
    setForbidden(false);
    const params: Parameters<typeof iamApi.getGatewayApis>[0] = {
      limit: rowsPerPage,
      offset: page * rowsPerPage,
    };
    if (filterStatus === 'enabled') params.is_enabled = true;
    if (filterStatus === 'disabled') params.is_enabled = false;
    const offset = page * rowsPerPage;
    iamApi
      .getGatewayApis(params)
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as GatewayApiItem[]);
        setTotal(r.total ?? 0);
      })
      .catch((e: Error & { status?: number }) => {
        if (e.status === 403) setForbidden(true);
        else setList([]);
      })
      .finally(() => setLoading(false));
  }, [filterStatus, page, rowsPerPage]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    setPage(0);
  }, [filterStatus]);

  const openEdit = (item: GatewayApiItem) => {
    setEditing(item);
    setIsEnabled(item.is_enabled);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await iamApi.updateGatewayApi(editing.id, { is_enabled: isEnabled });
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
      await iamApi.deleteGatewayApi(deleteTarget.id);
      setDeleteTarget(null);
      fetchList();
    } finally {
      setDeleting(false);
    }
  };

  if (forbidden) {
    return (
      <Alert severity="error" className="mt-2">
        دسترسی غیرمجاز. شما به مدیریت لیست APIهای گیت‌وی دسترسی ندارید.
      </Alert>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6">لیست APIهای گیت‌وی</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <RequireComponentAccess componentAccess={access('api-list')}>
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>وضعیت</InputLabel>
              <Select
                value={filterStatus}
                label="وضعیت"
                onChange={(e) => setFilterStatus(e.target.value as 'all' | 'enabled' | 'disabled')}
              >
                <MenuItem value="all">همه</MenuItem>
                <MenuItem value="enabled">فقط فعال</MenuItem>
                <MenuItem value="disabled">فقط غیرفعال</MenuItem>
              </Select>
            </FormControl>
          </RequireComponentAccess>
          <Button variant="secondary" startIcon={<RefreshIcon />} onClick={fetchList} size="small" componentAccess={access('api-list')}>
            بروزرسانی
          </Button>
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        APIهایی که از گیت‌وی فراخوانی می‌شوند اینجا ثبت می‌شوند. با غیرفعال کردن یک API، دسترسی به آن از گیت‌وی بلاک می‌شود و سپس قوانین دسترسی (rules) برای APIهای فعال اعمال می‌شوند.
      </Typography>

      <Box>
        {loading && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            در حال بارگذاری...
          </Typography>
        )}
        {!loading && list.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            APIای ثبت نشده است. با فراخوانی API از طریق گیت‌وی، رکوردها اینجا ظاهر می‌شوند.
          </Typography>
        )}
        {!loading && list.length > 0 && (
          <DataGrid<GatewayApiItem>
            columns={gatewayApiColumns}
            data={list}
            keyExtractor={(item) => item.id}
            componentAccess={access('api-list')}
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
          componentAccess={access('api-list')}
        />
      </Box>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        componentAccess={access('edit-form')}
      >
        <DialogTitle>ویرایش API گیت‌وی</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" className="mb-2" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {editing && (
            <TextField
              fullWidth
              label="مسیر"
              value={editing.path}
              margin="normal"
              InputProps={{ readOnly: true }}
              size="small"
            />
          )}
          <FormControlLabel
            control={<Switch checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} />}
            label="فعال (اجازه عبور از گیت‌وی)"
            sx={{ mt: 1, display: 'block' }}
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
        <DialogTitle>حذف از لیست</DialogTitle>
        <DialogContent>
          با حذف، این API از لیست حذف می‌شود؛ با اولین فراخوانی مجدد از گیت‌وی دوباره اضافه می‌شود. آیا ادامه می‌دهید؟
          {deleteTarget && (
            <Typography variant="body2" sx={{ mt: 1 }} fontFamily="monospace">
              {deleteTarget.method} {deleteTarget.path}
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
