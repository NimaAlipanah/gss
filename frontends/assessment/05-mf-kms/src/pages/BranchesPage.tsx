import { useMemo, useState } from "react";
import {
  Box, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, TextField, Typography,
} from "@mui/material";
import { Button } from "@integrated-systems/shared-ui";
import { API } from "../config/apiEndpoints";
import { apiPost, useApi } from "../hooks/useApi";
import { LoadingSpinner, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { PageHeader } from "../components/PageHeader";
import { KnowledgeCaseCard } from "../components/KnowledgeCaseCard";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import {
  BG_SUBTLE, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD, TEXT_PRIMARY,
} from "../theme/kmsColors";

type Branch = { id: string; name: string; parent_id?: string | null; status?: string };

function nestDepth(items: Branch[], id: string, seen = new Set<string>()): number {
  if (seen.has(id)) return 0;
  seen.add(id);
  const b = items.find((x) => x.id === id);
  if (!b?.parent_id) return 0;
  return 1 + nestDepth(items, b.parent_id, seen);
}

export function BranchesPage() {
  const tree = useApi<{ items: Branch[] }>(API.branches);
  const pending = useApi<{ items: Branch[] }>(API.branchesPending);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const active = useMemo(
    () => (tree.data?.items || []).filter((b) => b.status !== "proposed"),
    [tree.data],
  );
  const waiting = pending.data?.items || (tree.data?.items || []).filter((b) => b.status === "proposed");

  const sortedTree = useMemo(() => {
    return [...active].sort((a, b) => {
      const da = nestDepth(active, a.id);
      const db = nestDepth(active, b.id);
      if (da !== db) return da - db;
      return a.name.localeCompare(b.name, "fa");
    });
  }, [active]);

  if (tree.loading || pending.loading) return <LoadingSpinner />;
  if (tree.error) return <ErrorBlock message={tree.error} onRetry={tree.reload} />;

  const doReject = async () => {
    if (!rejectId || !rejectReason.trim()) return;
    await apiPost(`/api/v1/kms/branches/${rejectId}/reject`, { reason: rejectReason });
    setRejectId(null);
    setRejectReason("");
    tree.reload();
    pending.reload();
  };

  return (
    <>
      <PageHeader title="درخت دانش" subtitle="صف پیشنهاد شاخه اولویت دارد؛ درخت فعال در ادامه" />

      <Box
        sx={{
          bgcolor: BG_SURFACE,
          borderRadius: 2,
          px: 2,
          py: 1.25,
          mb: 2,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
        }}
      >
        <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY }}>
          صف پیشنهاد شاخه
        </Typography>
        <Typography variant="caption" color="text.secondary">
          تأیید یا رد پیشنهادهای در انتظار
        </Typography>
      </Box>

      {pending.error && <ErrorBlock message={pending.error} onRetry={pending.reload} />}
      {!waiting.length ? (
        <EmptyBlock message="شاخه پیشنهادی در انتظار نیست." helper="پیشنهادهای جدید پس از ثبت دانش اینجا ظاهر می‌شوند." />
      ) : (
        <Stack spacing={1.5} mb={4}>
          {waiting.map((b) => (
            <KnowledgeCaseCard
              key={b.id}
              id={b.id}
              title={b.name}
              status={b.status === "proposed" ? "PENDING_BRANCH" : b.status}
              meta={[
                { label: "والد پیشنهادی", value: b.parent_id || "ریشه" },
              ]}
              primaryAction={
                <Stack direction="row" spacing={1}>
                  <RequireComponentAccess componentAccess={access("branches", "approve")}>
                    <Button
                      variant="primary"
                      size="small"
                      onClick={async () => {
                        await apiPost(`/api/v1/kms/branches/${b.id}/approve`, {});
                        tree.reload();
                        pending.reload();
                      }}
                    >
                      تأیید
                    </Button>
                  </RequireComponentAccess>
                  <RequireComponentAccess componentAccess={access("branches", "reject")}>
                    <Button variant="danger" size="small" onClick={() => { setRejectId(b.id); setRejectReason(""); }}>
                      رد
                    </Button>
                  </RequireComponentAccess>
                </Stack>
              }
            />
          ))}
        </Stack>
      )}

      <Typography variant="h6" mb={1} fontWeight={700} sx={{ color: TEXT_PRIMARY }}>
        درخت فعال
      </Typography>
      {!sortedTree.length ? (
        <EmptyBlock message="شاخه‌ای در درخت ثبت نشده است." />
      ) : (
        <Stack spacing={1}>
          {sortedTree.map((b) => {
            const depth = nestDepth(active, b.id);
            return (
              <Paper
                key={b.id}
                elevation={0}
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  mr: depth * 2,
                  border: `1px solid ${BORDER_HAIRLINE}`,
                  borderInlineStart: depth > 0 ? `3px solid ${BRAND_PRIMARY}` : undefined,
                  bgcolor: depth === 0 ? BG_SUBTLE : BG_SURFACE,
                  boxShadow: depth === 0 ? SHADOW_CARD : undefined,
                }}
              >
                <Typography fontWeight={700}>{b.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {b.parent_id ? `زیرشاخهٔ ${b.parent_id}` : "ریشه"}
                </Typography>
              </Paper>
            );
          })}
        </Stack>
      )}

      <Dialog open={!!rejectId} onClose={() => setRejectId(null)}>
        <DialogTitle>تأیید رد شاخه</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            minRows={2}
            label="علت رد"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            sx={{ mt: 1 }}
            required
          />
        </DialogContent>
        <DialogActions>
          <Button variant="secondary" onClick={() => setRejectId(null)}>انصراف</Button>
          <Button variant="danger" disabled={!rejectReason.trim()} onClick={doReject}>رد</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
