import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { DataGrid, ActionButton } from '@integrated-systems/shared-ui';
import { baseEntityApi, type Person } from '../api/client';

export function PersonsList() {
  const navigate = useNavigate();
  const [list, setList] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [formNatcode, setFormNatcode] = useState('');
  const [formFname, setFormFname] = useState('');
  const [formLname, setFormLname] = useState('');
  const [formFatherName, setFormFatherName] = useState('');
  const [formNatname, setFormNatname] = useState('');
  const [formSource, setFormSource] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listHasServerCriteria = search.trim() !== '' || statusFilter !== '';

  const fetchList = useCallback(() => {
    if (!listHasServerCriteria) {
      setList([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    baseEntityApi
      .getPersons({
        page,
        limit,
        search: search.trim() || undefined,
        status: statusFilter !== '' ? statusFilter : undefined,
      })
      .then((r) => {
        setList(r.data || []);
        setTotal(r.pagination?.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, limit, search, statusFilter, listHasServerCriteria]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditingPerson(null);
    setFormNatcode('');
    setFormFname('');
    setFormLname('');
    setFormFatherName('');
    setFormNatname('');
    setFormSource('');
    setFormStatus(1);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (p: Person) => {
    setEditingPerson(p);
    setFormNatcode(p.nationalCode ?? '');
    setFormFname(p.firstName ?? '');
    setFormLname(p.lastName ?? '');
    setFormFatherName(p.fatherName ?? '');
    setFormNatname(p.nationalName ?? '');
    setFormSource(p.source ?? '');
    setFormStatus(p.status ?? 1);
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formNatcode.trim()) {
      setError('کد ملی الزامی است.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editingPerson) {
        await baseEntityApi.updatePerson(editingPerson.randId, {
          nationalCode: formNatcode.trim(),
          firstName: formFname.trim() || null,
          lastName: formLname.trim() || null,
          fatherName: formFatherName.trim() || null,
          nationalName: formNatname.trim() || null,
          source: formSource.trim() || null,
          status: formStatus,
        });
      } else {
        await baseEntityApi.createPerson({
          natcode: formNatcode.trim(),
          fname: formFname.trim() || null,
          lname: formLname.trim() || null,
          father_name: formFatherName.trim() || null,
          natname: formNatname.trim() || null,
          source: formSource.trim() || null,
          status: formStatus,
        });
      }
      setDialogOpen(false);
      fetchList();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  };

  const displayName = (p: Person) =>
    [p.firstName, p.lastName].filter(Boolean).join(' ') || p.nationalCode || `شخص ${p.rowId}`;

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        اشخاص
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        جستجو در نام، نام‌خانوادگی، کد ملی و مقدار تماس. برای مدیریت تماس‌ها، دموگرافیک، خانواده و حرفه به جزئیات شخص بروید.
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <TextField
          size="small"
          label="جستجو"
          placeholder="نام، کد ملی، تماس..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 220 }}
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
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
          شخص جدید
        </Button>
      </Box>
      {loading ? (
        <Skeleton variant="rectangular" height={320} sx={{ borderRadius: 1 }} />
      ) : !listHasServerCriteria ? (
        <Typography color="text.secondary">
          برای نمایش لیست، عبارت جستجو وارد کنید یا وضعیت (فعال/غیرفعال) را انتخاب کنید.
        </Typography>
      ) : list.length === 0 ? (
        <Typography color="text.secondary">
          شخصی یافت نشد. جستجو یا فیلتر را تغییر دهید یا یک شخص جدید اضافه کنید.
        </Typography>
      ) : (
        <>
          <DataGrid<Person>
            columns={[
              { key: 'row', label: 'ردیف', render: (_, i) => (page - 1) * limit + i + 1 },
              { key: 'name', label: 'نام و نام‌خانوادگی', render: (p) => displayName(p), bold: true },
              { key: 'nationalCode', label: 'کد ملی', render: (p) => p.nationalCode ?? '—' },
              { key: 'status', label: 'وضعیت', render: (p) => (p.status === 1 ? 'فعال' : 'غیرفعال') },
            ]}
            data={list}
            keyExtractor={(p) => p.randId}
            onDetailClick={(p) => navigate(`/persons/${p.randId}/summary`)}
            actions={(p) => (
              <>
                <ActionButton
                  icon="open_in_new"
                  label="جزئیات"
                  onClick={() => navigate(`/persons/${p.randId}/summary`)}
                />
                <ActionButton icon="edit" label="ویرایش" onClick={() => openEdit(p)} />
              </>
            )}
          />
          {total > limit && (
            <Box sx={{ mt: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
              <Button size="small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                قبلی
              </Button>
              <Typography variant="body2">
                صفحه {page} از {Math.ceil(total / limit)}
              </Typography>
              <Button
                size="small"
                disabled={page >= Math.ceil(total / limit)}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </Box>
          )}
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingPerson ? 'ویرایش شخص' : 'شخص جدید'}</DialogTitle>
        <DialogContent>
          {error && (
            <Typography color="error" sx={{ mb: 1 }}>
              {error}
            </Typography>
          )}
          <TextField
            margin="dense"
            label="کد ملی"
            value={formNatcode}
            onChange={(e) => setFormNatcode(e.target.value)}
            required
            fullWidth
          />
          <TextField
            margin="dense"
            label="نام"
            value={formFname}
            onChange={(e) => setFormFname(e.target.value)}
            fullWidth
          />
          <TextField
            margin="dense"
            label="نام‌خانوادگی"
            value={formLname}
            onChange={(e) => setFormLname(e.target.value)}
            fullWidth
          />
          <TextField
            margin="dense"
            label="نام پدر"
            value={formFatherName}
            onChange={(e) => setFormFatherName(e.target.value)}
            fullWidth
          />
          <TextField
            margin="dense"
            label="نام ملی"
            value={formNatname}
            onChange={(e) => setFormNatname(e.target.value)}
            fullWidth
          />
          <TextField
            margin="dense"
            label="منبع"
            value={formSource}
            onChange={(e) => setFormSource(e.target.value)}
            fullWidth
          />
          <FormControl fullWidth margin="dense">
            <InputLabel>وضعیت</InputLabel>
            <Select
              value={formStatus}
              label="وضعیت"
              onChange={(e) => setFormStatus(Number(e.target.value))}
            >
              <MenuItem value={1}>فعال</MenuItem>
              <MenuItem value={0}>غیرفعال</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>
            انصراف
          </Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
