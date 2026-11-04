import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, Collapse, Stack } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Button } from '../../../Button';
import { Icon } from '../../../Icon';
import { usePresentationLinkBase } from '../../context/PresentationLinkBaseContext';
import { usePresentationValues } from '../../context/PresentationValuesContext';
import { resolvePresentationRouterTo } from '../../resolvePresentationHref';
import { getNodeValue } from './valueHelpers';
import type { PresentationNode } from '../../presentationTypes';

type ShellSidebarNavSectionValue = {
  id: string;
  title: string;
  icon?: string;
  color?: 'primary' | 'success' | 'warning' | 'info' | 'secondary';
  items?: Array<{
    path: string;
    title: string;
    icon?: string;
  }>;
};

function sectionPalette(color: ShellSidebarNavSectionValue['color']) {
  const key = color ?? 'primary';
  return {
    headerBg: 'action.hover',
    headerBorder: `${key}.light`,
    headerText: `${key}.main`,
    activeBg: `${key}.main`,
    activeText: `${key}.contrastText`,
  } as const;
}

function normalizeSections(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  const out: Array<{
    id: string;
    title: string;
    icon?: string;
    color: NonNullable<ShellSidebarNavSectionValue['color']>;
    items: Array<{ path: string; title: string; icon?: string }>;
  }> = [];

  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const s = row as ShellSidebarNavSectionValue;
    const id = typeof s.id === 'string' ? s.id.trim() : '';
    const title = typeof s.title === 'string' ? s.title.trim() : '';
    if (!id || !title) continue;

    const items = Array.isArray(s.items)
      ? s.items
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const path = typeof item.path === 'string' ? item.path.trim() : '';
            const label = typeof item.title === 'string' ? item.title.trim() : '';
            if (!path || !label) return null;
            const icon = typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : undefined;
            return icon ? { path, title: label, icon } : { path, title: label };
          })
          .filter((x): x is { path: string; title: string; icon?: string } => x != null)
      : [];

    if (items.length === 0) continue;

    out.push({
      id,
      title,
      icon: typeof s.icon === 'string' && s.icon.trim() ? s.icon.trim() : undefined,
      color:
        s.color === 'success' ||
        s.color === 'warning' ||
        s.color === 'info' ||
        s.color === 'secondary'
          ? s.color
          : 'primary',
      items,
    });
  }

  return out;
}

function isPathActive(pathname: string, itemPath: string, linkBase: string): boolean {
  const to = resolvePresentationRouterTo(itemPath, linkBase);
  if (to === '/') return pathname === '/';
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function ShellSidebarNavBlock({ node }: { node: PresentationNode }) {
  const theme = useTheme();
  const location = useLocation();
  const linkBase = usePresentationLinkBase();
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const sections = useMemo(() => normalizeSections(raw), [raw]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setExpanded((prev) => {
      const next = { ...prev };
      for (const section of sections) {
        const hasActive = section.items.some((item) => isPathActive(location.pathname, item.path, linkBase));
        if (hasActive) next[section.id] = true;
        else if (next[section.id] === undefined) next[section.id] = true;
      }
      return next;
    });
  }, [sections, location.pathname, linkBase]);

  if (sections.length === 0) {
    return null;
  }

  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      {sections.map((section) => {
        const pal = sectionPalette(section.color);
        const isOpen = expanded[section.id] !== false;
        const colorKey = section.color;
        return (
          <Box key={section.id} sx={{ width: '100%' }}>
            <Box
              component="button"
              type="button"
              onClick={() => setExpanded((p) => ({ ...p, [section.id]: !isOpen }))}
              sx={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                p: 1.5,
                border: 1,
                borderColor: pal.headerBorder,
                borderRadius: 1,
                bgcolor: pal.headerBg,
                cursor: 'pointer',
                textAlign: 'right',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                {section.icon ? (
                  <Icon name={section.icon} fontSize={20} color={theme.palette[colorKey].main} />
                ) : null}
                <Box component="span" sx={{ fontWeight: 600, fontSize: '0.95rem', color: pal.headerText }}>
                  {section.title}
                </Box>
              </Box>
              <Icon name={isOpen ? 'expand_less' : 'expand_more'} fontSize={20} color={theme.palette[colorKey].main} />
            </Box>
            <Collapse in={isOpen}>
              <Stack spacing={0.5} sx={{ pt: 0.5, pr: 1 }}>
                {section.items.map((item) => {
                  const to = resolvePresentationRouterTo(item.path, linkBase);
                  const active = isPathActive(location.pathname, item.path, linkBase);
                  return (
                    <Button
                      key={`${section.id}-${item.path}`}
                      variant="secondary"
                      component={RouterLink}
                      to={to}
                      icon={item.icon}
                      sx={{
                        width: '100%',
                        justifyContent: 'flex-start',
                        textAlign: 'right',
                        gap: 1.5,
                        py: 1.25,
                        px: 1.5,
                        borderRadius: 1,
                        textTransform: 'none',
                        fontWeight: 500,
                        fontSize: '0.875rem',
                        bgcolor: active ? pal.activeBg : 'background.default',
                        color: active ? pal.activeText : 'text.primary',
                        border: 'none',
                        boxShadow: active ? 1 : 'none',
                        '&:hover': {
                          bgcolor: active ? pal.activeBg : 'action.hover',
                        },
                      }}
                    >
                      {item.title}
                    </Button>
                  );
                })}
              </Stack>
            </Collapse>
          </Box>
        );
      })}
    </Stack>
  );
}
