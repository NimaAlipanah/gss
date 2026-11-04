import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Paper } from '@mui/material';
import {
  Box,
  Typography,
  Button,
  Alert,
  DataGrid,
  Progress,
  Checkbox,
  Autocomplete,
  RequireComponentAccess,
} from '@integrated-systems/shared-ui';
import type { AutocompleteOption, DataGridColumn } from '@integrated-systems/shared-ui';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { iamApi, type FrontendAccessSectionItem } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';
import {
  importAllSpecsFromSpecRuntime,
  listSpecRuntimeFolders,
  listSpecRuntimeWorkspaces,
  type SpecRuntimeWorkspaceItem,
} from '../lib/specRuntimeIamImport';

const access = (componentName: string) => getComponentAccessObject('/frontend-spec', '/', componentName);

const frontendListColumns: DataGridColumn<{ slug: string; count: number }>[] = [
  {
    key: 'slug',
    label: 'فرانت',
    bold: true,
    cellSx: { fontFamily: 'monospace', direction: 'ltr' },
    render: (r) => (
      <Link
        to={`/frontend-spec/${encodeURIComponent(r.slug)}`}
        style={{ color: 'inherit', fontWeight: 600, textDecoration: 'none' }}
      >
        {r.slug}
      </Link>
    ),
  },
  { key: 'count', label: 'تعداد بخش‌ها', render: (r) => `${r.count} (مسیر + کامپوننت)` },
];



export function FrontendSpecPage() {
  const [sections, setSections] = useState<FrontendAccessSectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importingSpecRuntime, setImportingSpecRuntime] = useState(false);
  const [overwriteRoles, setOverwriteRoles] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [importAlertSeverity, setImportAlertSeverity] = useState<'success' | 'warning' | 'error'>('success');
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);

  const [specWorkspace, setSpecWorkspace] = useState(0);
  const [specWorkspaces, setSpecWorkspaces] = useState<SpecRuntimeWorkspaceItem[]>([]);
  const [specWorkspacesLoading, setSpecWorkspacesLoading] = useState(true);
  const [specWorkspacesError, setSpecWorkspacesError] = useState<string | null>(null);
  const [specFolderOptions, setSpecFolderOptions] = useState<string[]>([]);
  const [selectedSpecFolders, setSelectedSpecFolders] = useState<string[]>([]);
  const [specFoldersLoading, setSpecFoldersLoading] = useState(false);
  const [specFoldersError, setSpecFoldersError] = useState<string | null>(null);

  const workspaceAutocompleteOptions = useMemo<AutocompleteOption[]>(
    () =>
      specWorkspaces.map((w) => ({
        value: String(w.index),
        label: `${w.label} — [${w.index}]`,
      })),
    [specWorkspaces],
  );

  const folderAutocompleteOptions = useMemo<AutocompleteOption[]>(
    () => specFolderOptions.map((f) => ({ value: f, label: f })),
    [specFolderOptions],
  );

  useEffect(() => {
    let cancelled = false;
    setSpecWorkspacesLoading(true);
    setSpecWorkspacesError(null);
    listSpecRuntimeWorkspaces()
      .then((items) => {
        if (!cancelled) setSpecWorkspaces(items);
      })
      .catch((e) => {
        if (!cancelled) {
          setSpecWorkspaces([]);
          setSpecWorkspacesError(e instanceof Error ? e.message : 'خطا در دریافت فهرست workspaceها.');
        }
      })
      .finally(() => {
        if (!cancelled) setSpecWorkspacesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (specWorkspaces.length === 0) return;
    const valid = specWorkspaces.some((w) => w.index === specWorkspace);
    if (!valid) {
      setSpecWorkspace(specWorkspaces[0]!.index);
    }
  }, [specWorkspaces, specWorkspace]);

  useEffect(() => {
    let cancelled = false;
    setSelectedSpecFolders([]);
    setSpecFoldersLoading(true);
    setSpecFoldersError(null);
    listSpecRuntimeFolders(specWorkspace)
      .then((items) => {
        if (!cancelled) setSpecFolderOptions(items);
      })
      .catch((e) => {
        if (!cancelled) {
          setSpecFolderOptions([]);
          setSpecFoldersError(e instanceof Error ? e.message : 'خطا در دریافت فهرست پوشه‌ها.');
        }
      })
      .finally(() => {
        if (!cancelled) setSpecFoldersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [specWorkspace]);

  const fetchSections = useCallback(() => {
    setLoading(true);
    setError(null);
    iamApi
      .frontendSpecGetSections()
      .then((r) => {
        setSections(r.data || []);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'خطا در بارگذاری.');
        setSections([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchSections();
  }, [fetchSections]);

  const handleImportFromEntityCore = async () => {
    setImporting(true);
    setImportMessage(null);
    try {
      const exportData = await iamApi.frontendSpecExportFromEntityCore();
      const result = await iamApi.frontendSpecImport(exportData, overwriteRoles);
      setImportAlertSeverity('success');
      setImportMessage(`ایمپورت انجام شد: ${result.created ?? 0} ایجاد، ${result.updated ?? 0} به‌روزرسانی.`);
      fetchSections();
    } catch (e) {
      setImportAlertSeverity('error');
      setImportMessage(e instanceof Error ? e.message : 'خطا در ایمپورت از Entity-Core.');
    } finally {
      setImporting(false);
    }
  };

  const handleImportFromSpecRuntime = async () => {
    setImportingSpecRuntime(true);
    setImportMessage(null);
    try {
      const { ok, fail, lines } = await importAllSpecsFromSpecRuntime({
        overwriteRoles,
        workspace: specWorkspace,
        onlyFolders: selectedSpecFolders.length > 0 ? selectedSpecFolders : undefined,
      });
      const head =
        fail === 0
          ? `ایمپورت از spec-runtime انجام شد (${ok} پوشه).`
          : ok === 0
            ? `ایمپورت از spec-runtime ناموفق (${fail} پوشه).`
            : `ایمپورت از spec-runtime: ${ok} موفق، ${fail} خطا.`;
      if (fail === 0) setImportAlertSeverity('success');
      else if (ok === 0) setImportAlertSeverity('error');
      else setImportAlertSeverity('warning');
      setImportMessage([head, ...lines].join('\n'));
      fetchSections();
    } catch (e) {
      setImportAlertSeverity('error');
      setImportMessage(e instanceof Error ? e.message : 'خطا در ایمپورت از spec-runtime.');
    } finally {
      setImportingSpecRuntime(false);
    }
  };

  const frontendList = (() => {
    const map = new Map<string, number>();
    for (const s of sections) {
      map.set(s.frontend_slug, (map.get(s.frontend_slug) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([slug, count]) => ({ slug, count }))
      .sort((a, b) => a.slug.localeCompare(b.slug));
  })();

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>
        بخش‌های فرانت و نگاشت نقش
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        از بخش فرانت‌ها در Entity-Core (/entity-core/frontends) خروجی بگیرید و اینجا ایمپورت کنید. سپس یک فرانت را انتخاب کنید و برای هر بخش آن، نقش‌های مجاز را تنظیم کنید. برای هر مسیر یک بخش «مسیر» و به ازای هر کامپوننت ثبت‌شده در{' '}
        <Box component="span" sx={{ fontFamily: 'monospace', direction: 'ltr' }}>
          meta.components
        </Box>{' '}
        یک بخش «کامپوننت» با section_key جدا ایجاد می‌شود. مقدار section_key به‌صورت سلسلهٔ نام‌هاست: فقط صفحه، یا صفحه/مسیر، یا صفحه/مسیر/نام کامپوننت (نام فنی از Entity-Core).
      </Typography>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <Button
          variant="primary"
          startIcon={importing ? <Progress variant="circular" size="sm" /> : <DownloadIcon />}
          onClick={handleImportFromEntityCore}
          disabled={importing || importingSpecRuntime}
          componentAccess={access('import-entity-core')}
        >
          {importing ? 'در حال دریافت و ایمپورت…' : 'دریافت از Entity-Core و ایمپورت'}
        </Button>
        <Button
          variant="primary"
          startIcon={importingSpecRuntime ? <Progress variant="circular" size="sm" /> : <DownloadIcon />}
          onClick={handleImportFromSpecRuntime}
          disabled={
            importing ||
            importingSpecRuntime ||
            specWorkspacesLoading ||
            specWorkspaces.length === 0
          }
          componentAccess={access('import-spec-runtime')}
        >
          {importingSpecRuntime ? 'در حال دریافت و ایمپورت…' : 'دریافت از spec-runtime و ایمپورت'}
        </Button>
        <Checkbox
          checked={overwriteRoles}
          onChange={(e) => setOverwriteRoles(e.target.checked)}
          disabled={importing || importingSpecRuntime}
          label="بازنویسی نقش‌های قبلی (خالی کردن نقش‌های موجود)"
          componentAccess={access('import-entity-core')}
        />
      </Box>

      <RequireComponentAccess componentAccess={access('import-spec-runtime')}>
        <Box
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            maxWidth: 720,
          }}
        >
          <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
            تنظیمات ایمپورت از spec-runtime
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
            <Box sx={{ flex: '1 1 260px', minWidth: 220 }}>
              {specWorkspaces.length > 0 ? (
                <Autocomplete
                  options={workspaceAutocompleteOptions}
                  value={String(specWorkspace)}
                  onChange={(v) => {
                    const n = parseInt(v, 10);
                    setSpecWorkspace(Number.isFinite(n) && n >= 0 ? n : 0);
                  }}
                  label="Workspace (مخزن اسپک)"
                  placeholder="انتخاب workspace"
                  fullWidth
                  margin="dense"
                  disabled={importing || importingSpecRuntime || specWorkspacesLoading}
                />
              ) : (
                !specWorkspacesLoading && (
                  <Typography variant="body2" color="text.secondary">
                    {specWorkspacesError
                      ? specWorkspacesError
                      : 'هیچ workspaceای برای حساب شما در spec-runtime یافت نشد.'}
                  </Typography>
                )
              )}
              {specWorkspacesLoading && (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  در حال بارگذاری workspaceها…
                </Typography>
              )}
              {specWorkspacesError && !specWorkspacesLoading && specWorkspaces.length > 0 && (
                <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>
                  {specWorkspacesError}
                </Typography>
              )}
            </Box>
            <Box sx={{ flex: '1 1 280px', minWidth: 220 }}>
              <Autocomplete
                multiple
                options={folderAutocompleteOptions}
                value={selectedSpecFolders}
                onChange={setSelectedSpecFolders}
                label="پوشهٔ اسپک"
                placeholder="خالی بگذارید = همهٔ پوشه‌های این workspace"
                fullWidth
                margin="dense"
                disabled={
                  importing ||
                  importingSpecRuntime ||
                  specFoldersLoading ||
                  specWorkspacesLoading ||
                  specWorkspaces.length === 0
                }
              />
              {specFoldersLoading && (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  در حال بارگذاری فهرست پوشه‌ها…
                </Typography>
              )}
              {specFoldersError && !specFoldersLoading && (
                <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>
                  {specFoldersError}
                </Typography>
              )}
            </Box>
          </Box>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            ابتدا workspace را از لیست انتخاب کنید (همان شمارهٔ <Box component="span" sx={{ fontFamily: 'monospace' }}>?workspace=</Box> در API).
            سپس در صورت نیاز یک یا چند پوشهٔ اسپک را انتخاب کنید تا فقط همان‌ها ایمپورت شوند؛ بدون انتخاب پوشه، همهٔ
            پوشه‌های قابل‌دسترس در همان workspace ایمپورت می‌شوند.
          </Typography>
        </Box>
      </RequireComponentAccess>

      {importMessage && (
        <Box sx={{ mb: 2 }}>
          <Alert
            severity={importAlertSeverity}
            onClose={() => setImportMessage(null)}
          >
            {importMessage}
          </Alert>
        </Box>
      )}

      {error && (
        <Box sx={{ mb: 2 }}>
          <Alert severity="error">{error}</Alert>
        </Box>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <Progress variant="circular" size="md" />
        </Box>
      ) : (
        <FrontendListView frontendList={frontendList} onOpenFrontend={(slug) => navigate(`/frontend-spec/${encodeURIComponent(slug)}`)} />
      )}
    </Box>
  );
}

function FrontendListView({
  frontendList,
  onOpenFrontend,
}: {
  frontendList: Array<{ slug: string; count: number }>;
  onOpenFrontend: (slug: string) => void;
}) {
  return (
    <Box>
      {frontendList.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            هنوز فرانتی ایمپورت نشده. «دریافت از Entity-Core و ایمپورت» یا «دریافت از spec-runtime و ایمپورت» را بزنید.
          </Typography>
        </Paper>
      ) : (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            یک فرانت انتخاب کنید تا بخش‌های آن و نقش‌های مجاز را تنظیم کنید:
          </Typography>
          <DataGrid<{ slug: string; count: number }>
            columns={frontendListColumns}
            data={frontendList}
            keyExtractor={(row) => row.slug}
            componentAccess={access('frontend-list')}
            actions={(row) => (
              <Button
                size="small"
                startIcon={<VisibilityIcon />}
                onClick={() => onOpenFrontend(row.slug)}
              >
                مشاهده بخش‌ها
              </Button>
            )}
          />
        </Box>
      )}
    </Box>
  );
}


