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

    TextField,
    Typography,
} from '@integrated-systems/shared-ui';

import type {
    BaseEntityOrganItem,
    IamAppItem,
    IamPackageItem,
    IamRoleNameItem,
    IamTagItem,
    OrganDisplayInfo,
    ProfileAssignAuditItem,
} from '../api/client';
import {
    createBaseEntityProfile,
    getBaseEntityOrgans,
    getOrganDisplayInfoByIds,
    getPersonDisplayNamesByRandIds,
    iamApi,
} from '../api/client';
import { RoleNotationEditor } from '../components/RoleNotationEditor';
import { organOptionLabel, PersonLookupResult } from '../utils/lookupPersonByNatCode';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';
const BASE_ENTITY_PERSONS = '/api/v1/base-entity/persons';

const access = (componentName: string) => getComponentAccessObject('/person-profile-assign', '/direct', componentName);


export function PersonProfileAssignDirect() {
    

    const [directNatCode, setDirectNatCode] = useState('');
    const [directLookupLoading, setDirectLookupLoading] = useState(false);
    const [directLookupError, setDirectLookupError] = useState<string | null>(null);
    const [directLookupResult, setDirectLookupResult] = useState<PersonLookupResult>(null);
    const [directOrgan, setDirectOrgan] = useState<BaseEntityOrganItem | null>(null);
    const [directOrganOptions, setDirectOrganOptions] = useState<BaseEntityOrganItem[]>([]);
    const [directBranchNotation, setDirectBranchNotation] = useState('');
    const [directSaving, setDirectSaving] = useState(false);
    const [directError, setDirectError] = useState<string | null>(null);
    const [directSuccess, setDirectSuccess] = useState(false);
    const [directDialogOpen, setDirectDialogOpen] = useState(false);
    const [myAuditList, setMyAuditList] = useState<ProfileAssignAuditItem[]>([]);
    const [myAuditLoading, setMyAuditLoading] = useState(false);
    const [personNames, setPersonNames] = useState<Record<string, string>>({});
    const [organInfoMap, setOrganInfoMap] = useState<Record<string, OrganDisplayInfo>>({});
    const [refApps, setRefApps] = useState<IamAppItem[]>([]);
    const [refPackages, setRefPackages] = useState<IamPackageItem[]>([]);
    const [refRoleNames, setRefRoleNames] = useState<IamRoleNameItem[]>([]);
    const [refTags, setRefTags] = useState<IamTagItem[]>([]);

    const fetchMyAudit = useCallback(() => {
        setMyAuditLoading(true);
        iamApi
            .listProfileAssignAudit({ my: true, limit: 15 })
            .then((r) => {
                setMyAuditList(r.data ?? []);
            })
            .catch(() => setMyAuditList([]))
            .finally(() => setMyAuditLoading(false));
    }, []);

    useEffect(() => {
        fetchMyAudit();
    }, [fetchMyAudit]);

    useEffect(() => {
        Promise.all([
            iamApi.getIamApps({ limit: 500 }).then((r) => setRefApps(r.data ?? [])),
            iamApi.getIamPackages({ limit: 500 }).then((r) => setRefPackages(r.data ?? [])),
            iamApi.getIamRoleNames({ limit: 500 }).then((r) => setRefRoleNames(r.data ?? [])),
            iamApi.getIamTags({ limit: 500 }).then((r) => setRefTags(r.data ?? [])),
        ]).catch(() => { });
    }, []);

    useEffect(() => {
        if (!myAuditList.length) return;
        const personIds = Array.from(
            new Set(myAuditList.map((r) => r.person_rand_id).filter((id): id is string => !!id && !personNames[id])),
        );
        const organIds = Array.from(
            new Set(myAuditList.map((r) => r.or_rand_id).filter((id): id is string => !!id && !organInfoMap[id])),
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
    }, [myAuditList, personNames, organInfoMap]);

    const handleDirectLookup = async () => {
        const q = directNatCode.trim();
        if (!q) {
            setDirectLookupError('کد ملی را وارد کنید.');
            return;
        }
        setDirectLookupLoading(true);
        setDirectLookupError(null);
        setDirectLookupResult(null);
        try {
            const res = await fetch(`${BASE_ENTITY_PERSONS}?natcode=${encodeURIComponent(q)}&limit=1`, { credentials: 'include' });
            if (!res.ok) throw new Error('خطا در استعلام از base-entity');
            const json = await res.json();
            const data = json?.data;
            if (!Array.isArray(data) || data.length === 0) {
                setDirectLookupError('شخصی با این کد ملی در base-entity یافت نشد.');
                return;
            }
            const p = data[0];
            const randId = p?.randId ?? p?.rand_id;
            if (!randId) {
                setDirectLookupError('شخصی با این کد ملی در base-entity یافت نشد.');
                return;
            }
            const fname = p?.firstName ?? p?.fname ?? '';
            const lname = p?.lastName ?? p?.lname ?? '';
            const person = { randId: String(randId), displayName: `${fname} ${lname}`.trim() || String(randId) };
            if (person) setDirectLookupResult(person);
        } catch (e) {
            setDirectLookupError(e instanceof Error ? e.message : 'خطا در استعلام.');
        } finally {
            setDirectLookupLoading(false);
        }
    };

    const handleDirectSubmit = async () => {
        const person_rand_id = directLookupResult?.randId ?? '';
        const or_rand_id = directOrgan ? (directOrgan.rand_id ?? directOrgan.randId ?? '') : '';
        if (!person_rand_id || !or_rand_id) {
            setDirectError('ابتدا با کد ملی شخص را استعلام کنید و سازمان را انتخاب کنید.');
            return;
        }
        const or_path = Array.isArray(directOrgan?.path) && directOrgan.path.length ? directOrgan.path : null;
        setDirectSaving(true);
        setDirectError(null);
        setDirectSuccess(false);
        try {
            await createBaseEntityProfile({
                pr_rand_id: person_rand_id,
                or_rand_id,
                or_path,
                branch: directBranchNotation.trim() || 'default',
            });
            await iamApi
                .recordProfileAssignAudit({
                    pr_rand_id: person_rand_id,
                    or_rand_id,
                    branch: directBranchNotation.trim() || 'default',
                })
                .catch(() => { });
            setDirectSuccess(true);
            setDirectNatCode('');
            setDirectLookupResult(null);
            setDirectOrgan(null);
            setDirectBranchNotation('');
            setDirectDialogOpen(false);
            fetchMyAudit();
        } catch (e) {
            setDirectError(e instanceof Error ? e.message : 'خطا در ثبت.');
        } finally {
            setDirectSaving(false);
        }
    };

    const openDirectDialog = () => {
        setDirectError(null);
        setDirectSuccess(false);
        setDirectNatCode('');
        setDirectLookupResult(null);
        setDirectLookupError(null);
        setDirectOrgan(null);
        setDirectOrganOptions([]);
        setDirectBranchNotation('');
        setDirectDialogOpen(true);
    };

    return (
        <>
            <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    ثبت مستقیم پروفایل شخص–سازمان در base-entity (یک‌مرحله‌ای، برای مدیر).
                </Typography>
                {directSuccess && (
                    <Alert severity="success" className="mb-2" onClose={() => setDirectSuccess(false)}>
                        پروفایل با موفقیت ثبت شد.
                    </Alert>
                )}
                <Button variant="primary" startIcon={<AddIcon />} onClick={openDirectDialog} componentAccess={access('add-form')}>
                    اعطای مستقیم پروفایل
                </Button>

                <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>
                    اقدامات اخیر من (لاگ اعطای مستقیم)
                </Typography>
                {myAuditLoading && <Typography color="text.secondary">در حال بارگذاری...</Typography>}
                {!myAuditLoading && myAuditList.length > 0 && (
                    <Box sx={{ overflow: 'auto' }}>
                        <DataGrid<ProfileAssignAuditItem>
                            columns={[
                                { key: 'row', label: 'ردیف', width: 70, render: (_r, index) => index + 1 },
                                { key: 'id', label: 'شناسه', render: (r) => r.id, width: 80 },
                                { key: 'action_type', label: 'نوع', render: (r) => (r.action_type === 'direct_assign' ? 'اعطای مستقیم' : 'تایید درخواست') },
                                {
                                    key: 'person_rand_id',
                                    label: 'شخص',
                                    render: (r) => personNames[r.person_rand_id] ?? r.person_rand_id,
                                    cellSx: { fontSize: '0.8rem' },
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
                                    cellSx: { fontSize: '0.8rem' },
                                },
                                { key: 'branch', label: 'شاخه', cellSx: { fontSize: '0.8rem' } },
                                { key: 'created_at', label: 'زمان', render: (r) => new Date(r.created_at).toLocaleString('fa-IR') },
                            ]}
                            data={myAuditList}
                            keyExtractor={(r) => r.id}
                            componentAccess={access('my-audit-list')}
                        />
                    </Box>
                )}
                {!myAuditLoading && myAuditList.length === 0 && <Typography color="text.secondary">اقدامی ثبت نشده است.</Typography>}
            </Box>
            <Dialog
                open={directDialogOpen}
                onClose={() => setDirectDialogOpen(false)}
                maxWidth="sm"
                fullWidth
                componentAccess={access('add-form')}
            >
                <DialogTitle>اعطای مستقیم پروفایل (مدیر)</DialogTitle>
                <DialogContent>
                    {directError && (
                        <Alert severity="error" className="mb-2" onClose={() => setDirectError(null)}>
                            {directError}
                        </Alert>
                    )}
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <TextField
                                size="small"
                                label="کد ملی"
                                value={directNatCode}
                                onChange={(e) => {
                                    setDirectNatCode(e.target.value);
                                    setDirectLookupError(null);
                                }}
                                placeholder="۱۰ رقم کد ملی"
                                inputProps={{ maxLength: 10 }}
                                sx={{ flex: 1, minWidth: 160 }}
                            />
                            <Button
                                variant="secondary"
                                onClick={handleDirectLookup}
                                disabled={directLookupLoading}
                                size="medium"
                                sx={{ mt: 0.25 }}
                            >
                                {directLookupLoading ? 'در حال استعلام...' : 'استعلام'}
                            </Button>
                        </Stack>
                        {directLookupError && (
                            <Alert severity="warning" onClose={() => setDirectLookupError(null)}>
                                {directLookupError}
                            </Alert>
                        )}
                        {directLookupResult && (
                            <Alert severity="success">
                                شخص: {directLookupResult.displayName || '—'} — شناسه: <strong>{directLookupResult.randId}</strong>
                            </Alert>
                        )}
                        <Autocomplete<BaseEntityOrganItem, false, false>
                            options={directOrganOptions}
                            getOptionLabel={organOptionLabel}
                            value={directOrgan}
                            onChange={(_, v) => setDirectOrgan(v)}
                            onInputChange={(_, v, reason) => {
                                if (reason !== 'input') return;
                                if (v.length < 2) {
                                    setDirectOrganOptions([]);
                                    return;
                                }
                                getBaseEntityOrgans({ q: v, limit: 20 }).then((r) => setDirectOrganOptions(r.data ?? []));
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
                            onNotationChange={setDirectBranchNotation}
                            apps={refApps}
                            packages={refPackages}
                            roleNames={refRoleNames}
                            organPaths={[]}
                            tags={refTags}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button variant="secondary" onClick={() => setDirectDialogOpen(false)}>
                        انصراف
                    </Button>
                    <Button variant="primary" onClick={handleDirectSubmit} disabled={directSaving}>
                        {directSaving ? 'در حال ثبت...' : 'ثبت مستقیم'}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}