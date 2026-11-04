import { useCallback, useEffect, useState } from 'react';
import { TextField as MuiTextField } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import {
  Box,
  Typography,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DataGrid,
  TablePagination,
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import { iamApi, createBaseEntityProfile, type PersonProfileRequestItem, getPersonDisplayNamesByRandIds, getOrganDisplayInfoByIds, type OrganDisplayInfo } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const statusLabel: Record<string, string> = {
  pending: 'در انتظار',
  approved: 'تایید شده',
  rejected: 'رد شده',
};

const access = (componentName: string) => getComponentAccessObject('/pending-profile-requests', '/', componentName);

export function PendingProfileRequestsPage() {
  const [pendingRequests, setPendingRequests] = useState<PersonProfileRequestItem[]>([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [pendingPage, setPendingPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [personNames, setPersonNames] = useState<Record<string, string>>({});
  const [organInfoMap, setOrganInfoMap] = useState<Record<string, OrganDisplayInfo>>({});
  const [reviewDialog, setReviewDialog] = useState<PersonProfileRequestItem | null>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected' | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  const fetchPending = useCallback(() => {
    setLoading(true);
    const limit = 10;
    const offset = pendingPage * limit;
    iamApi
      .listPersonProfileRequests({ status: 'pending', limit, offset })
      .then((r) => {
        const items = (r.data ?? [])
          .slice()
          .sort((a, b) => a.id - b.id)
          .map((row, index) => ({ ...row, _row: offset + index + 1 }));
        setPendingRequests(items as PersonProfileRequestItem[]);
        setPendingTotal(r.total ?? 0);
      })
      .catch(() => setPendingRequests([]))
      .finally(() => setLoading(false));
  }, [pendingPage]);

  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

  // پس از دریافت لیست، نام اشخاص و سازمان‌ها را به‌صورت تجمیعی/کش شده واکشی می‌کنیم
  useEffect(() => {
    if (!pendingRequests.length) return;

    const personIds = Array.from(
      new Set(
        pendingRequests
          .map((r) => r.person_rand_id)
          .filter((id) => typeof id === 'string' && id.trim() && !personNames[id])
      )
    );

    const organIds = Array.from(
      new Set(
        pendingRequests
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
          // در صورت خطا، همان شناسه‌ها نمایش داده می‌شوند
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
          // در صورت خطا، همان شناسه‌ها نمایش داده می‌شوند
        });
    }
  }, [pendingRequests, personNames, organInfoMap]);

  const handleReview = async () => {
    if (!reviewDialog || !reviewAction) return;
    setReviewSaving(true);
    try {
      if (reviewAction === 'approved') {
        const organInfo = organInfoMap[reviewDialog.or_rand_id];
        const or_path = Array.isArray(organInfo?.path) && organInfo.path.length > 0 ? organInfo.path : null;
        await createBaseEntityProfile({
          pr_rand_id: reviewDialog.person_rand_id,
          or_rand_id: reviewDialog.or_rand_id,
          branch: reviewDialog.branch || 'default',
          or_path,
        });
      }
      await iamApi.reviewPersonProfileRequest(reviewDialog.id, { status: reviewAction, comment: reviewComment || null });
      setReviewDialog(null);
      setReviewAction(null);
      setReviewComment('');
      fetchPending();
    } finally {
      setReviewSaving(false);
    }
  };

  const columns: DataGridColumn<PersonProfileRequestItem>[] = [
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
    { key: 'branch', label: 'شاخه', cellSx: { fontSize: '0.85rem' } },
    { key: 'status', label: 'وضعیت', render: (r) => statusLabel[r.status] ?? r.status },
    { key: 'created_at', label: 'تاریخ', render: (r) => new Date(r.created_at).toLocaleDateString('fa-IR') },
  ];

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>
        درخواست‌های در انتظار بررسی (مدیر)
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        درخواست‌های اعطای پروفایل که توسط کارشناسان ثبت شده و در انتظار تایید یا رد مدیر هستند.
      </Typography>

      {loading && <Typography color="text.secondary">در حال بارگذاری...</Typography>}
      {!loading && pendingRequests.length > 0 && (
        <>
          <DataGrid<PersonProfileRequestItem>
            columns={columns}
            data={pendingRequests}
            keyExtractor={(r) => r.id}
            componentAccess={access('requests-list')}
            actions={(r) => (
              <>
                <IconButton
                  size="small"
                  color="primary"
                  onClick={() => {
                    setReviewDialog(r);
                    setReviewAction('approved');
                    setReviewComment('');
                  }}
                  aria-label="تایید"
                  componentAccess={access('request-verify')}
                >
                  <CheckCircleIcon />
                </IconButton>
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => {
                    setReviewDialog(r);
                    setReviewAction('rejected');
                    setReviewComment('');
                  }}
                  aria-label="رد"
                  componentAccess={access('request-verify')}
                >
                  <CancelIcon />
                </IconButton>
              </>
            )}
          />
          <TablePagination
            count={pendingTotal}
            page={pendingPage}
            onPageChange={(_, p) => setPendingPage(p)}
            rowsPerPage={10}
            onRowsPerPageChange={() => {}}
            rowsPerPageOptions={[10]}
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} از ${count}`}
            componentAccess={access('requests-list')}
          />
        </>
      )}
      {!loading && pendingRequests.length === 0 && (
        <Typography color="text.secondary">درخواستی در انتظار نیست.</Typography>
      )}

      <Dialog
        open={!!reviewDialog}
        onClose={() => { setReviewDialog(null); setReviewAction(null); setReviewComment(''); }}
        componentAccess={access('request-verify')}
      >
        <DialogTitle>{reviewAction === 'approved' ? 'تایید درخواست' : 'رد درخواست'}</DialogTitle>
        <DialogContent>
          {reviewDialog && (
            <Typography variant="body2" sx={{ mb: 2 }}>
              {(() => {
                const person = personNames[reviewDialog.person_rand_id] ?? reviewDialog.person_rand_id;
                const organInfo = organInfoMap[reviewDialog.or_rand_id];
                const organTitle = organInfo?.name || reviewDialog.or_rand_id;
                const organPath = Array.isArray(organInfo?.path) && organInfo?.path.length ? ` (${organInfo?.path[0]})` : '';
                return `شخص: ${person} — سازمان: ${organTitle}${organPath}`;
              })()}
            </Typography>
          )}
          <MuiTextField
            fullWidth
            label="توضیح (اختیاری)"
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => { setReviewDialog(null); setReviewAction(null); setReviewComment(''); }}>انصراف</Button>
          <Button
            variant={reviewAction === 'rejected' ? 'danger' : 'primary'}
            onClick={handleReview}
            disabled={reviewSaving}
          >
            {reviewSaving ? '...' : reviewAction === 'approved' ? 'تایید' : 'رد'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
