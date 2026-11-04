import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import { Box, Divider as MuiDivider, Link as MuiLink, Typography } from '@mui/material';
import DOMPurify from 'dompurify';
import { Icon } from '../../../Icon';
import { usePresentationValues } from '../../context/PresentationValuesContext';
import { usePresentationLinkBase } from '../../context/PresentationLinkBaseContext';
import { resolvePresentationHref, resolvePresentationRouterTo } from '../../resolvePresentationHref';
import { getNodeValue } from './valueHelpers';
import type { PresentationNodeRenderProps } from './types';
import type { PresentationNode } from '../../presentationTypes';
import { adaptPresentationNodeStyle } from '../../presentationStyleTheme';
import { substitutePresentationPlaceholders } from '../../expandPresentationTemplate';

function formatPrimitive(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 0);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function resolveTypographyText(
  node: PresentationNode,
  raw: unknown,
  values: Record<string, unknown>,
): string {
  const base =
    raw !== undefined && raw !== null ? formatPrimitive(raw) : typeof node.content === 'string' ? node.content : '';
  const out = substitutePresentationPlaceholders(base, values);
  return typeof out === 'string' ? out : String(out ?? '');
}

export function TypographyBlock({ node }: { node: PresentationNode }) {
  const theme = useTheme();
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const text = resolveTypographyText(node, raw, values);
  const profile = node.settings?.sanitizeProfile ?? 'strict';

  const titleSx =
    node.style && typeof node.style === 'object'
      ? adaptPresentationNodeStyle(node.style as Record<string, unknown>, theme.palette)
      : undefined;

  if (profile === 'rich') {
    return (
      <Box component="div" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        <Typography
          component="div"
          variant="body1"
          sx={{ '& p': { m: 0 }, ...titleSx }}
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(text) }}
        />
      </Box>
    );
  }

  return (
    <Box component="div" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
      <Typography variant="body1" component="div" sx={{ whiteSpace: 'pre-wrap', ...titleSx }}>
        {text}
      </Typography>
    </Box>
  );
}

export function ImageBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  let src = '';
  let alt = node.id;
  if (typeof raw === 'string') {
    src = raw;
  } else if (raw && typeof raw === 'object' && 'src' in raw) {
    src = String((raw as { src?: unknown }).src ?? '');
    if ('alt' in raw) alt = String((raw as { alt?: unknown }).alt ?? alt);
  }
  if (!src) {
    return (
      <Typography variant="caption" color="text.secondary">
        image: بدون آدرس (مقدار برای <code>{node.id}</code>)
      </Typography>
    );
  }
  return (
    <Box
      component="img"
      src={src}
      alt={alt}
      sx={{ maxWidth: '100%', height: 'auto', borderRadius: 1 }}
    />
  );
}

export function MediaBlock({
  node,
  kind,
}: {
  node: PresentationNode;
  kind: 'video' | 'audio';
}) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const src = typeof raw === 'string' ? raw : raw && typeof raw === 'object' && 'src' in raw ? String((raw as { src: unknown }).src) : '';
  if (!src) {
    return (
      <Typography variant="caption" color="text.secondary">
        {kind}: بدون منبع
      </Typography>
    );
  }
  if (kind === 'video') {
    return (
      <Box component="video" src={src} controls sx={{ maxWidth: '100%', borderRadius: 1 }} />
    );
  }
  return <Box component="audio" src={src} controls sx={{ width: '100%' }} />;
}

function parseFontSizeFromStyle(st: Record<string, unknown>): number {
  const raw = st.fontSize ?? st.size;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : 28;
  }
  return 28;
}

/** استاتیک: `node.name` و `node.style` (fontSize/size، color). زنده: رشته یا `{ name, size, color }` — فیلدهای زنده روی استاتیک override می‌شوند. */
function resolveIconProps(node: PresentationNode, raw: unknown): { name: string; fontSize: number; color?: string } | null {
  const st = node.style && typeof node.style === 'object' ? (node.style as Record<string, unknown>) : {};
  const staticName = typeof node.name === 'string' ? node.name.trim() : '';
  let fontSize = parseFontSizeFromStyle(st);
  let color = typeof st.color === 'string' ? st.color : undefined;

  if (raw === undefined || raw === null) {
    return staticName ? { name: staticName, fontSize, color } : null;
  }

  if (typeof raw === 'string') {
    const n = raw.trim();
    const name = n || staticName;
    return name ? { name, fontSize, color } : null;
  }

  if (raw && typeof raw === 'object') {
    const o = raw as { name?: unknown; size?: unknown; color?: unknown };
    const liveName = o.name != null ? String(o.name).trim() : '';
    const name = liveName || staticName;
    if (!name) return null;
    if (o.size != null) fontSize = Number(o.size) || fontSize;
    if (o.color != null) color = String(o.color);
    return { name, fontSize, color };
  }

  return staticName ? { name: staticName, fontSize, color } : null;
}

export function IconBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const resolved = resolveIconProps(node, raw);
  if (!resolved) {
    return (
      <Typography variant="caption" color="text.secondary">
        icon: نام آیکون برای <code>{node.id}</code> نیست
      </Typography>
    );
  }
  return <Icon name={resolved.name} fontSize={resolved.fontSize} color={resolved.color} />;
}

export function LinkBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const linkBase = usePresentationLinkBase();
  const raw = getNodeValue(node, values);
  let hrefRaw = '';
  let navigateToRaw = '';
  let label: React.ReactNode = node.id;
  let color: string | undefined;
  const staticHref = typeof node.href === 'string' ? node.href.trim() : '';
  const staticNavigateTo = typeof node.navigateTo === 'string' ? node.navigateTo.trim() : '';

  if (typeof raw === 'string') {
    hrefRaw = raw;
    label = raw;
  } else if (raw && typeof raw === 'object') {
    const o = raw as { href?: unknown; navigateTo?: unknown; label?: unknown; color?: unknown };
    if (o.href != null) hrefRaw = String(o.href);
    if (o.navigateTo != null) navigateToRaw = String(o.navigateTo);
    if (o.label != null) label = String(o.label);
    if (o.color != null) color = String(o.color);
  }
  if (!hrefRaw.trim() && staticHref) hrefRaw = staticHref;
  if (!navigateToRaw.trim() && staticNavigateTo) navigateToRaw = staticNavigateTo;

  const resolvedNavigateTo = navigateToRaw.trim()
    ? resolvePresentationRouterTo(navigateToRaw.trim(), linkBase)
    : '';
  const resolvedHref = hrefRaw.trim()
    ? resolvePresentationHref(hrefRaw.trim(), linkBase)
    : resolvePresentationHref('#', linkBase);

  const useExplicitRouter = resolvedNavigateTo !== '';
  const useRouter =
    useExplicitRouter ||
    (typeof resolvedHref === 'string' &&
      !/^https?:\/\//i.test(resolvedHref) &&
      !resolvedHref.startsWith('mailto:') &&
      resolvedHref.startsWith('/'));

  const linkTarget = useExplicitRouter ? resolvedNavigateTo : resolvedHref;

  const linkSx =
    color != null
      ? {
          color,
          fontWeight: 600,
          textAlign: 'center',
          textDecoration: 'none',
          typography: 'body2',
          '&:hover': { textDecoration: 'none', opacity: 0.88 },
        }
      : undefined;

  return (
    <MuiLink
      component={useRouter ? RouterLink : 'a'}
      {...(useRouter ? { to: linkTarget } : { href: linkTarget })}
      underline={color != null ? 'none' : 'hover'}
      sx={linkSx}
    >
      {label}
    </MuiLink>
  );
}

export function DividerBlock() {
  return <MuiDivider sx={{ my: 1 }} />;
}

export function SpacerBlock({ node }: { node: PresentationNode }) {
  const h = (node.style?.height as number | string | undefined) ?? 16;
  return <Box sx={{ height: h, minHeight: h, flexShrink: 0 }} aria-hidden />;
}

export function renderContentBlock(props: PresentationNodeRenderProps): ReactNode | null {
  const { node } = props;

  switch (node.type) {
    case 'typography':
      return <TypographyBlock node={node} />;
    case 'image':
      return <ImageBlock node={node} />;
    case 'video':
      return <MediaBlock node={node} kind="video" />;
    case 'audio':
      return <MediaBlock node={node} kind="audio" />;
    case 'icon':
      return <IconBlock node={node} />;
    case 'link':
      return <LinkBlock node={node} />;
    case 'divider':
      return <DividerBlock />;
    case 'spacer':
      return <SpacerBlock node={node} />;
    default:
      return null;
  }
}
