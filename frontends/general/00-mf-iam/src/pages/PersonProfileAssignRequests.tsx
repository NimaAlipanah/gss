import { useCallback, useEffect, useState } from 'react';
import { Autocomplete, Stack, TextField as MuiTextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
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
    TablePagination,
    TextField,
    Typography,
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import type {
    BaseEntityOrganItem,
    IamAppItem,
    IamPackageItem,
    IamRoleNameItem,
    IamTagItem,
    OrganDisplayInfo,
    PersonProfileRequestItem,
} from '../api/client';
import {
    getBaseEntityOrgans,
    getOrganDisplayInfoByIds,
    getPersonDisplayNamesByRandIds,
    iamApi,
} from '../api/client';
import { RoleNotationEditor } from '../components/RoleNotationEditor';
import { lookupPersonByNatCode, organOptionLabel, PersonLookupResult } from '../utils/lookupPersonByNatCode';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const access = (componentName: string) => getComponentAccessObject('/person-profile-assign', '/requests', componentName);

export function PersonProfileAssignRequests() {
    const [refApps, setRefApps] = useState<IamAppItem[]>([]);
    const [refPackages, setRefPackages] = useState<IamPackageItem[]>([]);
    const [refRoleNames, setRefRoleNames] = useState<IamRoleNameItem[]>([]);
    const [refTags, setRefTags] = useState<IamTagItem[]>([]);
    const [personNames, setPersonNames] = useState<Record<string, string>>({});
    const [organInfoMap, setOrganInfoMap] = useState<Record<string, OrganDisplayInfo>>({});
    const [myRequests, setMyRequests] = useState<PersonProfileRequestItem[]>([]);
    const [myTotal, setMyTotal] = useState(0);
    const [myPage, setMyPage] = useState(0);
    const [myRowsPerPage, setMyRowsPerPage] = useState(10);
    const [myLoading, setMyLoading] = useState(false);

    const requestColumns: DataGridColumn<PersonProfileRequestItem>[] = [
        { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as PersonProfileRequestItem & { _row?: number })._row ?? '' },
        { key: 'id', label: 'شناسه', render: (r) => r.id, width: 80 },
        {
            key: 'person_rand_id',
            label: 'شخص',
            render: (r) => personNames[r.person_rand_id] ?? r.person_rand_id,
            cellSx: { fontSize: '0.85rem' },
        },
        {
            key: 'or_rand_id',
            label: 'سازمان',
            render: (r) => {
                const info = organInfoMap[r.or_rand_id];
                if (!info) return r.or_rand_id;
                const title = info.name || r.or_rand_id;
                const path = Array.isArray(info.path) && info.path.length ? ` (${info.path[0]})` : '';
                return `${title}${path}`;
            },
            cellSx: { fontSize: '0.85rem' },
        },
        {
            key: 'status',
            label: 'وضعیت',
            render: (r) => (r.status === 'pending' ? 'در انتظار' : r.status === 'approved' ? 'تایید شده' : r.status === 'rejected' ? 'رد شده' : r.status),
        },
        { key: 'created_at', label: 'تاریخ', render: (r) => new Date(r.created_at).toLocaleDateString('fa-IR') },
    ];

    const [reqNatCode, setReqNatCode] = useState('');
    const [reqLookupLoading, setReqLookupLoading] = useState(false);
    const [reqLookupError, setReqLookupError] = useState<string | null>(null);
    const [reqLookupResult, setReqLookupResult] = useState<PersonLookupResult>(null);
    const [reqOrgan, setReqOrgan] = useState<BaseEntityOrganItem | null>(null);
    const [reqOrganOptions, setReqOrganOptions] = useState<BaseEntityOrganItem[]>([]);
    const [reqBranchNotation, setReqBranchNotation] = useState('');
    const [reqSaving, setReqSaving] = useState(false);
    const [reqError, setReqError] = useState<string | null>(null);
    const [requestDialogOpen, setRequestDialogOpen] = useState(false);

    useEffect(() => {
        Promise.all([
            iamApi.getIamApps({ limit: 500 }).then((r) => setRefApps(r.data ?? [])),
            iamApi.getIamPackages({ limit: 500 }).then((r) => setRefPackages(r.data ?? [])),
            iamApi.getIamRoleNames({ limit: 500 }).then((r) => setRefRoleNames(r.data ?? [])),
            iamApi.getIamTags({ limit: 500 }).then((r) => setRefTags(r.data ?? [])),
        ]).catch(() => { });
    }, []);

    const fetchMyRequests = useCallback(() => {
        setMyLoading(true);
        const offset = myPage * myRowsPerPage;
        iamApi
            .listPersonProfileRequests({ my: true, limit: myRowsPerPage, offset })
            .then((r) => {
                const items = (r.data ?? [])
                    .slice()
                    .sort((a, b) => a.id - b.id)
                    .map((row, index) => ({ ...row, _row: offset + index + 1 }));
                setMyRequests(items as PersonProfileRequestItem[]);
                setMyTotal(r.total ?? 0);
            })
            .catch(() => setMyRequests([]))
            .finally(() => setMyLoading(false));
    }, [myPage, myRowsPerPage]);

    useEffect(() => {
        fetchMyRequests();
    }, [fetchMyRequests]);

    useEffect(() => {
        if (!myRequests.length) return;
        const personIds = Array.from(
            new Set(myRequests.map((r) => r.person_rand_id).filter((id): id is string => !!id && !personNames[id])),
        );
        const organIds = Array.from(
            new Set(myRequests.map((r) => r.or_rand_id).filter((id): id is string => !!id && !organInfoMap[id])),
        );
        if (personIds.length) {
            getPersonDisplayNamesByRandIds(personIds)
                .then((map) => {
                    if (map && Object.keys(map).length) setPersonNames((prev) => ({ ...prev, ...map }));
                })
                .catch(() => { });
        }
        if (organIds.length) {
            getOrganDisplayInfoByIds(organIds)
                .then((map) => {
                    if (map && Object.keys(map).length) setOrganInfoMap((prev) => ({ ...prev, ...map }));
                })
                .catch(() => { });
        }
    }, [myRequests, personNames, organInfoMap]);

    const openRequestDialog = () => {
        setReqError(null);
        setReqNatCode('');
        setReqLookupResult(null);
        setReqLookupError(null);
        setReqOrgan(null);
        setReqOrganOptions([]);
        setReqBranchNotation('');
        setRequestDialogOpen(true);
    };

    const handleReqLookup = async () => {
        const q = reqNatCode.trim();
        if (!q) {
            setReqLookupError('کد ملی را وارد کنید.');
            return;
        }
        setReqLookupLoading(true);
        setReqLookupError(null);
        setReqLookupResult(null);
        try {
            const person = await lookupPersonByNatCode(q);
            if (person) setReqLookupResult(person);
            else setReqLookupError('شخصی با این کد ملی در base-entity یافت نشد.');
        } catch (e) {
            setReqLookupError(e instanceof Error ? e.message : 'خطا در استعلام.');
        } finally {
            setReqLookupLoading(false);
        }
    };

    const handleRequestSubmit = async () => {
        const person_rand_id = reqLookupResult?.randId ?? '';
        const or_rand_id = reqOrgan ? (reqOrgan.rand_id ?? reqOrgan.randId ?? '') : '';
        if (!person_rand_id || !or_rand_id) {
            setReqError('ابتدا با کد ملی شخص را استعلام کنید و سازمان را انتخاب کنید.');
            return;
        }
        setReqSaving(true);
        setReqError(null);
        try {
            await iamApi.createPersonProfileRequest({
                person_rand_id,
                or_rand_id,
                role_id: null,
                branch: reqBranchNotation.trim() || 'default',
            });
            setReqNatCode('');
            setReqLookupResult(null);
            setReqOrgan(null);
            setReqBranchNotation('');
            setRequestDialogOpen(false);
            fetchMyRequests();
        } catch (e) {
            setReqError(e instanceof Error ? e.message : 'خطا در ثبت درخواست.');
        } finally {
            setReqSaving(false);
        }
    };

    return (
        <RequireComponentAccess componentAccess={access('my-requests-list')}>
            <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    ثبت درخواست اعطا (کارشناس). پس از تایید مدیر، پروفایل در base-entity ذخیره می‌شود.
                </Typography>
                <Button
                    variant="primary"
                    startIcon={<AddIcon />}
                    onClick={openRequestDialog}
                    sx={{ mb: 3 }}
                    componentAccess={access('add-form')}
                >
                    ثبت درخواست جدید
                </Button>

                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    درخواست‌های من
                </Typography>
                {myLoading && <Typography color="text.secondary">در حال بارگذاری...</Typography>}
                {!myLoading && myRequests.length > 0 && (
                    <>
                        <DataGrid<PersonProfileRequestItem>
                            columns={[...requestColumns, { key: 'comment', label: 'توضیح بررسی', render: (r) => r.comment || '—' }]}
                            data={myRequests}
                            keyExtractor={(r) => r.id}
                        />
                        <TablePagination
                            count={myTotal}
                            page={myPage}
                            onPageChange={(_, p) => setMyPage(p)}
                            rowsPerPage={myRowsPerPage}
                            onRowsPerPageChange={(e) => {
                                setMyRowsPerPage(Number(e.target.value));
                                setMyPage(0);
                            }}
                            rowsPerPageOptions={[5, 10, 25]}
                            labelRowsPerPage="در هر صفحه:"
                            labelDisplayedRows={({ from, to, count }) => `${from}–${to} از ${count !== -1 ? count : `بیش از ${to}`}`}
                        />
                    </>
                )}
                {!myLoading && myRequests.length === 0 && <Typography color="text.secondary">درخواستی ثبت نکرده‌اید.</Typography>}

                <Dialog
                    open={requestDialogOpen}
                    onClose={() => setRequestDialogOpen(false)}
                    maxWidth="sm"
                    fullWidth
                    componentAccess={access('add-form')}
                >
                    <DialogTitle>ثبت درخواست اعطای پروفایل</DialogTitle>
                    <DialogContent>
                        {reqError && (
                            <Alert severity="error" className="mb-2" onClose={() => setReqError(null)}>
                                {reqError}
                            </Alert>
                        )}
                        <Stack spacing={2} sx={{ pt: 1 }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <TextField
                                    size="small"
                                    label="کد ملی"
                                    value={reqNatCode}
                                    onChange={(e) => {
                                        setReqNatCode(e.target.value);
                                        setReqLookupError(null);
                                    }}
                                    placeholder="۱۰ رقم کد ملی"
                                    inputProps={{ maxLength: 10 }}
                                    sx={{ flex: 1, minWidth: 160 }}
                                />
                                <Button
                                    variant="secondary"
                                    onClick={handleReqLookup}
                                    disabled={reqLookupLoading}
                                    size="medium"
                                    sx={{ mt: 0.25 }}
                                >
                                    {reqLookupLoading ? 'در حال استعلام...' : 'استعلام'}
                                </Button>
                            </Stack>
                            {reqLookupError && (
                                <Alert severity="warning" onClose={() => setReqLookupError(null)}>
                                    {reqLookupError}
                                </Alert>
                            )}
                            {reqLookupResult && (
                                <Alert severity="success">
                                    شخص: {reqLookupResult.displayName || '—'} — شناسه: <strong>{reqLookupResult.randId}</strong>
                                </Alert>
                            )}
                            <Autocomplete<BaseEntityOrganItem, false, false>
                                options={reqOrganOptions}
                                getOptionLabel={organOptionLabel}
                                value={reqOrgan}
                                onChange={(_, v) => setReqOrgan(v)}
                                onInputChange={(_, v, reason) => {
                                    if (reason !== 'input') return;
                                    if (v.length < 2) {
                                        setReqOrganOptions([]);
                                        return;
                                    }
                                    getBaseEntityOrgans({ q: v, limit: 20 }).then((r) => setReqOrganOptions(r.data ?? []));
                                }}
                                renderInput={(params) => (
                                    <MuiTextField {...params} label="سازمان (جستجو با نام یا مسیر)" placeholder="جستجو..." size="small" fullWidth />
                                )}
                                isOptionEqualToValue={(a, b) => (a.row_id ?? a.rowId) === (b?.row_id ?? b?.rowId)}
                            />
                            <Typography variant="subtitle2" color="text.secondary" sx={{ mt: 1 }}>
                                شاخه (branch) — مانند نوتیشن نقش، بدون مسیر سازمان (سازمان در ورودی بالا انتخاب شده)
                            </Typography>
                            <RoleNotationEditor
                                skipOrganPath
                                showActions={false}
                                onNotationChange={setReqBranchNotation}
                                apps={refApps}
                                packages={refPackages}
                                roleNames={refRoleNames}
                                organPaths={[]}
                                tags={refTags}
                            />
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button variant="secondary" onClick={() => setRequestDialogOpen(false)}>
                            انصراف
                        </Button>
                        <Button variant="primary" onClick={handleRequestSubmit} disabled={reqSaving}>
                            {reqSaving ? 'در حال ثبت...' : 'ثبت درخواست'}
                        </Button>
                    </DialogActions>
                </Dialog>
            </Box>
        </RequireComponentAccess>
    );
}
