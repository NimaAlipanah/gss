import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PersonIcon from '@mui/icons-material/Person';
import ContactPhoneIcon from '@mui/icons-material/ContactPhone';
import CakeIcon from '@mui/icons-material/Cake';
import FamilyRestroomIcon from '@mui/icons-material/FamilyRestroom';
import WorkIcon from '@mui/icons-material/Work';
import SummarizeIcon from '@mui/icons-material/Summarize';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import { DataGrid, ActionButton, DateField } from '@integrated-systems/shared-ui';
import {
  baseEntityApi,
  type Person,
  type PersonContact,
  type PersonDemographics,
  type PersonFamily,
  type PersonProfession,
  type PersonFull,
} from '../api/client';

const TAB_SLUGS = ['summary', 'contacts', 'demographics', 'family', 'profession', 'full'] as const;
type TabSlug = (typeof TAB_SLUGS)[number];

export function PersonDetail() {
  const { personId, tabSlug } = useParams<{ personId: string; tabSlug?: string }>();
  const navigate = useNavigate();
  const tab: TabSlug =
    tabSlug && TAB_SLUGS.includes(tabSlug as TabSlug) ? (tabSlug as TabSlug) : 'summary';

  const [person, setPerson] = useState<Person | null>(null);
  const [contacts, setContacts] = useState<PersonContact[]>([]);
  const [, setDemographics] = useState<PersonDemographics | null>(null);
  const [family, setFamily] = useState<PersonFamily[]>([]);
  const [, setProfession] = useState<PersonProfession | null>(null);
  const [full, setFull] = useState<PersonFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingTab, setLoadingTab] = useState(false);

  const [personFormOpen, setPersonFormOpen] = useState(false);
  const [formFname, setFormFname] = useState('');
  const [formLname, setFormLname] = useState('');
  const [formFatherName, setFormFatherName] = useState('');
  const [formNatname, setFormNatname] = useState('');
  const [formSource, setFormSource] = useState('');
  const [formStatus, setFormStatus] = useState(1);
  const [savingPerson, setSavingPerson] = useState(false);

  const [contactDialogOpen, setContactDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<PersonContact | null>(null);
  const [contactType, setContactType] = useState('cellphone');
  const [contactValue, setContactValue] = useState('');
  const [contactVerified, setContactVerified] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  const [demographicsForm, setDemographicsForm] = useState<{ gender: string; birthDate: string; birthMeta: string }>({ gender: '', birthDate: '', birthMeta: '{}' });
  const [savingDemographics, setSavingDemographics] = useState(false);

  const [familyDialogOpen, setFamilyDialogOpen] = useState(false);
  const [editingFamily, setEditingFamily] = useState<PersonFamily | null>(null);
  const [familyRandId, setFamilyRandId] = useState('');
  const [familyRelationship, setFamilyRelationship] = useState('');
  const [savingFamily, setSavingFamily] = useState(false);

  const [professionForm, setProfessionForm] = useState({ meta: '{}', status: 1 });
  const [savingProfession, setSavingProfession] = useState(false);

  const loadPerson = useCallback(() => {
    if (!personId) return;
    setLoading(true);
    baseEntityApi
      .getPerson(personId)
      .then((r) => setPerson(r.data))
      .catch(() => setPerson(null))
      .finally(() => setLoading(false));
  }, [personId]);

  useEffect(() => {
    if (personId && tabSlug && !TAB_SLUGS.includes(tabSlug as TabSlug)) {
      navigate(`/persons/${personId}/summary`, { replace: true });
    }
  }, [personId, tabSlug, navigate]);

  useEffect(() => {
    loadPerson();
  }, [loadPerson]);

  useEffect(() => {
    if (!personId) return;
    if (tab === 'contacts') {
      setLoadingTab(true);
      baseEntityApi.getContacts(personId).then((r) => setContacts(r.data || [])).catch(() => setContacts([])).finally(() => setLoadingTab(false));
    } else if (tab === 'demographics') {
      setLoadingTab(true);
      baseEntityApi
        .getDemographics(personId)
        .then((r) => {
          const d = r.data;
          setDemographics(d ?? null);
          setDemographicsForm({
            gender: d?.gender ?? '',
            birthDate: d?.birthDate ? d.birthDate.toString().slice(0, 10) : '',
            birthMeta: d?.birthMeta ? JSON.stringify(d.birthMeta, null, 2) : '{}',
          });
        })
        .catch(() => setDemographics(null))
        .finally(() => setLoadingTab(false));
    } else if (tab === 'family') {
      setLoadingTab(true);
      baseEntityApi.getFamily(personId).then((r) => setFamily(r.data || [])).catch(() => setFamily([])).finally(() => setLoadingTab(false));
    } else if (tab === 'profession') {
      setLoadingTab(true);
      baseEntityApi
        .getProfession(personId)
        .then((r) => {
          const p = r.data;
          setProfession(p ?? null);
          setProfessionForm({ meta: p?.meta ? JSON.stringify(p.meta, null, 2) : '{}', status: p?.status ?? 1 });
        })
        .catch(() => setProfession(null))
        .finally(() => setLoadingTab(false));
    } else if (tab === 'full') {
      setLoadingTab(true);
      baseEntityApi.getPersonFull(personId).then((r) => setFull(r.data)).catch(() => setFull(null)).finally(() => setLoadingTab(false));
    }
  }, [personId, tab]);

  const openPersonForm = () => {
    if (!person) return;
    setFormFname(person.firstName ?? '');
    setFormLname(person.lastName ?? '');
    setFormFatherName(person.fatherName ?? '');
    setFormNatname(person.nationalName ?? '');
    setFormSource(person.source ?? '');
    setFormStatus(person.status ?? 1);
    setPersonFormOpen(true);
  };

  const savePerson = async () => {
    if (!personId || !person) return;
    setSavingPerson(true);
    try {
      await baseEntityApi.updatePerson(personId, {
        firstName: formFname.trim() || null,
        lastName: formLname.trim() || null,
        fatherName: formFatherName.trim() || null,
        nationalName: formNatname.trim() || null,
        source: formSource.trim() || null,
        status: formStatus,
      });
      setPersonFormOpen(false);
      loadPerson();
    } finally {
      setSavingPerson(false);
    }
  };

  const openContactAdd = () => {
    setEditingContact(null);
    setContactType('cellphone');
    setContactValue('');
    setContactVerified(false);
    setContactDialogOpen(true);
  };

  const openContactEdit = (c: PersonContact) => {
    setEditingContact(c);
    setContactType(c.contactType);
    setContactValue(c.contactValue);
    setContactVerified(c.isVerified ?? false);
    setContactDialogOpen(true);
  };

  const saveContact = async () => {
    if (!personId || !contactValue.trim()) return;
    setSavingContact(true);
    try {
      if (editingContact) {
        await baseEntityApi.updateContact(personId, String(editingContact.rowId), {
          type: contactType,
          value: contactValue.trim(),
          isverif: contactVerified,
        });
      } else {
        await baseEntityApi.addContact(personId, {
          type: contactType,
          value: contactValue.trim(),
          isverif: contactVerified,
          status: 1,
        });
      }
      setContactDialogOpen(false);
      baseEntityApi.getContacts(personId).then((r) => setContacts(r.data || []));
    } finally {
      setSavingContact(false);
    }
  };

  const deleteContact = async (contactId: string) => {
    if (!personId || !window.confirm('حذف این تماس؟')) return;
    await baseEntityApi.deleteContact(personId, contactId);
    baseEntityApi.getContacts(personId).then((r) => setContacts(r.data || []));
  };

  const saveDemographics = async () => {
    if (!personId) return;
    setSavingDemographics(true);
    try {
      let birthMeta: Record<string, unknown> | null = null;
      try {
        if (demographicsForm.birthMeta.trim()) birthMeta = JSON.parse(demographicsForm.birthMeta);
      } catch {
        /* ignore */
      }
      await baseEntityApi.putDemographics(personId, {
        gender: demographicsForm.gender.trim() || null,
        birth_date: demographicsForm.birthDate.trim() || null,
        birth_meta: birthMeta,
        status: 1,
      });
      baseEntityApi.getDemographics(personId).then((r) => {
        const d = r.data;
        setDemographics(d ?? null);
      });
    } finally {
      setSavingDemographics(false);
    }
  };

  const openFamilyAdd = () => {
    setEditingFamily(null);
    setFamilyRandId('');
    setFamilyRelationship('');
    setFamilyDialogOpen(true);
  };

  const openFamilyEdit = (f: PersonFamily) => {
    setEditingFamily(f);
    setFamilyRandId(f.familyRandId ?? '');
    setFamilyRelationship(f.relationship ?? '');
    setFamilyDialogOpen(true);
  };

  const saveFamily = async () => {
    if (!personId || !familyRandId.trim()) return;
    setSavingFamily(true);
    try {
      if (editingFamily) {
        await baseEntityApi.updateFamily(personId, editingFamily.rowId, {
          relationship: familyRelationship.trim() || undefined,
        });
      } else {
        await baseEntityApi.addFamily(personId, {
          family_rand_id: familyRandId.trim(),
          relationship: familyRelationship.trim() || undefined,
        });
      }
      setFamilyDialogOpen(false);
      baseEntityApi.getFamily(personId).then((r) => setFamily(r.data || []));
    } finally {
      setSavingFamily(false);
    }
  };

  const deleteFamily = async (rowId: number) => {
    if (!personId || !window.confirm('حذف این رابطه؟')) return;
    await baseEntityApi.deleteFamily(personId, rowId);
    baseEntityApi.getFamily(personId).then((r) => setFamily(r.data || []));
  };

  const saveProfession = async () => {
    if (!personId) return;
    setSavingProfession(true);
    try {
      let meta: Record<string, unknown> | null = null;
      try {
        if (professionForm.meta.trim()) meta = JSON.parse(professionForm.meta);
      } catch {
        /* ignore */
      }
      await baseEntityApi.putProfession(personId, { meta, status: professionForm.status });
      baseEntityApi.getProfession(personId).then((r) => setProfession(r.data ?? null));
    } finally {
      setSavingProfession(false);
    }
  };

  if (loading) {
    return <Skeleton variant="rectangular" height={400} sx={{ borderRadius: 1 }} />;
  }
  if (!person) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/persons')} sx={{ mb: 2 }}>
          بازگشت به لیست اشخاص
        </Button>
        <Typography color="text.secondary">شخص یافت نشد.</Typography>
      </Box>
    );
  }

  const displayName = [person.firstName, person.lastName].filter(Boolean).join(' ') || person.nationalCode || `شخص ${person.rowId}`;

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/persons')} sx={{ mb: 2 }}>
        بازگشت به لیست اشخاص
      </Button>
      <Typography variant="h5" gutterBottom>
        {displayName}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        کد ملی: {person.nationalCode ?? '—'}
      </Typography>

      <Tabs value={tab} onChange={(_, v: TabSlug) => navigate(`/persons/${personId}/${v}`)} sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tab label="خلاصه" value="summary" icon={<PersonIcon />} iconPosition="start" />
        <Tab label="تماس‌ها" value="contacts" icon={<ContactPhoneIcon />} iconPosition="start" />
        <Tab label="دموگرافیک" value="demographics" icon={<CakeIcon />} iconPosition="start" />
        <Tab label="خانواده" value="family" icon={<FamilyRestroomIcon />} iconPosition="start" />
        <Tab label="حرفه" value="profession" icon={<WorkIcon />} iconPosition="start" />
        <Tab label="نمای تجمیعی" value="full" icon={<SummarizeIcon />} iconPosition="start" />
      </Tabs>

      {tab === 'summary' && (
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" fontWeight="bold">اطلاعات شخص</Typography>
              <Button size="small" startIcon={<EditIcon />} onClick={openPersonForm}>
                ویرایش
              </Button>
            </Box>
            <Typography><strong>نام:</strong> {person.firstName ?? '—'}</Typography>
            <Typography><strong>نام‌خانوادگی:</strong> {person.lastName ?? '—'}</Typography>
            <Typography><strong>نام پدر:</strong> {person.fatherName ?? '—'}</Typography>
            <Typography><strong>کد ملی:</strong> {person.nationalCode ?? '—'}</Typography>
            <Typography><strong>نام ملی:</strong> {person.nationalName ?? '—'}</Typography>
            <Typography><strong>منبع:</strong> {person.source ?? '—'}</Typography>
            <Typography><strong>وضعیت:</strong> {person.status === 1 ? 'فعال' : 'غیرفعال'}</Typography>
          </CardContent>
        </Card>
      )}

      {tab === 'contacts' && (
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" fontWeight="bold">تماس‌ها</Typography>
              <Button size="small" startIcon={<AddIcon />} onClick={openContactAdd}>
                افزودن تماس
              </Button>
            </Box>
            {loadingTab ? (
              <Skeleton variant="rectangular" height={80} />
            ) : contacts.length === 0 ? (
              <Typography color="text.secondary">تماسی ثبت نشده.</Typography>
            ) : (
              <DataGrid<PersonContact>
                columns={[
                  { key: 'type', label: 'نوع', render: (c) => c.contactType },
                  { key: 'value', label: 'مقدار', render: (c) => c.contactValue },
                  { key: 'verified', label: 'تأیید', render: (c) => (c.isVerified ? 'بله' : 'خیر') },
                ]}
                data={contacts}
                keyExtractor={(c) => String(c.rowId)}
                actions={(c) => (
                  <>
                    <ActionButton icon="edit" label="ویرایش" onClick={() => openContactEdit(c)} />
                    <ActionButton icon="delete" label="حذف" variant="danger" onClick={() => deleteContact(String(c.rowId))} />
                  </>
                )}
              />
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'demographics' && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>دموگرافیک (جنس، تاریخ تولد، عدالت و تفکیک)</Typography>
            {loadingTab ? (
              <Skeleton variant="rectangular" height={120} />
            ) : (
              <>
                <FormControl fullWidth margin="dense">
                  <InputLabel>جنس</InputLabel>
                  <Select
                    value={demographicsForm.gender}
                    label="جنس"
                    onChange={(e) => setDemographicsForm((f) => ({ ...f, gender: e.target.value }))}
                  >
                    <MenuItem value="">—</MenuItem>
                    <MenuItem value="M">مرد</MenuItem>
                    <MenuItem value="F">زن</MenuItem>
                  </Select>
                </FormControl>
                <DateField
                  fullWidth
                  margin="dense"
                  calendar="shamsi"
                  label="تاریخ تولد"
                  value={demographicsForm.birthDate}
                  onChange={(value) => setDemographicsForm((f) => ({ ...f, birthDate: value }))}
                />
                <TextField
                  fullWidth
                  margin="dense"
                  label="birth_meta (JSON)"
                  multiline
                  minRows={2}
                  value={demographicsForm.birthMeta}
                  onChange={(e) => setDemographicsForm((f) => ({ ...f, birthMeta: e.target.value }))}
                />
                <Button variant="contained" onClick={saveDemographics} disabled={savingDemographics} sx={{ mt: 2 }}>
                  {savingDemographics ? 'در حال ذخیره...' : 'ذخیره دموگرافیک'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'family' && (
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" fontWeight="bold">روابط خانوادگی</Typography>
              <Button size="small" startIcon={<AddIcon />} onClick={openFamilyAdd}>
                افزودن
              </Button>
            </Box>
            {loadingTab ? (
              <Skeleton variant="rectangular" height={80} />
            ) : family.length === 0 ? (
              <Typography color="text.secondary">رابطه‌ای ثبت نشده.</Typography>
            ) : (
              <DataGrid<PersonFamily>
                columns={[
                  { key: 'family', label: 'شخص مرتبط (rand_id)', render: (f) => f.familyRandId },
                  { key: 'relationship', label: 'نوع رابطه', render: (f) => f.relationship ?? '—' },
                ]}
                data={family}
                keyExtractor={(f) => String(f.rowId)}
                actions={(f) => (
                  <>
                    <ActionButton icon="edit" label="ویرایش" onClick={() => openFamilyEdit(f)} />
                    <ActionButton icon="delete" label="حذف" variant="danger" onClick={() => deleteFamily(f.rowId)} />
                  </>
                )}
              />
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'profession' && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>حرفه</Typography>
            {loadingTab ? (
              <Skeleton variant="rectangular" height={80} />
            ) : (
              <>
                <TextField
                  fullWidth
                  margin="dense"
                  label="meta (JSON)"
                  multiline
                  minRows={2}
                  value={professionForm.meta}
                  onChange={(e) => setProfessionForm((f) => ({ ...f, meta: e.target.value }))}
                />
                <FormControl fullWidth margin="dense">
                  <InputLabel>وضعیت</InputLabel>
                  <Select
                    value={professionForm.status}
                    label="وضعیت"
                    onChange={(e) => setProfessionForm((f) => ({ ...f, status: Number(e.target.value) }))}
                  >
                    <MenuItem value={1}>فعال</MenuItem>
                    <MenuItem value={0}>غیرفعال</MenuItem>
                  </Select>
                </FormControl>
                <Button variant="contained" onClick={saveProfession} disabled={savingProfession} sx={{ mt: 2 }}>
                  {savingProfession ? 'در حال ذخیره...' : 'ذخیره حرفه'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'full' && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>نمای تجمیعی (person_data_view)</Typography>
            {loadingTab ? (
              <Skeleton variant="rectangular" height={120} />
            ) : full ? (
              <Box component="pre" sx={{ bgcolor: 'grey.100', p: 2, borderRadius: 1, overflow: 'auto' }}>
                {JSON.stringify(full, null, 2)}
              </Box>
            ) : (
              <Typography color="text.secondary">داده‌ای موجود نیست.</Typography>
            )}
          </CardContent>
        </Card>
      )}

      {/* Dialog: ویرایش شخص */}
      <Dialog open={personFormOpen} onClose={() => !savingPerson && setPersonFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>ویرایش شخص</DialogTitle>
        <DialogContent>
          <TextField margin="dense" label="نام" value={formFname} onChange={(e) => setFormFname(e.target.value)} fullWidth />
          <TextField margin="dense" label="نام‌خانوادگی" value={formLname} onChange={(e) => setFormLname(e.target.value)} fullWidth />
          <TextField margin="dense" label="نام پدر" value={formFatherName} onChange={(e) => setFormFatherName(e.target.value)} fullWidth />
          <TextField margin="dense" label="نام ملی" value={formNatname} onChange={(e) => setFormNatname(e.target.value)} fullWidth />
          <TextField margin="dense" label="منبع" value={formSource} onChange={(e) => setFormSource(e.target.value)} fullWidth />
          <FormControl fullWidth margin="dense">
            <InputLabel>وضعیت</InputLabel>
            <Select value={formStatus} label="وضعیت" onChange={(e) => setFormStatus(Number(e.target.value))}>
              <MenuItem value={1}>فعال</MenuItem>
              <MenuItem value={0}>غیرفعال</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPersonFormOpen(false)} disabled={savingPerson}>انصراف</Button>
          <Button variant="contained" onClick={savePerson} disabled={savingPerson}>{savingPerson ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: تماس */}
      <Dialog open={contactDialogOpen} onClose={() => !savingContact && setContactDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingContact ? 'ویرایش تماس' : 'افزودن تماس'}</DialogTitle>
        <DialogContent>
          <FormControl fullWidth margin="dense">
            <InputLabel>نوع</InputLabel>
            <Select value={contactType} label="نوع" onChange={(e) => setContactType(e.target.value)}>
              <MenuItem value="cellphone">موبایل</MenuItem>
              <MenuItem value="email">ایمیل</MenuItem>
              <MenuItem value="phone">تلفن</MenuItem>
            </Select>
          </FormControl>
          <TextField margin="dense" label="مقدار" value={contactValue} onChange={(e) => setContactValue(e.target.value)} required fullWidth />
          <FormControl fullWidth margin="dense">
            <InputLabel>تأیید شده</InputLabel>
            <Select value={contactVerified ? 1 : 0} label="تأیید شده" onChange={(e) => setContactVerified(e.target.value === 1)}>
              <MenuItem value={0}>خیر</MenuItem>
              <MenuItem value={1}>بله</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setContactDialogOpen(false)} disabled={savingContact}>انصراف</Button>
          <Button variant="contained" onClick={saveContact} disabled={savingContact || !contactValue.trim()}>{savingContact ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: خانواده */}
      <Dialog open={familyDialogOpen} onClose={() => !savingFamily && setFamilyDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingFamily ? 'ویرایش رابطه' : 'افزودن رابطه خانوادگی'}</DialogTitle>
        <DialogContent>
          <TextField
            margin="dense"
            label="شناسهٔ شخص مرتبط (rand_id)"
            value={familyRandId}
            onChange={(e) => setFamilyRandId(e.target.value)}
            required
            fullWidth
          />
          <TextField margin="dense" label="نوع رابطه" value={familyRelationship} onChange={(e) => setFamilyRelationship(e.target.value)} fullWidth />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFamilyDialogOpen(false)} disabled={savingFamily}>انصراف</Button>
          <Button variant="contained" onClick={saveFamily} disabled={savingFamily || !familyRandId.trim()}>{savingFamily ? 'در حال ذخیره...' : 'ذخیره'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
