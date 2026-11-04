import { useEffect, useState, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { Box, Button, Chip, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import {
  internshipLaunchPhasingOverviewGuideFa,
  type InternshipLaunchPhasingGuideItem,
  type InternshipLaunchPhasingGuideSection,
} from '../../utils/internshipRouteLabels';

const HELP_ICON_SX = {
  width: 28,
  height: 28,
  border: 1,
  borderColor: 'info.light',
  bgcolor: 'info.50',
  color: 'info.main',
  '&:hover': { bgcolor: 'info.100', borderColor: 'info.main' },
} as const;

const KIND_LABEL: Record<InternshipLaunchPhasingGuideItem['kind'], string> = {
  menu: 'منو',
  subpage: 'زیرصفحه',
  hidden: 'خارج منو',
};

function stopEventBubble(e: SyntheticEvent) {
  e.preventDefault();
  e.stopPropagation();
}

function useLegacyModalLock(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);
}

function LegacyOverlayDialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useLegacyModalLock(open, onClose);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={stopEventBubble}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl overflow-hidden shadow-2xl border border-[var(--border)] w-full mx-auto max-w-5xl max-h-[92vh] max-h-[92dvh] flex flex-col slide-up"
        onMouseDown={stopEventBubble}
        onClick={stopEventBubble}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap px-4 md:px-6 py-3.5 border-b border-[var(--border)] bg-slate-50/70 rounded-t-2xl shrink-0">
          <h2 className="font-bold text-slate-900 text-base md:text-lg">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center"
            aria-label="بستن"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="px-4 md:px-6 py-4 md:py-5 overflow-y-auto flex-1 min-h-0">{children}</div>
        <div className="px-4 md:px-6 py-3.5 border-t border-[var(--border)] flex flex-wrap justify-end gap-2.5 bg-slate-50/60 rounded-b-2xl shrink-0">
          <Button variant="outlined" onClick={onClose}>
            بستن
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function GuideItemRow({ item }: { item: InternshipLaunchPhasingGuideItem }) {
  return (
    <Box sx={{ py: 0.75, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
      <Stack direction="row" flexWrap="wrap" gap={0.75} alignItems="center" sx={{ mb: 0.35 }}>
        <Typography variant="body2" fontWeight={700}>
          {item.label}
        </Typography>
        <Chip
          size="small"
          label={KIND_LABEL[item.kind]}
          variant="outlined"
          color={item.kind === 'subpage' ? 'warning' : item.kind === 'menu' ? 'primary' : 'default'}
        />
        <Typography variant="caption" color="text.disabled" dir="ltr" sx={{ ml: 'auto' }}>
          {item.routeKey}
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.75, textAlign: 'justify' }}>
        {item.detail}
      </Typography>
    </Box>
  );
}

function GuideSectionBlock({ section }: { section: InternshipLaunchPhasingGuideSection }) {
  return (
    <Box>
      <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
        {section.title}
      </Typography>
      {section.intro ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1, lineHeight: 1.75, textAlign: 'justify' }}>
          {section.intro}
        </Typography>
      ) : null}
      {section.bullets?.length ? (
        <List dense disablePadding sx={{ listStyle: 'disc', pl: 2.5, mb: section.items?.length ? 1.5 : 0 }}>
          {section.bullets.map((item) => (
            <ListItem key={item} disablePadding sx={{ display: 'list-item', py: 0.25 }}>
              <ListItemText
                primary={item}
                primaryTypographyProps={{ variant: 'body2', sx: { lineHeight: 1.75, textAlign: 'justify' } }}
              />
            </ListItem>
          ))}
        </List>
      ) : null}
      {section.items?.length ? (
        <Box sx={{ bgcolor: 'grey.50', border: 1, borderColor: 'divider', borderRadius: 1.5, px: 1.5, py: 0.5 }}>
          {section.items.map((item) => (
            <GuideItemRow key={item.routeKey} item={item} />
          ))}
        </Box>
      ) : null}
    </Box>
  );
}

function LaunchHelpIconButton({ ariaLabel, onClick }: { ariaLabel: string; onClick: () => void }) {
  return (
    <Box
      component="span"
      onClick={stopEventBubble}
      onMouseDown={stopEventBubble}
      sx={{ display: 'inline-flex', verticalAlign: 'middle', flexShrink: 0 }}
    >
      <Box
        component="button"
        type="button"
        aria-label={ariaLabel}
        onClick={(e: MouseEvent<HTMLButtonElement>) => {
          stopEventBubble(e);
          onClick();
        }}
        onMouseDown={stopEventBubble}
        sx={{
          ...HELP_ICON_SX,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '50%',
          cursor: 'pointer',
          p: 0,
        }}
      >
        <HelpOutlineIcon sx={{ fontSize: 17 }} />
      </Box>
    </Box>
  );
}

/** یک راهنمای جامع برای همهٔ بخش‌های فاز لانچ */
export function InternshipLaunchPhasingHelpButton() {
  const [open, setOpen] = useState(false);
  const guide = internshipLaunchPhasingOverviewGuideFa();

  return (
    <>
      <LaunchHelpIconButton
        ariaLabel="راهنمای جامع فازبندی راه‌اندازی تدریجی"
        onClick={() => setOpen(true)}
      />
      <LegacyOverlayDialog open={open} onClose={() => setOpen(false)} title={guide.title}>
        <Stack spacing={2.5}>
          <Typography variant="body2" sx={{ lineHeight: 1.85, textAlign: 'justify' }}>
            {guide.summary}
          </Typography>
          {guide.sections.map((section) => (
            <GuideSectionBlock key={section.title} section={section} />
          ))}
        </Stack>
      </LegacyOverlayDialog>
    </>
  );
}
