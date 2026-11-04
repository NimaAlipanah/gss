import { useCallback, useEffect, useState } from 'react';
import {
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField as MuiTextField,
  InputAdornment,
} from '@mui/material';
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
  TextField,
  RequireComponentAccess,
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import KeyIcon from '@mui/icons-material/Key';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import { iamApi, type IamUser } from '../api/client';

const access = (componentName: string) => getComponentAccessObject('/users', '/', componentName);

const MIN_PASSWORD_LENGTH = 6;
const BASE_ENTITY_PERSONS = '/api/v1/base-entity/persons';

/** استعلام شخص از base-entity با کد ملی؛ خروجی rand_id (شناسه شخص) */
async function lookupPersonByNatCode(natCode: string): Promise<{ randId: string; displayName?: string } | null> {
  const q = natCode.trim();
  if (!q) return null;
  const res = await fetch(`${BASE_ENTITY_PERSONS}?natcode=${encodeURIComponent(q)}&limit=1`, { credentials: 'include' });
  if (!res.ok) throw new Error('خطا در استعلام از base-entity');
  const json = await res.json();
  const data = json?.data;
  if (!Array.isArray(data) || data.length === 0) return null;
  const p = data[0];
  const randId = p?.randId ?? p?.rand_id;
  if (!randId) return null;
  const fname = p?.firstName ?? p?.fname ?? '';
  const lname = p?.lastName ?? p?.lname ?? '';
  const displayName = `${fname} ${lname}`.trim() || randId;
  return { randId: String(randId), displayName };
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return s;
  }
}

const userColumns: DataGridColumn<IamUser>[] = [
  { key: 'row', label: 'ردیف', width: 70, render: (u) => (u as IamUser & { _row?: number })._row ?? '' },
  { key: 'id', label: 'شناسه' },
  { key: 'display_name', label: 'نمایش‌نام', render: (u) => u.display_name || '—' },
  { key: 'persons_ucid', label: 'persons_ucid', render: (u) => <Box component="span" sx={{ fontFamily: 'monospace' }}>{u.persons_ucid}</Box> },
  {
    key: 'status',
    label: 'وضعیت',
    render: (u) =>
      u.status === 1 ? (
        <Chip label="فعال" size="small" color="success" />
      ) : (
        <Chip label="غیرفعال" size="small" color="default" />
      ),
  },
  {
    key: 'roles',
    label: 'نقش‌ها',
    render: (u) =>
      (u.roles || []).length === 0 ? (
        '—'
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {(u.roles || []).map((r) => (
            <Chip key={r} label={r} size="small" variant="outlined" sx={{ fontFamily: 'inherit' }} />
          ))}
        </Box>
      ),
  },
  { key: 'created_at', label: 'تاریخ ایجاد', render: (u) => formatDate(u.created_at) },
];

export function UsersPage() {
  const [list, setList] = useState<IamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [editOpen, setEditOpen] = useState(false);
  const [editUser, setEditUser] = useState<IamUser | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [userStatus, setUserStatus] = useState<number>(1);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [natCodeInput, setNatCodeInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<{ randId: string; displayName?: string } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetUser, setResetUser] = useState<IamUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createNatCode, setCreateNatCode] = useState('');
  const [createLookupLoading, setCreateLookupLoading] = useState(false);
  const [createLookupError, setCreateLookupError] = useState<string | null>(null);
  const [createLookupResult, setCreateLookupResult] = useState<{ randId: string; displayName?: string } | null>(null);
  const [createPassword, setCreatePassword] = useState('');
  const [createConfirmPassword, setCreateConfirmPassword] = useState('');
  const [createDisplayName, setCreateDisplayName] = useState('');
  const [createStatus, setCreateStatus] = useState(1);
  const [createSaving, setCreateSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);

  const fetchList = useCallback(() => {
    setLoading(true);
    setForbidden(false);
    const params: Parameters<typeof iamApi.getUsers>[0] = {
      limit: rowsPerPage,
      offset: page * rowsPerPage,
    };
    if (searchQ.trim()) params.q = searchQ.trim();
    if (statusFilter !== '') params.status = parseInt(statusFilter, 10);
    const offset = page * rowsPerPage;
    iamApi
      .getUsers(params)
      .then((r) => {
        const items = (r.data || [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as IamUser[]);
        setTotal(r.total ?? 0);
      })
      .catch((e: Error & { status?: number }) => {
        if (e.status === 403) setForbidden(true);
        else setList([]);
      })
      .finally(() => setLoading(false));
  }, [searchQ, statusFilter, page, rowsPerPage]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    setPage(0);
  }, [searchQ, statusFilter]);

  const openEdit = (u: IamUser) => {
    setEditUser(u);
    setDisplayName(u.display_name ?? '');
    setUserStatus(u.status);
    setEditError(null);
    setNatCodeInput('');
    setLookupError(null);
    setLookupResult(null);
    setEditOpen(true);
  };

  const openCreate = () => {
    setCreateNatCode('');
    setCreateLookupError(null);
    setCreateLookupResult(null);
    setCreatePassword('');
    setCreateConfirmPassword('');
    setCreateDisplayName('');
    setCreateStatus(1);
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreateLookup = async () => {
    const q = createNatCode.trim();
    if (!q) {
      setCreateLookupError('کد ملی را وارد کنید.');
      return;
    }
    setCreateLookupLoading(true);
    setCreateLookupError(null);
    setCreateLookupResult(null);
    try {
      const person = await lookupPersonByNatCode(q);
      if (person) {
        setCreateLookupResult(person);
        if (!createDisplayName.trim()) setCreateDisplayName(person.displayName ?? '');
      } else {
        setCreateLookupError('شخصی با این کد ملی در base-entity یافت نشد.');
      }
    } catch (e) {
      setCreateLookupError(e instanceof Error ? e.message : 'خطا در استعلام.');
    } finally {
      setCreateLookupLoading(false);
    }
  };

  const handleCreateSubmit = async () => {
    if (!createLookupResult?.randId) {
      setCreateError('ابتدا با کد ملی، شخص را از base-entity استعلام کنید.');
      return;
    }
    if (createPassword.length < MIN_PASSWORD_LENGTH) {
      setCreateError(`رمز عبور باید حداقل ${MIN_PASSWORD_LENGTH} کاراکتر باشد.`);
      return;
    }
    if (createPassword !== createConfirmPassword) {
      setCreateError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setCreateSaving(true);
    setCreateError(null);
    try {
      await iamApi.createUser({
        persons_ucid: createLookupResult.randId,
        password: createPassword,
        display_name: createDisplayName.trim() || null,
        status: createStatus,
      });
      setCreateOpen(false);
      fetchList();
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'خطا در ایجاد کاربر.');
    } finally {
      setCreateSaving(false);
    }
  };

  const handleLookupByNatCode = async () => {
    const q = natCodeInput.trim();
    if (!q) {
      setLookupError('کد ملی را وارد کنید.');
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const person = await lookupPersonByNatCode(q);
      if (person) {
        setLookupResult(person);
      } else {
        setLookupError('شخصی با این کد ملی در base-entity یافت نشد.');
      }
    } catch (e) {
      setLookupError(e instanceof Error ? e.message : 'خطا در استعلام.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleEditSave = async () => {
    if (!editUser) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const body: Parameters<typeof iamApi.updateUser>[1] = {
        display_name: displayName.trim() || null,
        status: userStatus,
      };
      if (lookupResult?.randId) {
        body.persons_ucid = lookupResult.randId;
      }
      await iamApi.updateUser(editUser.id, body);
      setEditOpen(false);
      fetchList();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : 'خطا در ذخیره.');
    } finally {
      setEditSaving(false);
    }
  };

  const openReset = (u: IamUser) => {
    setResetUser(u);
    setNewPassword('');
    setConfirmPassword('');
    setResetError(null);
    setResetOpen(true);
  };

  const handleResetSubmit = async () => {
    if (!resetUser) return;
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setResetError(`رمز عبور باید حداقل ${MIN_PASSWORD_LENGTH} کاراکتر باشد.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setResetSaving(true);
    setResetError(null);
    try {
      await iamApi.resetUserPassword(resetUser.id, newPassword);
      setResetOpen(false);
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'خطا در بازنشانی رمز عبور.');
    } finally {
      setResetSaving(false);
    }
  };

  if (forbidden) {
    return (
      <Alert severity="error" className="mt-2">
        دسترسی غیرمجاز. شما به مدیریت کاربران دسترسی ندارید.
      </Alert>
    );
  }

  return (
    <RequireComponentAccess componentAccess={access('users-list')}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6">مدیریت کاربران</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="primary" startIcon={<AddIcon />} onClick={openCreate} size="small" componentAccess={access('add-form')}>
            افزودن کاربر
          </Button>
          <TextField
            size="small"
            placeholder="جستجو (نام، شناسه…)"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
            sx={{ width: 220 }}
          />

          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>وضعیت</InputLabel>
            <Select
              value={statusFilter}
              label="وضعیت"
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="">همه</MenuItem>
              <MenuItem value="1">فعال</MenuItem>
              <MenuItem value="0">غیرفعال</MenuItem>
            </Select>
          </FormControl>

          <Button variant="secondary" startIcon={<RefreshIcon />} onClick={fetchList} size="small">
            بروزرسانی
          </Button>
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        لیست کاربران سامانه. می‌توانید نمایش‌نام و وضعیت را ویرایش و رمز عبور را بازنشانی کنید.
      </Typography>

      <Box>
        {loading && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            در حال بارگذاری...
          </Typography>
        )}
        {!loading && list.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            کاربری یافت نشد.
          </Typography>
        )}
        {!loading && list.length > 0 && (
          <DataGrid<IamUser>
            columns={userColumns}
            data={list}
            keyExtractor={(u) => u.id}
            componentAccess={access('users-list')}
            actions={(u) => (
              <>
                <IconButton size="small" onClick={() => openEdit(u)} aria-label="ویرایش" componentAccess={access('edit-form')}>
                  <EditIcon />
                </IconButton>
                <IconButton size="small" onClick={() => openReset(u)} aria-label="بازنشانی رمز عبور" componentAccess={access('reset-password')}>
                  <KeyIcon />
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
          componentAccess={access('users-list')}
        />
      </Box>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth componentAccess={access('edit-form')}>
        <DialogTitle>ویرایش کاربر</DialogTitle>
        <DialogContent>
          {editError && (
            <Alert severity="error" className="mb-2" onClose={() => setEditError(null)}>
              {editError}
            </Alert>
          )}
          {editUser && (
            <>
              <MuiTextField
                fullWidth
                label="شناسه فعلی (persons_ucid)"
                value={editUser.persons_ucid}
                margin="normal"
                InputProps={{ readOnly: true }}
                size="small"
                helperText="برای تغییر، با کد ملی از base-entity استعلام کنید."
              />
              <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                استعلام شخص از base-entity با کد ملی
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <MuiTextField
                  size="small"
                  label="کد ملی"
                  value={natCodeInput}
                  onChange={(e) => { setNatCodeInput(e.target.value); setLookupError(null); }}
                  placeholder="۱۰ رقم کد ملی"
                  inputProps={{ maxLength: 10 }}
                  sx={{ width: 180 }}
                />
                <Button variant="secondary" onClick={handleLookupByNatCode} disabled={lookupLoading}>
                  {lookupLoading ? 'در حال استعلام...' : 'استعلام'}
                </Button>
              </Box>
              {lookupError && (
                <Alert severity="warning" className="mt-1" onClose={() => setLookupError(null)}>
                  {lookupError}
                </Alert>
              )}
              {lookupResult && (
                <Alert severity="success" className="mt-1">
                  شخص یافت شد: {lookupResult.displayName || '—'} — شناسه: <strong>{lookupResult.randId}</strong>
                  <br />
                  <Typography variant="body2" color="text.secondary">
                    با ذخیره، این شناسه به‌عنوان persons_ucid برای کاربر تنظیم می‌شود.
                  </Typography>
                </Alert>
              )}
              <MuiTextField
                fullWidth
                label="نمایش‌نام"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                margin="normal"
                size="small"
              />
              <FormControl fullWidth margin="normal" size="small">
                <InputLabel>وضعیت</InputLabel>
                <Select value={userStatus} label="وضعیت" onChange={(e) => setUserStatus(Number(e.target.value))}>
                  <MenuItem value={1}>فعال</MenuItem>
                  <MenuItem value={0}>غیرفعال</MenuItem>
                </Select>
              </FormControl>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setEditOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleEditSave} disabled={editSaving}>
            {editSaving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth componentAccess={access('add-form')}>
        <DialogTitle>افزودن کاربر</DialogTitle>
        <DialogContent>
          {createError && (
            <Alert severity="error" className="mb-2" onClose={() => setCreateError(null)}>
              {createError}
            </Alert>
          )}
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            استعلام شخص از base-entity با کد ملی (الزامی)
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
            <MuiTextField
              size="small"
              label="کد ملی"
              value={createNatCode}
              onChange={(e) => { setCreateNatCode(e.target.value); setCreateLookupError(null); }}
              placeholder="۱۰ رقم کد ملی"
              inputProps={{ maxLength: 10 }}
              sx={{ width: 180 }}
            />
            <Button variant="secondary" onClick={handleCreateLookup} disabled={createLookupLoading}>
              {createLookupLoading ? 'در حال استعلام...' : 'استعلام'}
            </Button>
          </Box>
          {createLookupError && (
            <Alert severity="warning" className="mt-1" onClose={() => setCreateLookupError(null)}>
              {createLookupError}
            </Alert>
          )}
          {createLookupResult && (
            <Alert severity="success" className="mt-1">
              شخص: {createLookupResult.displayName || '—'} — شناسه: <strong>{createLookupResult.randId}</strong>
            </Alert>
          )}
          <MuiTextField
            fullWidth
            label="نمایش‌نام"
            value={createDisplayName}
            onChange={(e) => setCreateDisplayName(e.target.value)}
            margin="normal"
            size="small"
            placeholder="در صورت خالی بودن از نام شخص پر می‌شود"
          />
          <MuiTextField
            fullWidth
            type="password"
            label="رمز عبور"
            value={createPassword}
            onChange={(e) => setCreatePassword(e.target.value)}
            margin="normal"
            size="small"
            helperText={`حداقل ${MIN_PASSWORD_LENGTH} کاراکتر`}
          />
          <MuiTextField
            fullWidth
            type="password"
            label="تکرار رمز عبور"
            value={createConfirmPassword}
            onChange={(e) => setCreateConfirmPassword(e.target.value)}
            margin="normal"
            size="small"
          />
          <FormControl fullWidth margin="normal" size="small">
            <InputLabel>وضعیت</InputLabel>
            <Select value={createStatus} label="وضعیت" onChange={(e) => setCreateStatus(Number(e.target.value))}>
              <MenuItem value={1}>فعال</MenuItem>
              <MenuItem value={0}>غیرفعال</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>انصراف</Button>
          <Button
            variant="primary"
            onClick={handleCreateSubmit}
            disabled={createSaving || !createLookupResult || !createPassword || createPassword !== createConfirmPassword}
          >
            {createSaving ? 'در حال ذخیره...' : 'افزودن کاربر'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} maxWidth="sm" fullWidth componentAccess={access('reset-password')}>
        <DialogTitle>بازنشانی رمز عبور</DialogTitle>
        <DialogContent>
          {resetError && (
            <Alert severity="error" className="mb-2" onClose={() => setResetError(null)}>
              {resetError}
            </Alert>
          )}
          {resetUser && (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                کاربر: {resetUser.display_name || resetUser.persons_ucid} (شناسه: {resetUser.id})
              </Typography>
              <MuiTextField
                fullWidth
                type="password"
                label="رمز عبور جدید"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                margin="normal"
                size="small"
                helperText={`حداقل ${MIN_PASSWORD_LENGTH} کاراکتر`}
              />
              <MuiTextField
                fullWidth
                type="password"
                label="تکرار رمز عبور"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                margin="normal"
                size="small"
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setResetOpen(false)}>انصراف</Button>
          <Button variant="primary" onClick={handleResetSubmit} disabled={resetSaving || !newPassword || newPassword !== confirmPassword}>
            {resetSaving ? 'در حال ذخیره...' : 'بازنشانی رمز عبور'}
          </Button>
        </DialogActions>
      </Dialog>
    </RequireComponentAccess>
  );
}
