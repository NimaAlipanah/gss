import { useState } from 'react';
import { Stack } from '@mui/material';
import {
    Alert,
    Box,
    Button,
    DataGrid,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    RequireComponentAccess,
    TextField,
    Typography,
} from '@integrated-systems/shared-ui';
import type {
    OrganDisplayInfo,
} from '../api/client';
import {
    getOrganDisplayInfoByIds,
} from '../api/client';
import { lookupPersonByNatCode, PersonLookupResult } from '../utils/lookupPersonByNatCode';
import { BaseEntityProfileItem, fetchProfilesByPersonRandId } from '../utils/fetchProfilesByPersonRandId';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';


const access = (componentName: string) => getComponentAccessObject('/person-profile-assign', '/profiles', componentName);


export function PersonProfileAssignProfiles() {

    const [profilesNatCode, setProfilesNatCode] = useState('');
    const [profilesLookupLoading, setProfilesLookupLoading] = useState(false);
    const [profilesLookupError, setProfilesLookupError] = useState<string | null>(null);
    const [profilesLookupResult, setProfilesLookupResult] = useState<PersonLookupResult>(null);
    const [profiles, setProfiles] = useState<BaseEntityProfileItem[]>([]);
    const [profilesLoading, setProfilesLoading] = useState(false);
    const [profilesError, setProfilesError] = useState<string | null>(null);
    const [profilesSuccess, setProfilesSuccess] = useState<string | null>(null);
    const [organInfoMap, setOrganInfoMap] = useState<Record<string, OrganDisplayInfo>>({});

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [profileToDelete, setProfileToDelete] = useState<BaseEntityProfileItem | null>(null);

    const openDeleteProfileDialog = (profile: BaseEntityProfileItem) => {
        setProfilesError(null);
        setProfilesSuccess(null);
        setProfileToDelete(profile);
        setDeleteDialogOpen(true);
    };

    const handleConfirmDeleteProfile = async () => {
        if (!profileToDelete) return;
        const rowId = profileToDelete.rowId;
        setProfilesError(null);
        setProfilesSuccess(null);
        try {
            const res = await fetch(`/api/v1/base-entity/profiles/${rowId}`, {
                method: 'DELETE',
                credentials: 'include',
            });
            if (!res.ok) {
                const json = await res.json().catch(() => ({}));
                const msg = (json as { message?: string }).message || 'خطا در حذف پروفایل.';
                throw new Error(msg);
            }
            setProfiles((prev) => prev.filter((p) => p.rowId !== rowId));
            setProfilesSuccess('پروفایل با موفقیت حذف شد.');
            setDeleteDialogOpen(false);
            setProfileToDelete(null);
        } catch (e) {
            setProfilesError(e instanceof Error ? e.message : 'خطا در حذف پروفایل.');
        }
    };

    const handleCloseDeleteDialog = () => {
        setDeleteDialogOpen(false);
        setProfileToDelete(null);
    };

    const handleProfilesLookup = async () => {
        const q = profilesNatCode.trim();
        if (!q) {
            setProfilesLookupError('کد ملی را وارد کنید.');
            return;
        }
        setProfilesLookupLoading(true);
        setProfilesLookupError(null);
        setProfilesLookupResult(null);
        setProfilesError(null);
        setProfilesSuccess(null);
        setProfiles([]);
        try {
            const person = await lookupPersonByNatCode(q);
            if (!person) {
                setProfilesLookupError('شخصی با این کد ملی در base-entity یافت نشد.');
                return;
            }
            setProfilesLookupResult(person);
            setProfilesLoading(true);
            const result = await fetchProfilesByPersonRandId(person.randId);
            setProfiles(result);

            const organIds = Array.from(new Set(result.map((p) => p.orRandId).filter((id): id is string => typeof id === 'string' && !!id && !organInfoMap[id])));
            if (organIds.length) {
                getOrganDisplayInfoByIds(organIds)
                    .then((map) => {
                        if (map && Object.keys(map).length) setOrganInfoMap((prev) => ({ ...prev, ...map }));
                    })
                    .catch(() => { });
            }
        } catch (e) {
            setProfilesError(e instanceof Error ? e.message : 'خطا در دریافت پروفایل‌ها.');
        } finally {
            setProfilesLoading(false);
            setProfilesLookupLoading(false);
        }
    };

    return (
        <RequireComponentAccess componentAccess={access('profiles-list')}>
            <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    مشاهده و مدیریت پروفایل‌های ثبت‌شدهٔ یک شخص در base-entity با استعلام کد ملی.
                </Typography>
                <Stack spacing={2} sx={{ maxWidth: 520 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <TextField
                            size="small"
                            label="کد ملی"
                            value={profilesNatCode}
                            onChange={(e) => {
                                setProfilesNatCode(e.target.value);
                                setProfilesLookupError(null);
                            }}
                            placeholder="۱۰ رقم کد ملی"
                            inputProps={{ maxLength: 10 }}
                            sx={{ flex: 1, minWidth: 160 }}
                        />
                        <Button
                            variant="secondary"
                            onClick={handleProfilesLookup}
                            disabled={profilesLookupLoading}
                            size="medium"
                            sx={{ mt: 0.25 }}
                        >
                            {profilesLookupLoading ? 'در حال استعلام...' : 'استعلام و نمایش پروفایل‌ها'}
                        </Button>
                    </Stack>
                    {profilesLookupError && (
                        <Alert severity="warning" onClose={() => setProfilesLookupError(null)}>
                            {profilesLookupError}
                        </Alert>
                    )}
                    {profilesLookupResult && (
                        <Alert severity="info">
                            شخص: {profilesLookupResult.displayName || '—'} — شناسه: <strong>{profilesLookupResult.randId}</strong>
                        </Alert>
                    )}
                    {profilesError && (
                        <Alert severity="error" onClose={() => setProfilesError(null)}>
                            {profilesError}
                        </Alert>
                    )}
                    {profilesSuccess && (
                        <Alert severity="success" onClose={() => setProfilesSuccess(null)}>
                            {profilesSuccess}
                        </Alert>
                    )}
                </Stack>

                <Box sx={{ mt: 3 }}>
                    {profilesLoading && <Typography color="text.secondary">در حال بارگذاری پروفایل‌ها...</Typography>}
                    {!profilesLoading && profiles.length === 0 && profilesLookupResult && (
                        <Typography color="text.secondary">هیچ پروفایلی برای این شخص ثبت نشده است.</Typography>
                    )}
                    {!profilesLoading && profiles.length > 0 && (
                        <Box sx={{ overflow: 'auto' }}>
                            <DataGrid<BaseEntityProfileItem>
                                columns={[
                                    { key: 'row', label: 'ردیف', width: 70, render: (_r, index) => index + 1 },
                                    { key: 'rowId', label: 'شناسه پروفایل', render: (r) => r.rowId, width: 110 },
                                    {
                                        key: 'orRandId',
                                        label: 'سازمان',
                                        render: (r) => {
                                            const id = r.orRandId || '';
                                            const info = id ? organInfoMap[id] : undefined;
                                            const title = info?.name || r.organName || id || '—';
                                            const path = Array.isArray(info?.path) && info?.path.length ? ` (${info.path[0]})` : '';
                                            return `${title}${path}`;
                                        },
                                        cellSx: { fontSize: '0.85rem' },
                                    },
                                    {
                                        key: 'branch',
                                        label: 'شاخه',
                                        render: (r) => r.branch || 'default',
                                        cellSx: { fontSize: '0.85rem' },
                                    },
                                    {
                                        key: 'status',
                                        label: 'وضعیت',
                                        render: (r) => r.status,
                                        width: 80,
                                    },
                                    {
                                        key: 'createdAt',
                                        label: 'ایجاد',
                                        render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleString('fa-IR') : '—'),
                                    },
                                    {
                                        key: 'actions',
                                        label: 'عملیات',
                                        render: (r) => (
                                            <Button
                                                variant="danger"
                                                size="small"
                                                onClick={() => openDeleteProfileDialog(r)}
                                                disabled={profilesLoading}
                                                componentAccess={access('delete-item')}
                                            >
                                                حذف
                                            </Button>
                                        ),
                                        width: 100,
                                    },
                                ]}
                                data={profiles}
                                keyExtractor={(r) => r.rowId}
                                componentAccess={access('profiles-list')}
                            />
                        </Box>
                    )}
                </Box>

                <Dialog
                    open={deleteDialogOpen}
                    onClose={handleCloseDeleteDialog}
                    maxWidth="xs"
                    fullWidth
                    componentAccess={access('delete-item')}
                >
                    <DialogTitle>حذف پروفایل</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" sx={{ mt: 1 }}>
                            آیا از حذف این پروفایل مطمئن هستید؟
                        </Typography>
                        {profileToDelete && (
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                شناسه پروفایل: {profileToDelete.rowId}
                            </Typography>
                        )}
                        {profilesError && (
                            <Alert severity="error" className="mt-2" onClose={() => setProfilesError(null)}>
                                {profilesError}
                            </Alert>
                        )}
                    </DialogContent>
                    <DialogActions>
                        <Button variant="secondary" onClick={handleCloseDeleteDialog}>
                            انصراف
                        </Button>
                        <Button variant="danger" onClick={handleConfirmDeleteProfile}>
                            حذف
                        </Button>
                    </DialogActions>
                </Dialog>
            </Box>
        </RequireComponentAccess>
    );
}