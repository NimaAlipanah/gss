import {  useEffect, useMemo, useState } from 'react';
import type { ComponentProps, SyntheticEvent } from 'react';
import type { AutocompleteProps as MuiAutocompleteProps } from '@mui/material/Autocomplete';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Stack,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Breadcrumbs,
} from '@mui/material';
import {
    Autocomplete,
    Box,
    Chip,
    Typography,
    TextField,
    Button,
    Alert,
    Progress,
    RequireComponentAccess,
} from '@integrated-systems/shared-ui';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import SaveIcon from '@mui/icons-material/Save';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import AltRouteIcon from '@mui/icons-material/AltRoute';
import WidgetsOutlinedIcon from '@mui/icons-material/WidgetsOutlined';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import { alpha } from '@mui/material/styles';
import { iamApi, type FrontendAccessSectionItem, type IamRole, type IamAppItem } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const ALL_ROLES_OPTION = 'همه';
/** نقش‌هایی که برای انتخاب در یک اپ مجازند: فقط آن‌هایی که در related_roles آن اپ هستند. اگر اپ یافت نشد یا تطبیق نداشته باشد، هیچ نقشی برنمی‌گرداند. */
const LEGACY_COMPONENT_MARKER = '::c::';


const access = (componentName: string) => getComponentAccessObject('/frontend-spec', '/:slug', componentName);


export function FrontendSectionsPermissions() {
    /** باید با نام پارامتر مسیر هم‌نام باشد: `/frontend-spec/:slug` در `pagesRoutesComponents` و `App.tsx` */
    const { slug } = useParams<{ slug?: string }>();
    const selectedFrontendSlug = slug ?? '';
    const navigate = useNavigate();
    const [sections, setSections] = useState<FrontendAccessSectionItem[]>([]);
    const [roles, setRoles] = useState<IamRole[]>([]);
    const [apps, setApps] = useState<IamAppItem[]>([]);
    const [savingId, setSavingId] = useState<number | null>(null);

    useEffect(() => {
        if (!selectedFrontendSlug) {
            setSections([]);
            return;
        }
        iamApi
            .frontendSpecGetSections(selectedFrontendSlug)
            .then((r) => setSections(r.data || []))
            .catch(() => setSections([]));
    }, [selectedFrontendSlug]);

    useEffect(() => {
        iamApi.getRoles({ limit: 500 }).then((r) => setRoles(r.data || [])).catch(() => setRoles([]));
    }, []);

    useEffect(() => {
        iamApi.getIamApps({ limit: 500 }).then((r) => setApps(r.data || [])).catch(() => setApps([]));
    }, []);

    const selectedSections = useMemo(
        () => sections.filter((s) => s.frontend_slug === selectedFrontendSlug),
        [sections, selectedFrontendSlug],
    );

    const handleSaveSectionRoles = async (section: FrontendAccessSectionItem, allowedRoles: string[]) => {
        setSavingId(section.id);
        try {
            const updated = await iamApi.frontendSpecUpdateSection(section.id, { allowed_roles: allowedRoles });
            setSections((prev) => prev.map((s) => (s.id === section.id ? { ...s, ...updated } : s)));
        } catch (e) {
            alert(e instanceof Error ? e.message : 'خطا در ذخیره.');
        } finally {
            setSavingId(null);
        }
    };

    return (
        <RequireComponentAccess
            componentAccess={access('sections-table')}
            fallback={
                <Box sx={{ mb: 2 }}>
                    <Alert severity="warning">
                        دسترسی به مشاهده و ویرایش بخش‌های این فرانت را ندارید.
                    </Alert>
                </Box>
            }
        >
            <Box>
                <Button
                    variant="secondary"
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate('/frontend-spec')}
                    sx={{ mb: 2 }}
                >
                    بازگشت به لیست فرانت‌ها
                </Button>
                <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                    بخش‌های فرانت: {selectedFrontendSlug}
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell width={100}>نوع</TableCell>
                                <TableCell>بخش (سلسلهٔ نام‌ها / section_key)</TableCell>
                                <TableCell>مسیر</TableCell>
                                <TableCell>عنوان</TableCell>
                                <TableCell sx={{ minWidth: 280 }}>نقش‌های مجاز</TableCell>
                                <TableCell width={80} />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {selectedSections.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                                        بخشی برای این فرانت یافت نشد.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                selectedSections.map((section) => (
                                    <SectionRow
                                        key={section.id}
                                        section={section}
                                        roles={getRolesForApp(roles, apps, section.frontend_slug)}
                                        saving={savingId === section.id}
                                        onSave={(allowedRoles) => handleSaveSectionRoles(section, allowedRoles)}
                                        hideFrontendColumn
                                    />
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        </RequireComponentAccess>
    );
}



function SectionRow({
    section,
    roles,
    saving,
    onSave,
    hideFrontendColumn = false,
}: {
    section: FrontendAccessSectionItem;
    roles: IamRole[];
    saving: boolean;
    onSave: (allowedRoles: string[]) => void;
    hideFrontendColumn?: boolean;
}) {
    const initialRoles = section.allowed_roles || [];
    const isAllRoles = initialRoles.length === 0;
    const [selectedRoleNames, setSelectedRoleNames] = useState<string[]>(
        isAllRoles ? [ALL_ROLES_OPTION] : initialRoles
    );
    const [dirty, setDirty] = useState(false);

    useEffect(() => {
        const roles = section.allowed_roles || [];
        setSelectedRoleNames(roles.length === 0 ? [ALL_ROLES_OPTION] : roles);
    }, [section.id, section.allowed_roles]);

    const roleNames = roles.map((r) => r.name);
    const roleNameSet = new Set(roleNames);
    const allowedKey = roleNames.slice().sort().join(',');
    const options = roleNames.length > 0 ? [ALL_ROLES_OPTION, ...roleNames] : [];
    const getRoleLabel = (name: string) =>
        name === ALL_ROLES_OPTION ? 'همه نقش‌ها' : roles.find((r) => r.name === name)?.title ?? name;

    useEffect(() => {
        setSelectedRoleNames((prev) => {
            if (prev.includes(ALL_ROLES_OPTION)) return prev;
            const valid = prev.filter((n) => roleNameSet.has(n));
            return valid.length === prev.length ? prev : valid;
        });
    }, [allowedKey]);

    const getEffectiveRoles = (val: string[]) =>
        val.includes(ALL_ROLES_OPTION) ? [] : val.filter((x) => x !== ALL_ROLES_OPTION);
    const initialEffective = getEffectiveRoles(isAllRoles ? [ALL_ROLES_OPTION] : initialRoles);

    const handleChange: NonNullable<
        MuiAutocompleteProps<string, true, false, false>['onChange']
    > = (_event: SyntheticEvent, value) => {
        const v = value as string[];
        const hasAll = v.includes(ALL_ROLES_OPTION);
        const next =
            hasAll && v.length > 1
                ? v.filter((x) => x === ALL_ROLES_OPTION)
                : v;
        setSelectedRoleNames(next);
        const nextEffective = getEffectiveRoles(next);
        setDirty(
            JSON.stringify(nextEffective.slice().sort()) !== JSON.stringify(initialEffective.slice().sort())
        );
    };

    const handleSave = () => {
        onSave(getEffectiveRoles(selectedRoleNames));
        setDirty(false);
    };

    const kind = sectionKind(section.section_key);
    const kindChip =
        kind === 'component'
            ? { label: 'کامپوننت', color: 'secondary' as const, variant: 'filled' as const }
            : kind === 'page'
                ? { label: 'صفحه', color: 'primary' as const, variant: 'outlined' as const }
                : { label: 'مسیر', color: 'default' as const, variant: 'outlined' as const };

    return (
        <TableRow
            sx={{
                verticalAlign: 'top',
                ...(kind === 'component' ? { bgcolor: 'action.hover' } : {}),
            }}
        >
            {!hideFrontendColumn && (
                <TableCell sx={{ fontFamily: 'monospace' }}>{section.frontend_slug}</TableCell>
            )}
            <TableCell sx={{ verticalAlign: 'top', pt: 1.5 }}>
                <Chip size="small" label={kindChip.label} color={kindChip.color} variant={kindChip.variant} />
            </TableCell>
            <TableCell sx={{ verticalAlign: 'top', minWidth: 240, maxWidth: 400, wordBreak: 'break-word' }}>
                <HierarchicalSectionKey sectionKey={section.section_key} />
            </TableCell>
            <TableCell sx={{ fontFamily: 'monospace', direction: 'ltr', verticalAlign: 'top', pt: 1.5 }}>{section.path_full || '—'}</TableCell>
            <TableCell sx={{ verticalAlign: 'top', pt: 1.5 }}>{section.label || '—'}</TableCell>
            <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                <Autocomplete
                    {...({
                        multiple: true,
                        size: 'small',
                        options,
                        value: selectedRoleNames,
                        onChange: handleChange,
                        renderInput: (params) => <TextField {...params} placeholder="نقش‌ها" />,
                        renderOption: (props, option) => (
                            <li {...props} key={option as string}>
                                {getRoleLabel(option as string)}
                            </li>
                        ),
                        renderTags: (value, getTagProps) =>
                            value.map((option, index) => (
                                <Chip
                                    size="small"
                                    label={getRoleLabel(option as string)}
                                    {...getTagProps({ index })}
                                    key={option as string}
                                />
                            )),
                    } as ComponentProps<typeof Autocomplete>)}
                />
            </TableCell>
            <TableCell sx={{ verticalAlign: 'top', pt: 1.5 }}>
                {dirty && (
                    <Button
                        size="small"
                        startIcon={saving ? <Progress variant="circular" size="sm" /> : <SaveIcon />}
                        onClick={handleSave}
                        disabled={saving}
                    >
                        ذخیره
                    </Button>
                )}
            </TableCell>
        </TableRow>
    );
}


function getRolesForApp(roles: IamRole[], apps: IamAppItem[], appName: string): IamRole[] {
    const app = apps.find((a) => a.name === appName);
    if (!app || !Array.isArray(app.related_roles) || app.related_roles.length === 0) {
        return [];
    }
    const allowedNames = new Set(app.related_roles.map((r) => String(r).trim()).filter(Boolean));
    return roles.filter((r) => allowedNames.has(r.name));
}


/** کامپوننت: ایمپورت قدیمی با ::c:: یا سلسلهٔ سه‌سطحی نام صفحه/مسیر/کامپوننت */
function isComponentSection(sectionKey: string): boolean {
    if (sectionKey.includes(LEGACY_COMPONENT_MARKER)) return true;
    return sectionKey.split('/').filter((p) => p.length > 0).length >= 3;
}

function sectionKind(sectionKey: string): 'page' | 'route' | 'component' {
    if (isComponentSection(sectionKey)) return 'component';
    const n = sectionKey.split('/').filter((p) => p.length > 0).length;
    if (n <= 1) return 'page';
    return 'route';
}


/** صفحه ← مسیر ← کامپوننت: یک خط خلاصه + کارت‌های برچسب‌دار هر سطح */
function HierarchicalSectionKey({ sectionKey }: { sectionKey: string }) {
    const items = parseSectionHierarchy(sectionKey);
    const segmentsOnly = items.map((x) => x.segment);

    return (
        <Box sx={{ direction: 'ltr', textAlign: 'left', minWidth: 200 }}>
            <Breadcrumbs
                separator={<NavigateNextIcon sx={{ fontSize: 16, color: 'text.disabled' }} />}
                sx={{ mb: 1, flexWrap: 'wrap', '& .MuiBreadcrumbs-li': { maxWidth: '100%' } }}
            >
                {segmentsOnly.map((seg, i) => (
                    <Typography
                        key={i}
                        variant="caption"
                        component="span"
                        sx={{
                            fontFamily: 'monospace',
                            fontWeight: i === segmentsOnly.length - 1 ? 700 : 500,
                            color: i === segmentsOnly.length - 1 ? 'text.primary' : 'text.secondary',
                            wordBreak: 'break-all',
                        }}
                    >
                        {seg}
                    </Typography>
                ))}
            </Breadcrumbs>

            <Stack
                spacing={0}
                sx={{
                    borderRadius: 1,
                    overflow: 'hidden',
                    border: 1,
                    borderColor: 'divider',
                    bgcolor: 'background.default',
                }}
            >
                {items.map((item, i) => (
                    <Box
                        key={i}
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: '28px 76px 1fr',
                            alignItems: 'center',
                            columnGap: 0.75,
                            py: 0.75,
                            px: 1,
                            borderTop: i > 0 ? 1 : 0,
                            borderColor: 'divider',
                            bgcolor: i === items.length - 1 ? 'action.hover' : 'transparent',
                        }}
                    >
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 28,
                                height: 28,
                                borderRadius: 0.75,
                                bgcolor: (theme) => alpha(theme.palette[item.accent].main, 0.14),
                            }}
                        >
                            <item.Icon sx={{ fontSize: 17, color: (theme) => theme.palette[item.accent].main }} />
                        </Box>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, lineHeight: 1.2 }}>
                            {item.levelLabel}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                fontFamily: 'monospace',
                                fontWeight: i === items.length - 1 ? 600 : 500,
                                color: 'text.primary',
                                wordBreak: 'break-all',
                                lineHeight: 1.35,
                            }}
                        >
                            {item.segment}
                        </Typography>
                    </Box>
                ))}
            </Stack>
        </Box>
    );
}


function parseSectionHierarchy(sectionKey: string): HierarchyItem[] {
    if (sectionKey.includes(LEGACY_COMPONENT_MARKER)) {
        const idx = sectionKey.indexOf(LEGACY_COMPONENT_MARKER);
        const parent = sectionKey.slice(0, idx);
        const tail = sectionKey.slice(idx + LEGACY_COMPONENT_MARKER.length);
        const parentParts = parent.split('/').filter((p) => p.length > 0);
        const items: HierarchyItem[] = [];
        parentParts.forEach((seg, i) => {
            if (parentParts.length === 1) {
                items.push({ segment: seg, levelLabel: 'صفحه', Icon: ArticleOutlinedIcon, accent: 'primary' });
            } else if (i === 0) {
                items.push({ segment: seg, levelLabel: 'صفحه', Icon: ArticleOutlinedIcon, accent: 'primary' });
            } else {
                items.push({ segment: seg, levelLabel: 'مسیر', Icon: AltRouteIcon, accent: 'info' });
            }
        });
        items.push({
            segment: tail,
            levelLabel: 'کامپوننت',
            Icon: WidgetsOutlinedIcon,
            accent: 'secondary',
        });
        return items;
    }

    const parts = sectionKey.split('/').filter((p) => p.length > 0);
    return parts.map((seg, i) => ({
        segment: seg,
        ...metaForSegmentIndex(i, parts.length),
    }));
}


type HierarchyItem = {
    segment: string;
    levelLabel: string;
    Icon: React.ComponentType<SvgIconProps>;
    accent: 'primary' | 'info' | 'secondary';
};

function metaForSegmentIndex(i: number, total: number): Pick<HierarchyItem, 'levelLabel' | 'Icon' | 'accent'> {
    if (total === 1) {
        return { levelLabel: 'صفحه', Icon: ArticleOutlinedIcon, accent: 'primary' };
    }
    if (total === 2) {
        return i === 0
            ? { levelLabel: 'صفحه', Icon: ArticleOutlinedIcon, accent: 'primary' }
            : { levelLabel: 'مسیر', Icon: AltRouteIcon, accent: 'info' };
    }
    if (i === 0) return { levelLabel: 'صفحه', Icon: ArticleOutlinedIcon, accent: 'primary' };
    if (i === 1) return { levelLabel: 'مسیر', Icon: AltRouteIcon, accent: 'info' };
    return { levelLabel: 'کامپوننت', Icon: WidgetsOutlinedIcon, accent: 'secondary' };
}
