import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import type { SxProps, Theme } from '@mui/material/styles';
import { useTheme } from '@mui/material/styles';
import { Box, CardActionArea, Link as MuiLink, Paper } from '@mui/material';
import { Accordion, AccordionItem } from '../../../Accordion';
import { Card, CardContent } from '../../../Card';
import { usePresentationValues } from '../../context/PresentationValuesContext';
import { usePresentationLinkBase } from '../../context/PresentationLinkBaseContext';
import { resolvePresentationHref, resolvePresentationRouterTo } from '../../resolvePresentationHref';
import { DefaultChildLayout } from './DefaultChildLayout';
import { TabBlock } from './TabBlock';
import type { PresentationNode } from '../../presentationTypes';
import { getNodeValue, getOrderedPresentationChildren } from './valueHelpers';
import type { PresentationNodeRenderProps } from './types';
import { adaptPresentationNodeStyle } from '../../presentationStyleTheme';

function toAdaptedPresentationSx(nodeStyle: Record<string, unknown> | undefined, theme: Theme): SxProps<Theme> | undefined {
  if (!nodeStyle || typeof nodeStyle !== 'object') return undefined;
  return adaptPresentationNodeStyle(nodeStyle, theme.palette) as SxProps<Theme>;
}

function mergeCardSx(base: SxProps<Theme>, extra: SxProps<Theme> | undefined): SxProps<Theme> {
  return extra != null ? ([base, extra] as SxProps<Theme>) : base;
}

/** دیتای زنده اگر برای این `id` فیلد `href` داشت اولویت دارد؛ وگرنه از `href` استاتیک روی نود اسپک استفاده می‌شود. */
function resolveCardHref(node: PresentationNode, values: Record<string, unknown>): string | undefined {
  const raw = getNodeValue(node, values);
  if (raw && typeof raw === 'object' && 'href' in raw) {
    const v = (raw as { href: unknown }).href;
    if (v == null) return undefined;
    const h = String(v).trim();
    if (h === '' || h === '#') return undefined;
    return h;
  }
  const staticHref = typeof node.href === 'string' ? node.href.trim() : '';
  if (staticHref !== '' && staticHref !== '#') return staticHref;
  return undefined;
}

/** دیتای زنده اگر برای این `id` فیلد `navigateTo` داشت اولویت دارد؛ وگرنه از `navigateTo` استاتیک روی نود اسپک استفاده می‌شود. */
function resolveCardNavigateTo(node: PresentationNode, values: Record<string, unknown>): string | undefined {
  const raw = getNodeValue(node, values);
  if (raw && typeof raw === 'object' && 'navigateTo' in raw) {
    const v = (raw as { navigateTo: unknown }).navigateTo;
    if (v == null) return undefined;
    const t = String(v).trim();
    if (t === '' || t === '#') return undefined;
    return t;
  }
  const staticNav = typeof node.navigateTo === 'string' ? node.navigateTo.trim() : '';
  if (staticNav !== '' && staticNav !== '#') return staticNav;
  return undefined;
}

function CardStructuralBlock(props: PresentationNodeRenderProps) {
  const { node } = props;
  const theme = useTheme();
  const { values } = usePresentationValues();
  const linkBase = usePresentationLinkBase();
  const styleSx = toAdaptedPresentationSx(node.style as Record<string, unknown> | undefined, theme);
  const rawNavigateTo = resolveCardNavigateTo(node, values);
  const resolvedNavigateTo = rawNavigateTo ? resolvePresentationRouterTo(rawNavigateTo, linkBase) : undefined;
  const rawHref = resolveCardHref(node, values);
  const href = rawHref ? resolvePresentationHref(rawHref, linkBase) : undefined;
  const hasNavigateTo = typeof resolvedNavigateTo === 'string' && resolvedNavigateTo !== '';
  const hasHref = typeof href === 'string' && href !== '';
  const cardUseRouter =
    hasNavigateTo ||
    (hasHref &&
      !/^https?:\/\//i.test(href) &&
      !href.startsWith('mailto:') &&
      href.startsWith('/'));
  const cardLinkTarget = hasNavigateTo ? resolvedNavigateTo : href;

  const cardContentSx: SxProps<Theme> = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    boxSizing: 'border-box',
    width: '100%',
  };

  const inner = (
    <CardContent sx={cardContentSx}>
      <DefaultChildLayout {...props} />
    </CardContent>
  );

  return (
    <Card
      sx={mergeCardSx(
        {
          width: '100%',
          boxSizing: 'border-box',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
        },
        styleSx,
      )}
    >
      {cardLinkTarget ? (
        <CardActionArea
          component={cardUseRouter ? RouterLink : MuiLink}
          {...(cardUseRouter ? { to: cardLinkTarget } : { href: cardLinkTarget })}
          underline="none"
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            justifyContent: 'center',
            minHeight: 0,
            color: 'inherit',
          }}
        >
          {inner}
        </CardActionArea>
      ) : (
        inner
      )}
    </Card>
  );
}

function PanelStructuralBlock(props: PresentationNodeRenderProps) {
  const theme = useTheme();
  const styleSx = toAdaptedPresentationSx(props.node.style as Record<string, unknown> | undefined, theme);
  return (
    <Paper
      variant="outlined"
      sx={mergeCardSx({ p: 2, width: '100%', boxSizing: 'border-box' }, styleSx)}
    >
      <DefaultChildLayout {...props} />
    </Paper>
  );
}

export function renderStructuralBlock(props: PresentationNodeRenderProps): ReactNode | null {
  const { node, renderChild } = props;

  switch (node.type) {
    case 'card':
      return <CardStructuralBlock {...props} />;

    case 'panel':
      return <PanelStructuralBlock {...props} />;

    case 'tab':
      return <TabBlock {...props} />;

    case 'accordion': {
      const accordionChildren = getOrderedPresentationChildren(node);
      if (accordionChildren.length === 0) {
        return null;
      }
      return (
        <Accordion allowMultiple>
          {accordionChildren.map((c) => (
            <AccordionItem key={c.id} id={c.id} title={c.id}>
              {renderChild(c)}
            </AccordionItem>
          ))}
        </Accordion>
      );
    }

    case 'drawer':
      return (
        <Box
          sx={{
            border: '1px dashed',
            borderColor: 'divider',
            borderRadius: 1,
            p: 2,
            color: 'text.secondary',
            typography: 'caption',
          }}
        >
          drawer — وضعیت باز/بسته در اسپک فعلی تعریف نشده؛ زیرمجموعه‌ها:
          <DefaultChildLayout {...props} />
        </Box>
      );

    case 'modal':
      return (
        <Box
          sx={{
            border: '1px dashed',
            borderColor: 'warning.main',
            borderRadius: 1,
            p: 2,
            color: 'text.secondary',
            typography: 'caption',
          }}
        >
          modal — نیاز به کنترل نمایش دارد؛ محتوا:
          <DefaultChildLayout {...props} />
        </Box>
      );

    default:
      return null;
  }
}
