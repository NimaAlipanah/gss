import { useCallback, useEffect, useState } from 'react';
import { Box, Typography, DataGrid, TablePagination, RequireComponentAccess } from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import { iamApi, type ProfileAssignAuditItem, getPersonDisplayNamesByRandIds, getOrganDisplayInfoByIds, type OrganDisplayInfo } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const access = (componentName: string) => getComponentAccessObject('/profile-assign-audit', '/', componentName);

const actionLabel: Record<string, string> = {
  direct_assign: 'اعطای مستقیم',
  approve: 'تایید درخواست',
};


export function ProfileAssignAuditPage() {
  const [list, setList] = useState<ProfileAssignAuditItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [loading, setLoading] = useState(false);
  const [personNames, setPersonNames] = useState<Record<string, string>>({});
  const [organInfoMap, setOrganInfoMap] = useState<Record<string, OrganDisplayInfo>>({});

  const fetchList = useCallback(() => {
    setLoading(true);
    const offset = page * rowsPerPage;
    iamApi
      .listProfileAssignAudit({ limit: rowsPerPage, offset })
      .then((r) => {
        const items = (r.data ?? [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setList(items as ProfileAssignAuditItem[]);
        setTotal(r.total ?? 0);
      })
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [page, rowsPerPage]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // واکشی تجمیعی نام اشخاص و سازمان‌ها برای ردیف‌های فعلی
  useEffect(() => {
    if (!list.length) return;

    const personIds = Array.from(
      new Set(
        list
          .map((r) => r.person_rand_id)
          .filter((id) => typeof id === 'string' && id.trim() && !personNames[id])
      )
    );

    const organIds = Array.from(
      new Set(
        list
          .map((r) => r.or_rand_id)
          .filter((id) => typeof id === 'string' && id.trim() && !organInfoMap[id])
      )
    );

    if (personIds.length) {
      getPersonDisplayNamesByRandIds(personIds)
        .then((map) => {
          if (map && Object.keys(map).length) {
            setPersonNames((prev) => ({ ...prev, ...map }));
          }
        })
        .catch(() => {
          // در صورت خطا، شناسه خام نمایش داده می‌شود
        });
    }

    if (organIds.length) {
      getOrganDisplayInfoByIds(organIds)
        .then((map) => {
          if (map && Object.keys(map).length) {
            setOrganInfoMap((prev) => ({ ...prev, ...map }));
          }
        })
        .catch(() => {
          // در صورت خطا، شناسه خام نمایش داده می‌شود
        });
    }
  }, [list, personNames, organInfoMap]);

  const columns: DataGridColumn<ProfileAssignAuditItem>[] = [
    { key: 'row', label: 'ردیف', width: 70, render: (r) => (r as ProfileAssignAuditItem & { _row?: number })._row ?? '' },
    { key: 'id', label: 'شناسه', render: (r) => r.id, width: 80 },
    { key: 'actor_user_id', label: 'اقدام‌کننده (user_id)', render: (r) => r.actor_user_id, width: 110 },
    { key: 'action_type', label: 'نوع', render: (r) => actionLabel[r.action_type] ?? r.action_type, width: 120 },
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
    { key: 'branch', label: 'شاخه', cellSx: { fontSize: '0.85rem' } },
    { key: 'request_id', label: 'درخواست', render: (r) => (r.request_id != null ? r.request_id : '—'), width: 80 },
    { key: 'created_at', label: 'زمان', render: (r) => new Date(r.created_at).toLocaleString('fa-IR'), width: 150 },
  ];

  return (
    <RequireComponentAccess componentAccess={access('audit-list')}>
      <Box>
        <Typography variant="h6" sx={{ mb: 2 }}>
          لاگ اعطای نقش
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          تمام اقدامات اعطای مستقیم و تایید نهایی درخواست‌ها (برای مدیران).
        </Typography>

        {loading && <Typography color="text.secondary">در حال بارگذاری...</Typography>}
        {!loading && list.length > 0 && (
          <>
            <DataGrid<ProfileAssignAuditItem>
              columns={columns}
              data={list}
              keyExtractor={(r) => r.id}
            />
            <TablePagination
              count={total}
              page={page}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => { setRowsPerPage(Number(e.target.value)); setPage(0); }}
              rowsPerPageOptions={[10, 25, 50]}
              labelRowsPerPage="در هر صفحه:"
              labelDisplayedRows={({ from, to, count }) => `${from}–${to} از ${count !== -1 ? count : `بیش از ${to}`}`}
            />
          </>
        )}
        {!loading && list.length === 0 && (
          <Typography color="text.secondary">رکوردی یافت نشد.</Typography>
        )}
      </Box>
    </RequireComponentAccess>
  );
}
