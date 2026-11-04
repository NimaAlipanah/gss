import {
  Children,
  Fragment,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import type {
  SpecPresentationViewProps,
  PresentationNodeViewProps,
  PresentationNodeRenderProps,
  PresentationNode,
  PresentationLayout,
  PresentationLayoutBoxProps,
  ChartSeriesSpec,
  Theme,
  SxProps,
  DateFieldProps,
} from '../../types';

import {
  PresentationSpecDirProvider,
  PresentationLinkBaseProvider,
  PresentationTemplatesProvider,
  PresentationButtonFormSubmitProvider,
  PresentationActionProvider,
  PresentationValuesProvider,
  usePresentationSpecDir,
  usePresentationTemplates,
  usePresentationValues,
  usePresentationLinkBase,
  usePresentationButtonFormSubmit,
  usePresentationAction,
  expandPresentationTemplateInstance,
  applyPresentationNodeStateVariants,
  isPresentationNodeVisible,
  getNodeValue,
  resolvePresentationHref,
  resolvePresentationRouterTo,
  adaptPresentationNodeStyle,
  resolveTypographyText,
  resolveIconProps,
  resolveButtonLabelHref,
  resolveButtonIcon,
  buttonNodeStyleSx,
  parseSubmitServices,
  getOrderedPresentationChildren,
  isRecordArray,
  inferPresentationChartKind,
  numericSeriesKeysFromSampleRow,
  toAdaptedPresentationSx,
  cardPresentationStyleSx,
  resolveCardHref,
  resolveCardNavigateTo,
  mergeCardSx,
  resolvePresentationNodeStyle,
  resolveLayoutGap,
  horizontalStackChildSx,
  getLayoutChildFlexById,
  formatPersianDatetimeCard,
  resolveShellRoleSwitcherItemsForView,
  useShellProductRoles,
  SHELL_PARENT_ROLE_PICK,
  type ShellRoleSwitcherItem,
} from '../../helpers';

import {
  substitutePresentationPlaceholders,
  buildThemeTemplateData,
  resolvePresentationPlaceholderTree,
} from '../../helpers/SpecPresentationView/expandPresentationTemplate';
import { buildStackedBarRenderSegments } from '../../helpers/SpecPresentationView/stackedBarSegments';
import { getNestedValue } from '../../helpers/DynamicFormRenderer/validation';

import { formatRoleLabel } from '../../helpers/auth/userMenu';
import { useOptionalAuth } from '../../helpers/auth/authGuard';
import { useUserMenuShellOptional } from '../../helpers/UserMenuShellContext';

const PresentationViewVariantContext = createContext<'default' | 'menu'>('default');

type ProvinceMapPresentationOptions = {
  fetchAnalytics?: (params: {
    from?: string;
    to?: string;
    bucket?: string;
  }) => Promise<Array<Record<string, unknown>> | null>;
  filterFrom?: string;
  filterTo?: string;
};

const ProvinceMapOptionsContext = createContext<ProvinceMapPresentationOptions>({});

function useProvinceMapOptions(): ProvinceMapPresentationOptions {
  return useContext(ProvinceMapOptionsContext);
}

type TerritoryTreePresentationOptions = {
  fetchTerritorySchools?: (params: {
    territoryRegionPath: string;
    page?: number;
    pageSize?: number;
    filterParams?: Record<string, string>;
  }) => Promise<{
    items: Array<Record<string, unknown>>;
    total: number;
    page: number;
    pageSize: number;
  }>;
  fetchCapacitySchools?: (params: {
    academicYearId: string;
    provincePath: string;
    regionPath: string;
    page?: number;
    pageSize?: number;
  }) => Promise<{
    items: Array<Record<string, unknown>>;
    total: number;
    page: number;
    pageSize: number;
  }>;
  statusLabels?: Record<string, string>;
  labels?: Record<string, unknown>;
};

const TerritoryTreeOptionsContext = createContext<TerritoryTreePresentationOptions>({});

function useTerritoryTreeOptions(): TerritoryTreePresentationOptions {
  return useContext(TerritoryTreeOptionsContext);
}

export type SpecPresentationViewFactoryDeps = {
  BaseBox: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
  BasePaper: React.ComponentType<any>;
  BaseDivider: React.ComponentType<any>;
  BaseLink: React.ComponentType<any>;
  BaseList: React.ComponentType<any>;
  BaseListItem: React.ComponentType<any>;
  BaseListItemText: React.ComponentType<any>;
  BaseChip: React.ComponentType<any>;
  BaseTab: React.ComponentType<any>;
  BaseTabs: React.ComponentType<any>;
  BaseCardActionArea: React.ComponentType<any>;
  useTheme: () => Theme;
  DOMPurify: { sanitize: (input: string, config?: any) => any };
  RouterLink: React.ComponentType<any>;
  Icon: React.ComponentType<any>;
  Stepper: React.ComponentType<any>;
  DataGrid: React.ComponentType<any>;
  Table: React.ComponentType<any>;
  TableHeaderCell: React.ComponentType<any>;
  TableRow: React.ComponentType<any>;
  TableCell: React.ComponentType<any>;
  TableCellBold: React.ComponentType<any>;
  Button: React.ComponentType<any>;
  Chart: React.ComponentType<any>;
  Accordion: React.ComponentType<any>;
  AccordionItem: React.ComponentType<any>;
  Card: React.ComponentType<any>;
  CardContent: React.ComponentType<any>;
  /** برای نودهای `shell-user-menu-*` داخل منوی کاربر */
  BaseMenuItem?: React.ComponentType<any>;
  /** برای `shell-role-switcher` — همان الگوی PreRegRoleSwitcher */
  BaseFormControl?: React.ComponentType<any>;
  BaseSelect?: React.ComponentType<any>;
  BaseListItemIcon?: React.ComponentType<any>;
  BaseListSubheader?: React.ComponentType<any>;
  LogoutIcon?: React.ComponentType<any>;
  CheckIcon?: React.ComponentType<any>;
  /** برای `shell-sidebar-nav`: مسیر فعلی SPA */
  useRouterLocation?: () => { pathname: string };
  /** انیمیشن باز/بسته بخش‌های منو */
  Collapse?: React.ComponentType<{ in: boolean; children?: ReactNode }>;
  /** برای `button-form` با فیلد `jalali-date` */
  DateField?: React.ComponentType<DateFieldProps>;
  BaseIconButton?: React.ComponentType<any>;
  /** برای `type: progress` */
  Progress?: React.ComponentType<{ value?: number; variant?: 'linear' | 'circular'; size?: 'sm' | 'md' | 'lg' }>;
  /** برای `type: province-map` */
  ProvinceMap?: React.ComponentType<{
    metrics: Array<Record<string, unknown>>;
    fetchAnalytics?: (params: {
      from?: string;
      to?: string;
      bucket?: string;
    }) => Promise<Array<Record<string, unknown>> | null>;
    filterFrom?: string;
    filterTo?: string;
  }>;
  /** برای `type: territory-tree` — درخت استان/منطقه/مدرسه */
  TerritoryTree?: React.ComponentType<{
    tree: Array<Record<string, unknown>>;
    mode?: 'cases' | 'capacity';
    filterParams?: Record<string, string>;
    statusLabels?: Record<string, string>;
    fetchTerritorySchools?: TerritoryTreePresentationOptions['fetchTerritorySchools'];
    fetchCapacitySchools?: TerritoryTreePresentationOptions['fetchCapacitySchools'];
    academicYearId?: string;
    lazySchools?: boolean;
    labels?: Record<string, unknown>;
    emptyTitle?: string;
    emptyDescription?: string;
  }>;
};

export function SpecPresentationViewFactory(deps: SpecPresentationViewFactoryDeps) {
  const {
    BaseBox: Box,
    BaseTypography: Typography,
    BasePaper: Paper,
    BaseDivider: MuiDivider,
    BaseLink: MuiLink,
    BaseList: List,
    BaseListItem: ListItem,
    BaseListItemText: ListItemText,
    BaseChip: Chip,
    BaseTab: MuiTab,
    BaseTabs: MuiTabs,
    BaseCardActionArea: CardActionArea,
    useTheme,
    DOMPurify,
    RouterLink,
    Icon,
    Stepper,
    DataGrid,
    Table,
    TableHeaderCell,
    TableRow,
    TableCell,
    TableCellBold,
    Button,
    Chart,
    Accordion,
    AccordionItem,
    Card,
    CardContent,
    BaseMenuItem: MenuItem = undefined as any,
    BaseFormControl: FormControl = undefined as any,
    BaseSelect: Select = undefined as any,
    BaseListItemIcon: ListItemIcon = undefined as any,
    BaseListSubheader: ListSubheader = undefined as any,
    LogoutIcon: LogoutIconComp = undefined as any,
    CheckIcon: CheckIconComp = undefined as any,
    useRouterLocation = () => ({
      pathname: typeof window !== 'undefined' ? window.location.pathname : '',
    }),
    Collapse: CollapseComp = undefined as any,
    DateField: DateFieldComp = undefined as any,
    BaseIconButton: IconButtonComp = undefined as any,
    Progress: ProgressComp = undefined as any,
    ProvinceMap: ProvinceMapComp = undefined as any,
    TerritoryTree: TerritoryTreeComp = undefined as any,
  } = deps;

  function PresentationLayoutBox({
    layout,
    children,
    className,
    orderedChildIds,
    childFlexById,
    childPanelHeights,
    childExplicitWidths,
    childMaxWidths,
  }: PresentationLayoutBoxProps) {
    const presentationDir = usePresentationSpecDir();

    if (!layout) {
      return <>{children}</>;
    }

    if (layout.kind === 'stack') {
      const flexDirection = layout.direction === 'horizontal' ? 'row' : 'column';
      const isRow = flexDirection === 'row';
      const flexWrap = layout.flexWrap ?? 'nowrap';
      const crossAlign = layout.alignItems ?? 'stretch';
      const mainJustify = layout.justifyContent;
      const childCount = Children.count(children);
      const alignContent =
        layout.alignContent ??
        (isRow && flexWrap !== 'nowrap' ? ('center' as const) : undefined);
      return (
        <Box
          className={className}
          dir={presentationDir}
          sx={{
            display: 'flex',
            flexDirection,
            flexWrap: isRow ? flexWrap : undefined,
            gap: resolveLayoutGap(layout.gap, 2),
            alignItems: crossAlign,
            ...(alignContent ? { alignContent } : {}),
            ...(mainJustify ? { justifyContent: mainJustify, flex: 1, minHeight: 0 } : {}),
            width: '100%',
            minWidth: 0,
          }}
        >
          {isRow
            ? Children.map(children, (child, index) => {
              const childId = orderedChildIds?.[index];
              const sx = horizontalStackChildSx({
                childCount,
                childId,
                childFlexById,
                parentFlexWrap: flexWrap,
                explicitWidth: childId != null ? childExplicitWidths?.[childId] : undefined,
                explicitMaxWidth: childId != null ? childMaxWidths?.[childId] : undefined,
              });
              const panelHeight = childId != null ? childPanelHeights?.[childId] : undefined;
              return (
                <Box
                  key={
                    isValidElement(child) && child.key != null
                      ? child.key
                      : `presentation-stack-${index}`
                  }
                  sx={{
                    ...sx,
                    ...(panelHeight != null
                      ? { height: panelHeight, minHeight: panelHeight, alignSelf: 'stretch' }
                      : {}),
                  }}
                >
                  {child}
                </Box>
              );
            })
            : children}
        </Box>
      );
    }

    return (
      <Box
        className={className}
        dir={presentationDir}
        sx={{
          display: 'grid',
          gap: resolveLayoutGap(layout.gap, 2),
          width: '100%',
          minWidth: 0,
          gridTemplateColumns:
            layout.gridTemplateColumns ?? 'repeat(auto-fit, minmax(12rem, 1fr))',
        }}
      >
        {children}
      </Box>
    );
  }

  function DefaultChildLayout({ node, renderChild }: PresentationNodeRenderProps): ReactNode {
    const { values, usePersianDigits } = usePresentationValues();
    const children = getOrderedPresentationChildren(node);
    if (children.length === 0) {
      return null;
    }
    const orderedChildIds = children.map((c) => c.id);
    const childPanelHeights =
      node.layout?.direction === 'horizontal'
        ? Object.fromEntries(
          children
            .map((c) => {
              const rawStyle = c.style as Record<string, unknown> | undefined;
              const resolvedStyle =
                resolvePresentationNodeStyle(rawStyle, values, {
                  usePersianDigits: usePersianDigits === true,
                }) ?? rawStyle;
              const height = resolvedStyle?.height;
              if (height == null || height === '') return null;
              return [c.id, height] as const;
            })
            .filter((entry): entry is readonly [string, string | number] => entry != null),
        )
        : undefined;
    const childExplicitWidths =
      node.layout?.direction === 'horizontal'
        ? Object.fromEntries(
          children
            .map((c) => {
              const rawStyle = c.style as Record<string, unknown> | undefined;
              const resolvedStyle =
                resolvePresentationNodeStyle(rawStyle, values, {
                  usePersianDigits: usePersianDigits === true,
                }) ?? rawStyle;
              const width = resolvedStyle?.width;
              if (width == null || width === '') return null;
              const widthStr = String(width).trim();
              const isPercentWidth = widthStr.endsWith('%');
              if (c.settings?.stackCellFill !== true && !isPercentWidth) return null;
              return [c.id, width] as const;
            })
            .filter((entry): entry is readonly [string, string | number] => entry != null),
        )
        : undefined;
    const childMaxWidths =
      node.layout?.direction === 'horizontal' && node.layout?.flexWrap !== 'nowrap'
        ? Object.fromEntries(
          children
            .map((c) => {
              const rawStyle = c.style as Record<string, unknown> | undefined;
              const resolvedStyle =
                resolvePresentationNodeStyle(rawStyle, values, {
                  usePersianDigits: usePersianDigits === true,
                }) ?? rawStyle;
              const maxWidth = resolvedStyle?.maxWidth;
              if (maxWidth == null || maxWidth === '') return null;
              return [c.id, maxWidth] as const;
            })
            .filter((entry): entry is readonly [string, string | number] => entry != null),
        )
        : undefined;
    return (
      <PresentationLayoutBox
        layout={node.layout}
        orderedChildIds={orderedChildIds}
        childFlexById={getLayoutChildFlexById(node)}
        childPanelHeights={
          childPanelHeights && Object.keys(childPanelHeights).length > 0 ? childPanelHeights : undefined
        }
        childExplicitWidths={
          childExplicitWidths && Object.keys(childExplicitWidths).length > 0 ? childExplicitWidths : undefined
        }
        childMaxWidths={
          childMaxWidths && Object.keys(childMaxWidths).length > 0 ? childMaxWidths : undefined
        }
      >
        {children.map((c) => (
          <Fragment key={c.id}>{renderChild(c)}</Fragment>
        ))}
      </PresentationLayoutBox>
    );
  }

  function TabBlock({ node, renderChild }: PresentationNodeRenderProps) {
    const { values } = usePresentationValues();
    const xhrSubmit = usePresentationButtonFormSubmit();
    const tabs = getOrderedPresentationChildren(node);
    const tabField = node.settings?.tabLiveFilter?.field?.trim() ?? '';
    const tabFromValues = tabField ? String(getNestedValue(values, tabField) ?? '').trim() : '';
    const initialIndex =
      tabFromValues.length > 0
        ? Math.max(
            0,
            tabs.findIndex((t) => t.id === tabFromValues),
          )
        : 0;
    const [active, setActive] = useState(initialIndex);

    useEffect(() => {
      if (!tabField || !tabFromValues) return;
      const idx = tabs.findIndex((t) => t.id === tabFromValues);
      if (idx >= 0) setActive(idx);
    }, [tabField, tabFromValues, tabs]);

    if (tabs.length === 0) {
      return null;
    }

    const safeIndex = Math.min(active, tabs.length - 1);
    const activeNode = tabs[safeIndex]!;

    const commitTab = (nextIndex: number) => {
      const cfg = node.settings?.tabLiveFilter;
      if (!cfg?.field?.trim() || !xhrSubmit) return;
      const tab = tabs[nextIndex];
      const value =
        cfg.valueFromTabId === false ? String(nextIndex) : String(tab?.id ?? nextIndex);
      void xhrSubmit({
        nodeId: node.id,
        values: { [cfg.field.trim()]: value },
        submitServices: [],
        formMethod: 'get',
      });
    };

    return (
      <Box sx={{ width: '100%' }}>
        <MuiTabs
          value={safeIndex}
          onChange={(_: unknown, v: unknown) => {
            const nextIndex = Number(v);
            setActive(nextIndex);
            commitTab(nextIndex);
          }}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider', mb: 1 }}
        >
          {tabs.map((t, i) => (
            <MuiTab key={t.id} label={t.id} value={i} />
          ))}
        </MuiTabs>
        <Box role="tabpanel" sx={{ pt: 1 }}>
          {renderChild(activeNode)}
        </Box>
      </Box>
    );
  }

  function TypographyBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const { values, usePersianDigits } = usePresentationValues();
    const raw = getNodeValue(node, values);
    const text = resolveTypographyText(node, raw, values, { usePersianDigits });
    const profile = node.settings?.sanitizeProfile ?? 'strict';

    const titleSx =
      node.style && typeof node.style === 'object'
        ? adaptPresentationNodeStyle(node.style as Record<string, unknown>, theme.palette)
        : undefined;

    if (profile === 'rich') {
      return (
        <Box component="div" sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          <Typography
            component="div"
            variant="body1"
            sx={{ '& p': { m: 0 }, ...titleSx }}
            dangerouslySetInnerHTML={{ __html: String(DOMPurify.sanitize(text)) }}
          />
        </Box>
      );
    }

    return (
      <Box component="div" sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        <Typography variant="body1" component="div" sx={{ whiteSpace: 'pre-wrap', ...titleSx }}>
          {text}
        </Typography>
      </Box>
    );
  }

  function ImageBlock({ node }: { node: PresentationNode }) {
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

  function MediaBlock({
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

  function IconBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const raw = getNodeValue(node, values);
    const resolved = resolveIconProps(node, raw, values);
    if (!resolved) {
      return (
        <Typography variant="caption" color="text.secondary">
          icon: نام آیکون برای <code>{node.id}</code> نیست
        </Typography>
      );
    }
    return <Icon name={resolved.name} fontSize={resolved.fontSize} color={resolved.color} />;
  }

  function LinkBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const linkBase = usePresentationLinkBase();
    const raw = getNodeValue(node, values);
    let hrefRaw = '';
    let navigateToRaw = '';
    let label: ReactNode = node.id;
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

  function DividerBlock() {
    return <MuiDivider sx={{ my: 1 }} />;
  }

  function SpacerBlock({ node }: { node: PresentationNode }) {
    const h = (node.style?.height as number | string | undefined) ?? 16;
    return <Box sx={{ height: h, minHeight: h, flexShrink: 0 }} aria-hidden />;
  }

  function ProgressBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const valueFrom =
      (typeof node.valueFrom === 'string' && node.valueFrom.trim()) ||
      (typeof node.settings?.progress?.valueFrom === 'string' &&
        node.settings.progress.valueFrom.trim()) ||
      'presentation.capacityProgressRate';
    const raw = getNestedValue(values, valueFrom);
    const numeric =
      typeof raw === 'number'
        ? raw
        : parseStatNumberFromPresentationValue(raw);
    const clamped = Math.min(100, Math.max(0, numeric));
    if (!ProgressComp) {
      return (
        <Box
          sx={{
            width: '100%',
            height: 8,
            borderRadius: 999,
            bgcolor: 'action.hover',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ height: '100%', width: `${clamped}%`, bgcolor: 'primary.main', borderRadius: 999 }} />
        </Box>
      );
    }
    return <ProgressComp value={clamped} variant="linear" size="sm" />;
  }

  function TerritoryTreeBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const territoryTreeOptions = useTerritoryTreeOptions();
    const raw = getNodeValue(node, values);
    const tree = Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : [];
    const cfg = node.settings?.territoryTree as
      | {
          mode?: 'cases' | 'capacity';
          lazySchools?: boolean;
          lazyFetchParams?: Record<string, string>;
          labels?: Record<string, unknown>;
          emptyTitle?: string;
          emptyDescription?: string;
        }
      | undefined;
    const presentation = values.presentation as { statusLabels?: Record<string, string> } | undefined;
    const statusLabels = territoryTreeOptions.statusLabels ?? presentation?.statusLabels;
    const valuesLabels =
      (values.territoryTreeLabels as Record<string, unknown> | undefined) ??
      (presentation as { territoryTreeLabels?: Record<string, unknown> } | undefined)?.territoryTreeLabels;
    const labels = {
      ...(territoryTreeOptions.labels ?? {}),
      ...(valuesLabels ?? {}),
      ...(cfg?.labels ?? {}),
    };
    const academicYearId = String(values.academicYearId ?? values.academic_year_id ?? '').trim();

    if (!TerritoryTreeComp) {
      return (
        <Typography variant="caption" color="warning.main" fontWeight={700}>
          territory-tree: کامپوننت درخت سرزمینی در UI kit ثبت نشده است.
        </Typography>
      );
    }

    return (
      <TerritoryTreeComp
        tree={tree}
        mode={cfg?.mode ?? 'cases'}
        lazySchools={cfg?.lazySchools}
        filterParams={cfg?.lazyFetchParams}
        statusLabels={statusLabels}
        fetchTerritorySchools={territoryTreeOptions.fetchTerritorySchools}
        fetchCapacitySchools={territoryTreeOptions.fetchCapacitySchools}
        academicYearId={academicYearId || undefined}
        labels={labels}
        emptyTitle={cfg?.emptyTitle}
        emptyDescription={cfg?.emptyDescription}
      />
    );
  }

  function presentationStyleValues(
    values: Record<string, unknown>,
    palette: ReturnType<typeof useTheme>['palette'],
  ): Record<string, unknown> {
    return { ...values, ...buildThemeTemplateData(palette) };
  }

  function resolvePresentationStyleToken(
    raw: unknown,
    values: Record<string, unknown>,
  ): string {
    if (raw == null) return '';
    if (typeof raw === 'string') {
      const substituted = substitutePresentationPlaceholders(raw, values, { usePersianDigits: false });
      return typeof substituted === 'string' ? substituted.trim() : String(substituted ?? '').trim();
    }
    return String(raw).trim();
  }

  /** چندمرحله‌ای — `{{seg1_width}}` → `{{presentation.genderFemaleBarWidth}}` → `50.9%` */
  function resolvePresentationStyleTokenDeep(
    raw: unknown,
    values: Record<string, unknown>,
    palette?: ReturnType<typeof useTheme>['palette'],
  ): string {
    const merged = palette ? presentationStyleValues(values, palette) : values;
    let current = resolvePresentationStyleToken(raw, merged);
    for (let pass = 0; pass < 8; pass += 1) {
      if (!/\{\{\s*[^}]+\s*\}\}/.test(current)) break;
      const next = resolvePresentationStyleToken(current, merged);
      if (next === current) break;
      current = next;
    }
    return current;
  }

  function StackedBarBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const { values } = usePresentationValues();
    const cfg = node.settings?.stackedBar;
    const height =
      typeof cfg?.height === 'number' && cfg.height > 0 ? cfg.height : 14;
    const segments = buildStackedBarRenderSegments(cfg, values, theme.palette);

    const outerSx =
      node.style && typeof node.style === 'object'
        ? toAdaptedPresentationSx(node.style as Record<string, unknown>, theme, values, {
            usePersianDigits: false,
          })
        : undefined;

    return (
      <Box sx={mergeCardSx({ width: '100%' }, outerSx)}>
        <Box
          dir="ltr"
          sx={{
            display: 'flex',
            flexDirection: 'row',
            width: '100%',
            height,
            borderRadius: '4px',
            overflow: 'hidden',
            border: '1px solid #e0e0e0',
            bgcolor: 'rgba(0,0,0,0.04)',
          }}
        >
          {segments.map((seg, index) => (
            <Box
              key={`${node.id}-seg-${index}`}
              style={{
                flex: `0 0 ${seg.width}`,
                width: seg.width,
                height: '100%',
                backgroundColor: seg.color,
                opacity: seg.opacity,
              }}
            />
          ))}
        </Box>
      </Box>
    );
  }

  function ColorDotBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const { values } = usePresentationValues();
    const styleValues = presentationStyleValues(values, theme.palette);
    const cfg = node.settings?.colorDot;
    const styleRaw = node.style as Record<string, unknown> | undefined;
    const size =
      typeof cfg?.size === 'number' && cfg.size > 0
        ? cfg.size
        : typeof styleRaw?.width === 'number'
          ? styleRaw.width
          : 10;
    const colorFrom =
      cfg?.color ??
      styleRaw?.backgroundColor ??
      styleRaw?.bgcolor ??
      '#bdbdbd';
    const color = resolvePresentationStyleTokenDeep(colorFrom, styleValues, theme.palette);
    const opacity = typeof cfg?.opacity === 'number' ? cfg.opacity : 1;
    const showRing = cfg?.ring === true;
    return (
      <Box
        sx={{
          width: size,
          height: size,
          minWidth: size,
          borderRadius: '50%',
          bgcolor: color || '#bdbdbd',
          backgroundColor: color || '#bdbdbd',
          opacity,
          flexShrink: 0,
          alignSelf: 'center',
          ...(showRing && color
            ? { boxShadow: `0 0 0 3px ${color}29` }
            : {}),
        }}
      />
    );
  }

  function ProvinceMapBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const provinceMapOptions = useProvinceMapOptions();
    const dataFrom =
      (typeof node.settings?.provinceMap?.dataFrom === 'string' &&
        node.settings.provinceMap.dataFrom.trim()) ||
      'provinceMapMetrics';
    const raw = getNestedValue(values, dataFrom);
    const metrics = Array.isArray(raw)
      ? (raw as Array<Record<string, unknown>>)
      : [];
    if (!ProvinceMapComp) {
      return (
        <Typography variant="caption" color="warning.main" fontWeight={700}>
          province-map: کامپوننت نقشه در UI kit ثبت نشده است.
        </Typography>
      );
    }
    return (
      <ProvinceMapComp
        metrics={metrics}
        fetchAnalytics={provinceMapOptions.fetchAnalytics}
        filterFrom={provinceMapOptions.filterFrom}
        filterTo={provinceMapOptions.filterTo}
      />
    );
  }

  function parseStatNumberFromPresentationValue(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    let s = String(value ?? '').trim();
    if (!s) return 0;
    s = s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    s = s.replace(/[^\d.-]/g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  function renderContentBlock(props: PresentationNodeRenderProps): ReactNode | null {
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
      case 'stacked-bar':
        return <StackedBarBlock node={node} />;
      case 'color-dot':
        return <ColorDotBlock node={node} />;
      case 'progress':
        return <ProgressBlock node={node} />;
      case 'province-map':
        return <ProvinceMapBlock node={node} />;
      case 'territory-tree':
        return <TerritoryTreeBlock node={node} />;
      default:
        return null;
    }
  }

  function DataGridBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const raw = getNodeValue(node, values);

    if (isRecordArray(raw)) {
      const keys = Object.keys(raw[0]!);
      const columns = keys.map((k) => ({
        key: k,
        label: k,
        bold: k === keys[0],
      }));
      return (
        <DataGrid
          columns={columns}
          data={raw}
          keyExtractor={(row: Record<string, unknown>) => {
            const id = row['id'];
            if (id !== undefined && id !== null) return String(id);
            try {
              return JSON.stringify(row);
            } catch {
              return node.id;
            }
          }}
        />
      );
    }

    return (
      <Typography variant="caption" color="text.secondary">
        datagrid: آرایهٔ آبجکت برای <code>{node.id}</code> نیست
      </Typography>
    );
  }

  function TableBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const { values, usePersianDigits } = usePresentationValues();
    const raw = getNodeValue(node, values);
    const tableCfg = node.settings?.table;
    const columns = Array.isArray(tableCfg?.columns) ? tableCfg!.columns! : null;

    const formatNumber = (value: unknown): string => {
      const n = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^\d.-]/g, ''));
      if (!Number.isFinite(n)) return '—';
      const formatted = n.toLocaleString('fa-IR');
      return usePersianDigits ? formatted : String(n);
    };

    const renderCell = (
      row: Record<string, unknown>,
      rowIndex: number,
      col: NonNullable<typeof columns>[number],
    ) => {
      const colType = col.type ?? 'text';
      const align = col.align ?? (colType === 'subtitle' ? 'right' : 'center');
      const cellSx = {
        textAlign: align,
        ...(col.width != null ? { width: col.width, minWidth: col.width } : {}),
        ...(col.color ? { color: col.color } : {}),
        ...(col.bold || colType === 'number' ? { fontWeight: 900 } : {}),
      };

      if (colType === 'rowIndex') {
        const n = typeof row.rowNum === 'number' ? row.rowNum : rowIndex + 1;
        return (
          <TableCell key={col.key} sx={{ ...cellSx, color: 'text.secondary', fontWeight: 800 }}>
            {formatNumber(n)}
          </TableCell>
        );
      }

      if (colType === 'subtitle') {
        const title = String(row.title ?? row[col.key] ?? '—');
        const subtitle = String(row.subtitle ?? '').trim();
        return (
          <TableCell key={col.key} sx={{ ...cellSx, minWidth: 220, maxWidth: 360 }}>
            <Typography variant="body2" sx={{ fontWeight: 800, textAlign: 'right' }}>
              {title}
            </Typography>
            {subtitle ? (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 0.25, textAlign: 'right' }}
              >
                {subtitle}
              </Typography>
            ) : null}
          </TableCell>
        );
      }

      if (colType === 'progressPercent') {
        const pctRaw =
          typeof row.finalPercent === 'number'
            ? row.finalPercent
            : typeof row[col.key] === 'number'
              ? (row[col.key] as number)
              : 0;
        const pct = Math.min(100, Math.max(0, pctRaw));
        const label = String(row.finalPercentLabel ?? `${Math.round(pct)}٪`);
        return (
          <TableCell key={col.key} sx={{ ...cellSx, minWidth: 150 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
              <Box sx={{ width: 72 }}>
                <Box
                  sx={{
                    height: 7,
                    borderRadius: 999,
                    bgcolor: `${theme.palette.success.main}1f`,
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      height: '100%',
                      width: `${pct}%`,
                      borderRadius: 999,
                      bgcolor: theme.palette.success.main,
                    }}
                  />
                </Box>
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 900, color: 'success.dark', minWidth: 42 }}>
                {label}
              </Typography>
            </Box>
          </TableCell>
        );
      }

      if (colType === 'number') {
        return (
          <TableCell key={col.key} sx={cellSx}>
            {formatNumber(row[col.key])}
          </TableCell>
        );
      }

      const text = row[col.key];
      return (
        <TableCell key={col.key} sx={cellSx}>
          {text !== undefined && text !== null && String(text).trim() !== '' ? String(text) : '—'}
        </TableCell>
      );
    };

    if (Array.isArray(raw) && columns && columns.length > 0) {
      const rows = raw.filter(
        (x) => x !== null && typeof x === 'object' && !Array.isArray(x),
      ) as Array<Record<string, unknown>>;
      const emptyMessage = tableCfg?.emptyMessage ?? 'داده‌ای برای نمایش جدول وجود ندارد.';
      const maxHeight = tableCfg?.maxHeight ?? 560;
      const minWidth = tableCfg?.minWidth ?? 820;
      return (
        <Box
          sx={{
            borderRadius: 2,
            border: '1px solid',
            borderColor: `${theme.palette.primary.main}24`,
            overflow: 'auto',
            maxHeight,
          }}
        >
          <Box component="table" sx={{ width: '100%', minWidth, borderCollapse: 'collapse' }}>
            <Box component="thead" sx={{ position: tableCfg?.stickyHeader ? 'sticky' : undefined, top: 0, zIndex: 1 }}>
              <TableRow>
                {columns.map((col) => (
                  <TableHeaderCell
                    key={col.key}
                    sx={{
                      textAlign: col.align ?? 'center',
                      ...(col.width != null ? { width: col.width } : {}),
                      bgcolor: 'background.paper',
                    }}
                  >
                    {col.label}
                  </TableHeaderCell>
                ))}
              </TableRow>
            </Box>
            <Box component="tbody">
              {rows.map((row, ri) => (
                <TableRow
                  key={`${node.id}-r-${ri}`}
                  sx={{
                    '&:nth-of-type(even)': { bgcolor: `${theme.palette.primary.main}05` },
                    '&:hover': { bgcolor: `${theme.palette.primary.main}0e` },
                  }}
                >
                  {columns.map((col) => renderCell(row, ri, col))}
                </TableRow>
              ))}
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : null}
            </Box>
          </Box>
        </Box>
      );
    }

    if (isRecordArray(raw)) {
      const keys = Object.keys(raw[0]!);
      return (
        <Table
          wrapperClassName=""
          header={
            <>
              {keys.map((k) => (
                <TableHeaderCell key={k}>{k}</TableHeaderCell>
              ))}
            </>
          }
        >
          {raw.map((row, ri) => (
            <TableRow key={`${node.id}-r-${ri}`}>
              {keys.map((k) => {
                const Cell = k === keys[0] ? TableCellBold : TableCell;
                const v = row[k];
                return (
                  <Cell key={k}>{v !== undefined && v !== null ? String(v) : '—'}</Cell>
                );
              })}
            </TableRow>
          ))}
        </Table>
      );
    }

    return (
      <Typography variant="caption" color="text.secondary">
        table: داده‌ای برای <code>{node.id}</code> نیست
      </Typography>
    );
  }

  function ListBlock({ node }: { node: PresentationNode }) {
    const { values, usePersianDigits } = usePresentationValues();
    const linkBase = usePresentationLinkBase();
    const raw = getNodeValue(node, values);
    const listCfg = node.settings?.list as
      | {
          itemHref?: string;
          primaryField?: string;
          secondaryTemplate?: string;
          metaTemplate?: string;
          statusField?: string;
          statusColorField?: string;
          iconName?: string;
          emptyTitle?: string;
          emptyDescription?: string;
        }
      | undefined;

    const substituteOpts = { usePersianDigits: usePersianDigits === true };

    if (Array.isArray(raw) && listCfg) {
      if (raw.length === 0) {
        return (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary' }}>
              {listCfg.emptyTitle ?? 'موردی یافت نشد'}
            </Typography>
            {listCfg.emptyDescription ? (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {listCfg.emptyDescription}
              </Typography>
            ) : null}
          </Box>
        );
      }

      const primaryField = listCfg.primaryField?.trim() || 'studentName';
      const statusField = listCfg.statusField?.trim() || 'statusLabel';
      const statusColorField = listCfg.statusColorField?.trim() || 'statusColor';
      const iconName = listCfg.iconName?.trim() || 'person';

      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {raw.map((item, i) => {
            if (!item || typeof item !== 'object') return null;
            const row = item as Record<string, unknown>;
            const primary = String(row[primaryField] ?? row.title ?? row.label ?? '—').trim();
            const secondary = listCfg.secondaryTemplate
              ? String(
                  substitutePresentationPlaceholders(listCfg.secondaryTemplate, row, substituteOpts) ?? '',
                ).trim()
              : '';
            const meta = listCfg.metaTemplate
              ? String(substitutePresentationPlaceholders(listCfg.metaTemplate, row, substituteOpts) ?? '').trim()
              : '';
            const statusLabel = String(row[statusField] ?? '').trim();
            const statusColor = String(row[statusColorField] ?? 'default').trim();
            const hrefTemplate = listCfg.itemHref?.trim() ?? '';
            const hrefRaw = hrefTemplate
              ? String(substitutePresentationPlaceholders(hrefTemplate, row, substituteOpts) ?? '').trim()
              : '';
            const href = hrefRaw ? resolvePresentationRouterTo(hrefRaw, linkBase) : '';

            const chipColor =
              statusColor === 'success' ||
              statusColor === 'warning' ||
              statusColor === 'error' ||
              statusColor === 'info' ||
              statusColor === 'secondary'
                ? statusColor
                : 'default';

            const inner = (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  p: 2,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '12px',
                  bgcolor: 'background.paper',
                  transition: 'background-color 0.15s ease',
                  '&:hover': href ? { bgcolor: 'action.hover' } : undefined,
                  width: '100%',
                  textAlign: 'right',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: '999px',
                      bgcolor: 'secondary.light',
                      color: 'secondary.main',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon name={iconName} fontSize={20} />
                  </Box>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body1" sx={{ fontWeight: 600 }} noWrap>
                      {primary}
                    </Typography>
                    {secondary ? (
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {secondary}
                      </Typography>
                    ) : null}
                    {meta ? (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                        {meta}
                      </Typography>
                    ) : null}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                  {statusLabel ? (
                    <Chip size="small" label={statusLabel} color={chipColor as 'default'} variant="outlined" />
                  ) : null}
                  {href ? <Icon name="chevron_left" fontSize={20} color="#9ca3af" /> : null}
                </Box>
              </Box>
            );

            if (href) {
              return (
                <Box
                  key={`${node.id}-li-${i}`}
                  component={RouterLink}
                  to={href}
                  sx={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
                >
                  {inner}
                </Box>
              );
            }
            return <Box key={`${node.id}-li-${i}`}>{inner}</Box>;
          })}
        </Box>
      );
    }

    if (Array.isArray(raw)) {
      return (
        <List dense>
          {raw.map((item, i) => (
            <ListItem key={`${node.id}-li-${i}`} disableGutters>
              {(() => {
                if (typeof item === 'object' && item !== null) {
                  const o = item as Record<string, unknown>;
                  const primary =
                    o.title ?? o.label ?? o.displayName ?? o.name ?? o.roleTitle ?? o.role_title ?? o.notation;
                  const secondary = o.notation ?? o.roleNotation ?? o.role_notation;
                  const primaryText = primary !== undefined && primary !== null ? String(primary) : JSON.stringify(o);
                  const secondaryText =
                    secondary !== undefined && secondary !== null && String(secondary) !== primaryText
                      ? String(secondary)
                      : undefined;
                  return <ListItemText primary={primaryText} secondary={secondaryText} />;
                }
                return <ListItemText primary={String(item ?? '')} />;
              })()}
            </ListItem>
          ))}
        </List>
      );
    }

    return (
      <Typography variant="caption" color="text.secondary">
        list: آرایه برای <code>{node.id}</code> نیست
      </Typography>
    );
  }

  function ChartBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const chartCfg = node.settings?.chart;
    const dataFrom =
      (chartCfg?.dataFrom?.trim() ? chartCfg.dataFrom.trim() : '') ||
      (typeof node.content === 'string' && node.content.trim() ? node.content.trim() : '') ||
      node.id;
    const raw = getNestedValue(values, dataFrom);

    const isObjectRecordArray =
      Array.isArray(raw) &&
      raw.every((x) => x !== null && typeof x === 'object' && !Array.isArray(x));

    if (!isObjectRecordArray) {
      return (
        <Typography variant="caption" color="text.secondary">
          chart: آرایهٔ آبجکت برای <code>{dataFrom}</code> نیست (کلید در اولین ردیف component-data)
        </Typography>
      );
    }

    if (raw.length === 0) {
      return (
        <Typography variant="caption" color="text.secondary">
          chart: داده‌ای برای <code>{dataFrom}</code> نیست
        </Typography>
      );
    }

    const chartType = inferPresentationChartKind(node);
    const xKey = chartCfg?.xKey?.trim() || 'label';
    const labelKey = chartCfg?.labelKey?.trim() || xKey;
    const height = typeof chartCfg?.height === 'number' && chartCfg.height > 0 ? chartCfg.height : 260;
    const showLegend = chartCfg?.legend ?? true;
    const displayTitle =
      (chartCfg?.title?.trim() ? chartCfg.title.trim() : '') ||
      (typeof node.content === 'string' && node.content.trim() ? node.content.trim() : '');

    const xAxisLabels = raw.map((row, idx) => String(row[xKey] ?? row.name ?? `item-${idx + 1}`));
    const pieLabels = raw.map((row, idx) => String(row[labelKey] ?? row.name ?? `item-${idx + 1}`));

    const seriesConfig = chartCfg?.series ?? [];
    const exclude = new Set([xKey, labelKey, 'id'].filter(Boolean) as string[]);
    const autoKeys = numericSeriesKeysFromSampleRow(raw[0]!, exclude);

    let series: ChartSeriesSpec[];
    if (seriesConfig.length > 0) {
      series = seriesConfig.map((s) => ({
        id: s.id,
        label: s.label,
        color: s.color,
        stack: s.stack,
        data: raw.map((row) => Number(row[s.dataKey] ?? 0)),
      }));
    } else if (autoKeys.length > 0) {
      series = autoKeys.map((k) => ({
        label: k,
        data: raw.map((row) => Number(row[k] ?? 0)),
      }));
    } else {
      series = [
        {
          label: displayTitle,
          data: raw.map((row) => Number(row.value ?? 0)),
        },
      ];
    }

    const hasPoints = series.some((s) => s.data.length > 0);
    if (!hasPoints) {
      return (
        <Typography variant="caption" color="text.secondary">
          chart: هیچ سری عددی برای <code>{node.id}</code> یافت نشد
        </Typography>
      );
    }

    return (
      <Box sx={{ width: '100%' }}>
        <Chart
          type={chartType}
          title={displayTitle}
          height={height}
          xAxisLabels={xAxisLabels}
          pieLabels={pieLabels}
          showLegend={showLegend}
          series={series}
        />
      </Box>
    );
  }

  function ButtonFormBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const raw = getNodeValue(node, values);
    const { label } = resolveButtonLabelHref(node, raw);
    const icon = resolveButtonIcon(node, raw);
    const styleSx = buttonNodeStyleSx(node.style);
    const method = node.formMethod === 'post' ? 'post' : 'get';
    const action = typeof node.formAction === 'string' ? node.formAction : '';
    const fields = Array.isArray(node.fields) ? node.fields : [];
    const submitSvcs = parseSubmitServices(node.submitService);
    const xhrSubmit = usePresentationButtonFormSubmit();
    const [pending, setPending] = useState(false);
    const [xhrError, setXhrError] = useState<string | null>(null);

    const initialFieldState = useMemo(() => {
      const out: Record<string, string> = {};
      for (const f of fields) {
        const paramName = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
        const fieldType = f.type ?? 'hidden';
        const staticValue = f.value != null ? String(f.value) : '';
        if (fieldType === 'hidden' && staticValue.trim() !== '') {
          out[paramName] = staticValue;
          continue;
        }
        const fromValues = getNestedValue(values, f.id) ?? getNestedValue(values, paramName);
        out[paramName] =
          fromValues != null && String(fromValues).trim() !== ''
            ? String(fromValues)
            : staticValue;
      }
      return out;
    }, [fields, values]);

    const [fieldState, setFieldState] = useState<Record<string, string>>(initialFieldState);

    useEffect(() => {
      setFieldState(initialFieldState);
    }, [initialFieldState]);

    const liveFilterCommit =
      node.settings?.liveFilterCommit !== false && submitSvcs.length === 0 && Boolean(xhrSubmit);
    const textDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const commitLiveFilters = (
      paramNameOrState: string | Record<string, string>,
      nextState?: Record<string, string>,
    ) => {
      if (!liveFilterCommit || !xhrSubmit) return;
      const values =
        typeof paramNameOrState === 'string'
          ? { [paramNameOrState]: nextState?.[paramNameOrState] ?? '' }
          : paramNameOrState;
      void xhrSubmit({
        nodeId: node.id,
        values,
        submitServices: submitSvcs,
        formMethod: method,
      });
    };

    const applyFieldPatch = (paramName: string, nextValue: string, commit = liveFilterCommit) => {
      setFieldState((prev) => {
        const nextState = { ...prev, [paramName]: nextValue };
        const cascadeClear = node.settings?.cascadeClearFields;
        if (cascadeClear && Object.prototype.hasOwnProperty.call(cascadeClear, paramName)) {
          for (const dependentField of cascadeClear[paramName] ?? []) {
            nextState[dependentField] = '';
          }
        }
        if (commit) commitLiveFilters(paramName, nextState);
        return nextState;
      });
    };

    const clearFilterValues = useMemo(() => {
      const fromSettings = node.settings?.clearFilterValues;
      if (fromSettings && typeof fromSettings === 'object') {
        const out: Record<string, string> = {};
        for (const f of fields) {
          const paramName = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
          out[paramName] =
            paramName in fromSettings
              ? String(fromSettings[paramName] ?? '')
              : f.value != null
                ? String(f.value)
                : '';
        }
        return out;
      }
      const out: Record<string, string> = {};
      for (const f of fields) {
        const paramName = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
        out[paramName] = f.value != null ? String(f.value) : '';
      }
      return out;
    }, [fields, node.settings?.clearFilterValues]);

    const collectFieldValues = (): Record<string, string> => ({ ...fieldState });

    const renderField = (f: (typeof fields)[number]) => {
      const paramName = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
      const fieldType = f.type ?? 'hidden';
      if (fieldType === 'hidden') {
        return (
          <input
            key={f.id}
            type="hidden"
            name={paramName}
            value={fieldState[paramName] ?? ''}
            readOnly
          />
        );
      }
      if (fieldType === 'text') {
        return (
          <Box key={f.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 180 }}>
            {f.label ? (
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {f.label}
              </Typography>
            ) : null}
            <Box
              component="input"
              name={paramName}
              value={fieldState[paramName] ?? ''}
              placeholder={f.placeholder ?? ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const nextValue = e.target.value;
                setFieldState((prev) => {
                  const nextState = { ...prev, [paramName]: nextValue };
                  if (liveFilterCommit) {
                    if (textDebounceRef.current) clearTimeout(textDebounceRef.current);
                    textDebounceRef.current = setTimeout(() => commitLiveFilters(paramName, nextState), 450);
                  }
                  return nextState;
                });
              }}
              sx={{
                width: '100%',
                px: 1.25,
                py: 1,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                fontSize: '0.875rem',
                bgcolor: 'background.paper',
              }}
            />
          </Box>
        );
      }
      if (fieldType === 'jalali-date') {
        const widthSx = { width: { xs: '100%', sm: 208 }, maxWidth: { sm: 240 }, minWidth: 180 };
        if (!DateFieldComp) {
          return (
            <Box key={f.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, ...widthSx }}>
              {f.label ? (
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  {f.label}
                </Typography>
              ) : null}
              <Box
                component="input"
                name={paramName}
                value={fieldState[paramName] ?? ''}
                placeholder={f.placeholder ?? 'انتخاب تاریخ شمسی'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFieldState((prev) => ({ ...prev, [paramName]: e.target.value }))
                }
                sx={{
                  width: '100%',
                  px: 1.25,
                  py: 1,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  fontSize: '0.875rem',
                  bgcolor: 'background.paper',
                }}
              />
            </Box>
          );
        }
        return (
          <Box key={f.id} sx={widthSx}>
            <DateFieldComp
              label={f.label ?? ''}
              value={fieldState[paramName] ?? ''}
              onChange={(isoYmd: string) => applyFieldPatch(paramName, isoYmd)}
              calendar="shamsi"
              size="small"
              fullWidth
            />
          </Box>
        );
      }
      if (fieldType === 'select') {
        const staticOptions = Array.isArray(f.options)
          ? f.options.filter(
              (opt) => opt && typeof opt === 'object' && String((opt as { value?: unknown }).value ?? '').trim() !== '',
            )
          : [];
        const hasStaticOptions = staticOptions.length > 0;
        const optionsRaw = f.optionsFrom ? getNestedValue(values, f.optionsFrom) : [];
        const dynamicOptions = Array.isArray(optionsRaw) ? optionsRaw : [];
        const valueField = f.valueField?.trim() || 'value';
        const labelField = f.labelField?.trim() || 'label';
        const provinceFilterDisabled =
          (paramName === 'selectedProvincePath' || paramName === 'territoryProvincePath') &&
          Boolean(getNestedValue(values, 'presentation.provinceFilterDisabled'));
        const territoryProvincePath = String(
          fieldState.territoryProvincePath ??
            getNestedValue(values, 'territoryProvincePath') ??
            getNestedValue(values, 'selectedProvincePath') ??
            '',
        ).trim();
        const territoryRegionLoading =
          String(getNestedValue(values, 'presentation.territoryBreakdownLoading') ?? '') === 'region';
        const territoryRegionPathDisabled =
          paramName === 'territoryRegionPath' &&
          (!territoryProvincePath || territoryRegionLoading);
        const selectDisabled = provinceFilterDisabled || territoryRegionPathDisabled;
        const commitSelect = (nextValue: string) => {
          applyFieldPatch(paramName, nextValue);
        };
        const showEmptyOption = Boolean(f.emptyOptionLabel) || (Boolean(f.optionsFrom) && !hasStaticOptions);
        return (
          <Box key={f.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 220 }}>
            {f.label ? (
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {f.label}
              </Typography>
            ) : null}
            <Box
              component="select"
              name={paramName}
              value={fieldState[paramName] ?? ''}
              disabled={selectDisabled}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => commitSelect(e.target.value)}
              sx={{
                width: '100%',
                px: 1.25,
                py: 1,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                fontSize: '0.875rem',
                bgcolor: selectDisabled ? 'action.hover' : 'background.paper',
                opacity: selectDisabled ? 0.72 : 1,
                cursor: selectDisabled ? 'not-allowed' : undefined,
              }}
            >
              {showEmptyOption ? (
                <option value="">{f.emptyOptionLabel ?? 'همه'}</option>
              ) : null}
              {hasStaticOptions
                ? staticOptions.map((opt, index) => {
                    const row = opt as { value?: unknown; label?: unknown };
                    const optionValue = String(row.value ?? '').trim();
                    const optionLabel = String(row.label ?? optionValue).trim();
                    return (
                      <option key={`${f.id}-${optionValue}-${index}`} value={optionValue}>
                        {optionLabel}
                      </option>
                    );
                  })
                : dynamicOptions.map((item, index) => {
                    if (!item || typeof item !== 'object') return null;
                    const row = item as Record<string, unknown>;
                    const optionValue = String(row[valueField] ?? '').trim();
                    const optionLabel = String(row[labelField] ?? optionValue).trim();
                    if (!optionValue) return null;
                    return (
                      <option key={`${f.id}-${optionValue}-${index}`} value={optionValue}>
                        {optionLabel}
                      </option>
                    );
                  })}
            </Box>
          </Box>
        );
      }
      return null;
    };

    const submitForm = (e: React.FormEvent) => {
      e.preventDefault();
      void (async () => {
        if (!xhrSubmit) {
          setXhrError('ارسال پرزنتیشن پیکربندی نشده است (onButtonFormSubmit).');
          return;
        }
        setXhrError(null);
        setPending(true);
        try {
          const result = await xhrSubmit({
            nodeId: node.id,
            values: collectFieldValues(),
            submitServices: submitSvcs,
            formMethod: method,
          });
          if (!result.ok) {
            setXhrError(result.message);
          }
        } finally {
          setPending(false);
        }
      })();
    };

    const hasVisibleFields = fields.some(
      (f) => f.type === 'text' || f.type === 'select' || f.type === 'jalali-date',
    );
    const submitIconOnly = node.settings?.submitIconOnly === true;
    const hideSubmitButton = node.settings?.hideSubmitButton === true;
    const formSx = hasVisibleFields
      ? { display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'flex-end', width: '100%' }
      : { display: 'inline-flex', maxWidth: '100%', alignItems: 'center' };

    const submitControl = hideSubmitButton ? null : (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        {node.settings?.showClearFilters && IconButtonComp ? (
          <IconButtonComp
            type="button"
            color="default"
            size="small"
            disabled={pending}
            aria-label="پاک کردن فیلترها"
            onClick={() => {
              const provinceFilterDisabled = Boolean(
                getNestedValue(values, 'presentation.provinceFilterDisabled'),
              );
              const next = { ...clearFilterValues };
              if (provinceFilterDisabled) {
                const lockedProvince =
                  fieldState.selectedProvincePath ??
                  clearFilterValues.selectedProvincePath ??
                  String(getNestedValue(values, 'selectedProvincePath') ?? '');
                next.selectedProvincePath = lockedProvince;
                if ('territoryProvincePath' in next) {
                  next.territoryProvincePath =
                    fieldState.territoryProvincePath ??
                    clearFilterValues.territoryProvincePath ??
                    lockedProvince;
                }
              }
              setFieldState(next);
              commitLiveFilters(next);
            }}
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, width: 40, height: 40 }}
          >
            <Icon name="filter_alt_off" fontSize={20} />
          </IconButtonComp>
        ) : null}
        {submitIconOnly && icon && IconButtonComp ? (
          <IconButtonComp
            type="submit"
            color="primary"
            size="small"
            disabled={pending}
            aria-label={label}
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, width: 40, height: 40 }}
          >
            <Icon name={icon} fontSize={20} />
          </IconButtonComp>
        ) : (
          <Button type="submit" variant="secondary" icon={icon} sx={styleSx} disabled={pending}>
            {submitIconOnly && icon ? null : label}
          </Button>
        )}
      </Box>
    );

    if (submitSvcs.length > 0 || xhrSubmit) {
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', maxWidth: '100%', width: '100%' }}>
          <Box component="form" onSubmit={submitForm} sx={formSx}>
            {fields.map((f) => renderField(f))}
            {submitControl ? (
              <Box sx={{ ml: hasVisibleFields ? { xs: 0, sm: 'auto' } : 0, display: 'flex', alignItems: 'center' }}>
                {submitControl}
              </Box>
            ) : null}
          </Box>
          {xhrError ? (
            <Typography variant="caption" color="error" component="div" sx={{ mt: 0.25 }}>
              {xhrError}
            </Typography>
          ) : null}
        </Box>
      );
    }

    return (
      <Box component="form" method={method} action={action} sx={formSx}>
        {fields.map((f) => renderField(f))}
        {submitControl ? (
          <Box sx={{ ml: hasVisibleFields ? { xs: 0, sm: 'auto' } : 0, display: 'flex', alignItems: 'center' }}>
            {submitControl}
          </Box>
        ) : null}
      </Box>
    );
  }

  function ButtonBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const linkBase = usePresentationLinkBase();
    const actionHandler = usePresentationAction();
    const raw = getNodeValue(node, values);
    const { label, href, navigateTo } = resolveButtonLabelHref(node, raw);
    const icon = resolveButtonIcon(node, raw);
    const styleSx = buttonNodeStyleSx(node.style);
    const action = typeof node.settings?.presentationAction === 'string'
      ? node.settings.presentationAction.trim()
      : '';
    const [pending, setPending] = useState(false);

    const resolvedNavigateTo =
      navigateTo && navigateTo.trim() !== '' && navigateTo !== '#'
        ? resolvePresentationRouterTo(navigateTo.trim(), linkBase)
        : '';

    const handleActionClick = () => {
      if (!actionHandler || !action || pending) return;
      setPending(true);
      void actionHandler({ action, nodeId: node.id }).finally(() => setPending(false));
    };

    if (resolvedNavigateTo) {
      return (
        <Button
          variant="secondary"
          component={RouterLink}
          to={resolvedNavigateTo}
          icon={icon}
          sx={[{ textDecoration: 'none' }, ...(styleSx != null ? [styleSx] : [])] as SxProps<Theme>}
        >
          {label}
        </Button>
      );
    }

    if (href) {
      return (
        <Button
          variant="secondary"
          component={MuiLink}
          href={resolvePresentationHref(href, linkBase)}
          icon={icon}
          sx={[{ textDecoration: 'none' }, ...(styleSx != null ? [styleSx] : [])] as SxProps<Theme>}
        >
          {label}
        </Button>
      );
    }
    if (action && actionHandler) {
      return (
        <Button
          variant="secondary"
          type="button"
          icon={icon}
          disabled={pending}
          onClick={handleActionClick}
          sx={styleSx}
        >
          {label}
        </Button>
      );
    }
    return (
      <Button variant="secondary" type="button" icon={icon} sx={styleSx}>
        {label}
      </Button>
    );
  }

  function evaluateIconButtonDisabled(
    node: PresentationNode,
    values: Record<string, unknown>,
  ): boolean {
    const rule = node.settings?.disabledWhen;
    if (!rule?.path) return false;
    const raw = getNestedValue(values, rule.path);
    if (rule.eq !== undefined) return raw === rule.eq;
    if (rule.truthy === true) return Boolean(raw);
    if (rule.empty === true) {
      if (raw == null) return true;
      if (typeof raw === 'string') return raw.trim() === '';
      if (Array.isArray(raw)) return raw.length === 0;
      if (typeof raw === 'object') return Object.keys(raw as object).length === 0;
      return !raw;
    }
    return false;
  }

  function IconButtonBlock({ node }: { node: PresentationNode }) {
    const { values } = usePresentationValues();
    const actionHandler = usePresentationAction();
    const icon = resolveButtonIcon(node, undefined);
    const iconKind = node.settings?.iconKind === 'excel' ? 'excel' : 'material';
    const tooltip = typeof node.settings?.tooltip === 'string' ? node.settings.tooltip.trim() : '';
    const action = typeof node.settings?.presentationAction === 'string'
      ? node.settings.presentationAction.trim()
      : '';
    const styleSx = buttonNodeStyleSx(node.style);
    const [pending, setPending] = useState(false);
    const disabled = evaluateIconButtonDisabled(node, values) || pending || !action || !actionHandler;

    const iconContent =
      iconKind === 'excel' ? (
        <Box
          component="svg"
          viewBox="0 0 32 32"
          aria-hidden
          sx={{
            width: 22,
            height: 22,
            display: 'block',
            flexShrink: 0,
          }}
        >
          <path
            d="M28.781,4.405H18.651V2.018L2,4.588V27.115l16.651,2.868V26.445H28.781A1.162,1.162,0,0,0,30,25.349V5.5A1.162,1.162,0,0,0,28.781,4.405Zm.16,21.126H18.617L18.6,23.642h2.487v-2.2H18.581l-.012-1.3h2.518v-2.2H18.581l-.012-1.3h2.549v-2.2H18.55l-.012-1.3h2.549v-2.2H18.53v-1.3h2.557v-2.2H18.53v-1.3h2.557v-2.2H18.53v-2H28.941Z"
            fill="currentColor"
            fillRule="evenodd"
          />
          <polygon
            points="6.347 10.673 8.493 10.55 9.842 14.259 11.436 10.397 13.582 10.274 10.976 15.54 13.582 20.819 11.313 20.666 9.781 16.642 8.248 20.513 6.163 20.329 8.585 15.666 6.347 10.673"
            fill="#ffffff"
            fillRule="evenodd"
          />
        </Box>
      ) : icon ? (
        <Icon name={icon} />
      ) : null;

    const handleClick = () => {
      if (!actionHandler || !action || disabled) return;
      setPending(true);
      void actionHandler({ action, nodeId: node.id }).finally(() => setPending(false));
    };

    if (!IconButtonComp) {
      return (
        <Button variant="secondary" type="button" disabled={disabled} onClick={handleClick} sx={styleSx}>
          {tooltip || node.id}
        </Button>
      );
    }

    return (
      <IconButtonComp
        size="small"
        aria-label={tooltip || node.id}
        title={tooltip || undefined}
        disabled={disabled}
        onClick={handleClick}
        sx={[
          {
            border: '1px solid',
            borderRadius: 1.5,
            boxShadow: 'none',
            filter: 'none',
            outline: 'none',
            '&:hover': { boxShadow: 'none', filter: 'none' },
            '&:focus': { boxShadow: 'none', outline: 'none' },
            '&:focus-visible': { boxShadow: 'none', outline: 'none' },
          },
          ...(styleSx != null ? [styleSx] : []),
        ] as SxProps<Theme>}
      >
        {iconContent}
      </IconButtonComp>
    );
  }

  function ButtonGroupBlock(props: PresentationNodeRenderProps) {
    const { node, renderChild } = props;
    const children = getOrderedPresentationChildren(node);
    if (children.length === 0) {
      return null;
    }
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }} role="group">
        {children.map((c) => (
          <Box key={c.id} sx={{ display: 'inline-flex', maxWidth: '100%' }}>
            {renderChild(c)}
          </Box>
        ))}
      </Box>
    );
  }

  function ChipBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const { values, usePersianDigits } = usePresentationValues();
    const raw = getNodeValue(node, values);
    const label = resolveTypographyText(node, raw, values, { usePersianDigits });
    const styleSx =
      node.style && typeof node.style === 'object'
        ? adaptPresentationNodeStyle(node.style as Record<string, unknown>, theme.palette)
        : undefined;
    return (
      <Chip
        size="small"
        label={label}
        variant="outlined"
        sx={styleSx}
      />
    );
  }

  function renderDataAndActionBlock(props: PresentationNodeRenderProps): ReactNode | null {
    const { node } = props;

    switch (node.type) {
      case 'datagrid':
        return <DataGridBlock node={node} />;
      case 'table':
        return <TableBlock node={node} />;
      case 'list':
        return <ListBlock node={node} />;
      case 'chart':
        return <ChartBlock node={node} />;
      case 'button':
        return <ButtonBlock node={node} />;
      case 'button-form':
        return <ButtonFormBlock node={node} />;
      case 'button-group':
        return <ButtonGroupBlock {...props} />;
      case 'icon-button':
        return <IconButtonBlock node={node} />;
      case 'chip':
        return <ChipBlock node={node} />;
      default:
        return null;
    }
  }

  function CardStructuralBlock(props: PresentationNodeRenderProps) {
    const { node } = props;
    const theme = useTheme();
    const { values, usePersianDigits } = usePresentationValues();
    const linkBase = usePresentationLinkBase();
    const styleSx = cardPresentationStyleSx(
      node.style as Record<string, unknown> | undefined,
      theme,
      values,
      { usePersianDigits: usePersianDigits === true },
    );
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

    const cardStyleRaw = node.style as Record<string, unknown> | undefined;
    const cardHasExplicitPadding =
      cardStyleRaw?.p != null || cardStyleRaw?.padding != null || cardStyleRaw?.px != null || cardStyleRaw?.py != null;
    const cardHasExplicitHeight =
      cardStyleRaw?.height != null || cardStyleRaw?.minHeight != null;
    const cardContentSx: SxProps<Theme> = {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      boxSizing: 'border-box',
      width: '100%',
      ...(cardHasExplicitPadding ? { p: 0, '&:last-child': { pb: 0 } } : {}),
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
            height: cardHasExplicitHeight ? '100%' : 'auto',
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
    const { values } = usePresentationValues();
    const rawStyle = props.node.style as Record<string, unknown> | undefined;
    const resolvedStyle =
      resolvePresentationNodeStyle(rawStyle, presentationStyleValues(values, theme.palette), {
        usePersianDigits: false,
      }) ?? rawStyle;
    const styleSx = toAdaptedPresentationSx(rawStyle, theme, presentationStyleValues(values, theme.palette), {
      usePersianDigits: false,
    });
    const resolvedBg =
      (typeof resolvedStyle?.backgroundColor === 'string' && resolvedStyle.backgroundColor) ||
      (typeof resolvedStyle?.bgcolor === 'string' && resolvedStyle.bgcolor) ||
      undefined;
    const hasTintedBg =
      typeof resolvedBg === 'string' &&
      resolvedBg.trim() !== '' &&
      resolvedBg !== 'transparent' &&
      resolvedBg !== 'none';
    const isChromePanel =
      resolvedStyle?.border === 'none' &&
      resolvedStyle?.boxShadow === 'none' &&
      (resolvedBg === 'transparent' || resolvedBg === 'none');
    const isTintedBadgePanel =
      resolvedStyle?.border === 'none' &&
      resolvedStyle?.boxShadow === 'none' &&
      hasTintedBg;
    const isFlatPanel =
      isChromePanel ||
      isTintedBadgePanel ||
      resolvedStyle?.position === 'absolute' ||
      resolvedStyle?.position === 'relative' ||
      (resolvedStyle?.p === 0 && resolvedStyle?.height != null);
    const stackCellFill = props.node.settings?.stackCellFill === true;
    const resolvedWidth = resolvedStyle?.width;
    const keepPercentWidth =
      typeof resolvedWidth === 'string' && String(resolvedWidth).trim().endsWith('%');
    const flatPanelStyle = stackCellFill
      ? {
          ...(resolvedStyle ?? {}),
          width: keepPercentWidth ? resolvedWidth : '100%',
          height: '100%',
          minWidth: 0,
        }
      : resolvedStyle;
    const flatStyleSx = stackCellFill
      ? toAdaptedPresentationSx(flatPanelStyle as Record<string, unknown>, theme, presentationStyleValues(values, theme.palette), {
          usePersianDigits: false,
        })
      : styleSx;
    if (isFlatPanel) {
      const tintedBg =
        typeof resolvedBg === 'string' &&
        resolvedBg.trim() !== '' &&
        resolvedBg !== 'transparent' &&
        resolvedBg !== 'none'
          ? resolvedBg
          : undefined;
      return (
        <Box
          sx={mergeCardSx(
            {
              p: 0,
              width: '100%',
              height: stackCellFill ? '100%' : undefined,
              boxSizing: 'border-box',
              ...(tintedBg ? { bgcolor: tintedBg } : {}),
            },
            flatStyleSx ?? styleSx,
          )}
        >
          <DefaultChildLayout {...props} />
        </Box>
      );
    }
    return (
      <Paper
        variant="outlined"
        sx={mergeCardSx({ p: 2, width: '100%', boxSizing: 'border-box' }, styleSx)}
      >
        <DefaultChildLayout {...props} />
      </Paper>
    );
  }

  function ShellMenuStructuralBlock(props: PresentationNodeRenderProps) {
    const children = getOrderedPresentationChildren(props.node);
    if (children.length === 0) {
      return null;
    }
    /** بدون `Box` والد — فرزندان مستقیم برای `MUI Menu` / `MenuList`. */
    return (
      <>
        {children.map((c) => (
          <Fragment key={c.id}>{props.renderChild(c)}</Fragment>
        ))}
      </>
    );
  }

  type ShellSidebarNavSectionValue = {
    id: string;
    title: string;
    icon?: string;
    color?: 'primary' | 'success' | 'warning' | 'info' | 'secondary';
    flat?: boolean;
    items?: Array<{ path: string; title: string; icon?: string }>;
  };

  type ShellSidebarNavStyleSpec = {
    gap?: string | number;
    sectionHeader?: Record<string, unknown>;
    sectionItem?: Record<string, unknown>;
  };

  function isStyleRecord(raw: unknown): raw is Record<string, unknown> {
    return raw != null && typeof raw === 'object' && !Array.isArray(raw);
  }

  function parseShellSidebarNavStyle(node: PresentationNode): ShellSidebarNavStyleSpec {
    if (!isStyleRecord(node.style)) return {};
    const { gap, sectionHeader, sectionItem, ...rest } = node.style;
    const out: ShellSidebarNavStyleSpec = {};
    if (gap != null) out.gap = gap as string | number;
    if (isStyleRecord(sectionHeader)) out.sectionHeader = sectionHeader;
    if (isStyleRecord(sectionItem)) out.sectionItem = sectionItem;
    if (Object.keys(rest).length > 0) {
      Object.assign(out, rest);
    }
    return out;
  }

  /** پس‌زمینهٔ کم‌رنگ از `palette[colorKey].main` تم — بدون hex ثابت در اسپک. */
  function shellSidebarHeaderTint(
    theme: Theme,
    colorKey: NonNullable<ShellSidebarNavSectionValue['color']>,
    opacity = 0.1,
  ): string {
    const main = theme.palette[colorKey]?.main;
    if (typeof main !== 'string') {
      return theme.palette.action.hover;
    }
    const hex = main.trim();
    if (!hex.startsWith('#')) {
      return theme.palette.action.hover;
    }
    const h = hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex.length >= 7
        ? hex.slice(0, 7)
        : hex;
    const r = parseInt(h.slice(1, 3), 16);
    const g = parseInt(h.slice(3, 5), 16);
    const b = parseInt(h.slice(5, 7), 16);
    if ([r, g, b].some((n) => Number.isNaN(n))) {
      return theme.palette.action.hover;
    }
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }

  function shellSidebarSectionPalette(color: ShellSidebarNavSectionValue['color']) {
    const key = color ?? 'primary';
    return {
      headerText: `${key}.main`,
      activeBg: `${key}.main`,
      activeText: `${key}.contrastText`,
      colorKey: key,
    } as const;
  }

  function normalizeShellSidebarSections(raw: unknown) {
    if (!Array.isArray(raw)) return [];
    const out: Array<{
      id: string;
      title: string;
      icon?: string;
      color: NonNullable<ShellSidebarNavSectionValue['color']>;
      flat?: boolean;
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
              const icon =
                typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : undefined;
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
        flat: s.flat === true,
        items,
      });
    }

    return out;
  }

  function isShellSidebarPathActive(pathname: string, itemPath: string, linkBase: string): boolean {
    const to = resolvePresentationRouterTo(itemPath, linkBase);
    if (to === '/') return pathname === '/';
    return pathname === to || pathname.startsWith(`${to}/`);
  }

  function DatetimeCardBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
      const tick = () => setNow(new Date());
      tick();
      const id = window.setInterval(tick, 60_000);
      return () => window.clearInterval(id);
    }, []);

    const { dateLabel, timeLabel, weekdayLabel } = useMemo(
      () => formatPersianDatetimeCard(now),
      [now],
    );

    const blockStyle = useMemo(
      () => toAdaptedPresentationSx(node.style, theme),
      [node.style, theme],
    );

    return (
      <Box
        sx={mergeCardSx(
          {
            width: '100%',
            borderRadius: '16px',
            p: '12px',
            border: '1px solid #e0e7ff',
            background: 'linear-gradient(to left, #eef2ff, #eff6ff, #ffffff)',
            boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)',
            textAlign: 'right',
          },
          blockStyle,
        )}
      >
        <Box
          sx={{
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.7)',
            bgcolor: 'rgba(255,255,255,0.7)',
            px: '12px',
            py: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{ textAlign: 'right', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <Typography variant="caption" sx={{ display: 'block', fontSize: '0.75rem', lineHeight: 1.4, color: '#475569' }}>
              {dateLabel ? `امروز ${dateLabel}` : ''}
            </Typography>
            <Typography
              variant="h5"
              component="p"
              dir="ltr"
              sx={{
                mt: 0.5,
                textAlign: 'right',
                fontWeight: 700,
                fontSize: '1.25rem',
                lineHeight: 1.2,
                letterSpacing: '0.08em',
                color: '#0f172a',
              }}
            >
              {timeLabel}
            </Typography>
          </Box>
          {weekdayLabel ? (
            <Box
              component="span"
              sx={{
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: '999px',
                border: '1px solid #c7d2fe',
                bgcolor: 'rgba(255,255,255,0.8)',
                px: '8px',
                py: '2px',
                fontSize: '11px',
                lineHeight: 1.4,
                color: '#4338ca',
              }}
            >
              {weekdayLabel}
            </Box>
          ) : null}
        </Box>
      </Box>
    );
  }

  function ShellRoleSwitcherRoleLine({ item }: { item: ShellRoleSwitcherItem }) {
    const title = item.title.trim();
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.25, minWidth: 0, width: '100%' }}>
        {title ? (
          <Typography variant="body2" component="span" fontWeight={500} color="text.primary">
            {title}
          </Typography>
        ) : null}
        {item.subtitle ? (
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem', lineHeight: 1.3 }}>
            {item.subtitle}
          </Typography>
        ) : null}
      </Box>
    );
  }

  function ShellRoleSwitcherBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const auth = useOptionalAuth();
    const { values } = usePresentationValues();
    const [switchingRole, setSwitchingRole] = useState(false);
    const blockStyle = useMemo(
      () => toAdaptedPresentationSx(node.style, theme),
      [node.style, theme],
    );

    const user = auth?.user ?? null;
    const shellProductRoles = useShellProductRoles();
    const roleItems = useMemo(() => {
      const roles = Array.isArray(user?.roles) ? user.roles : [];
      return resolveShellRoleSwitcherItemsForView(
        values as Record<string, unknown>,
        roles,
        user?.activeRole ?? null,
        shellProductRoles,
      );
    }, [values, user?.roles, user?.activeRole, shellProductRoles]);

    const activeItem =
      roleItems.find((r) => r.isActive) ??
      (roleItems.length > 0 ? roleItems[0] : null);

    const handleSelectRole = async (role: string) => {
      if (!auth?.user || !auth.apiBase || switchingRole) return;
      const active = auth.user.activeRole;
      const targetRole = role === SHELL_PARENT_ROLE_PICK ? '' : role;
      if (targetRole === (active ?? '')) return;
      const base = auth.apiBase.replace(/\/+$/, '');
      setSwitchingRole(true);
      try {
        const res = await fetch(`${base}/active-role`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ app: auth.appName, role: targetRole }),
        });
        if (res.ok) {
          await auth.refreshSession();
        }
      } finally {
        setSwitchingRole(false);
      }
    };

    if (!user || roleItems.length < 2 || !activeItem) return null;

    if (FormControl && Select && MenuItem) {
      const currentValue = activeItem.notation;
      return (
        <Box sx={mergeCardSx({ width: '100%' }, blockStyle)}>
          <FormControl size="small" sx={{ minWidth: 220, width: '100%' }} disabled={switchingRole}>
            <Select
              value={currentValue}
              onChange={(e: { target: { value: unknown } }) => void handleSelectRole(String(e.target.value))}
              displayEmpty
              renderValue={(v: unknown) => {
                const item = roleItems.find((r) => r.notation === v) ?? activeItem;
                return (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0 }}>
                    <ShellRoleSwitcherRoleLine item={item} />
                  </Box>
                );
              }}
              sx={{
                color: theme.palette.text.primary,
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
              }}
            >
              {roleItems.map((item) => (
                <MenuItem
                  key={item.notation}
                  value={item.notation}
                  sx={{ whiteSpace: 'normal', py: 1.25, minHeight: 'auto' }}
                >
                  <ShellRoleSwitcherRoleLine item={item} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      );
    }

    return (
      <Box sx={mergeCardSx({ width: '100%' }, blockStyle)}>
        <Typography variant="body2" color="text.secondary">
          سوییچ نقش در این skin پشتیبانی نمی‌شود.
        </Typography>
      </Box>
    );
  }

  function ShellSidebarNavBlock({ node }: { node: PresentationNode }) {
    const theme = useTheme();
    const location = useRouterLocation();
    const linkBase = usePresentationLinkBase();
    const { values } = usePresentationValues();
    const raw = getNodeValue(node, values);
    const sections = useMemo(() => normalizeShellSidebarSections(raw), [raw]);
    const navStyle = useMemo(() => parseShellSidebarNavStyle(node), [node]);
    const headerStyleFromSpec = useMemo(
      () => toAdaptedPresentationSx(navStyle.sectionHeader, theme),
      [navStyle.sectionHeader, theme],
    );
    const itemStyleFromSpec = useMemo(
      () => toAdaptedPresentationSx(navStyle.sectionItem, theme),
      [navStyle.sectionItem, theme],
    );
    const containerStyleFromSpec = useMemo(() => {
      const { sectionHeader: _h, sectionItem: _i, gap: _g, ...rest } = navStyle;
      return toAdaptedPresentationSx(Object.keys(rest).length > 0 ? rest : undefined, theme);
    }, [navStyle, theme]);
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});

    useEffect(() => {
      setExpanded((prev) => {
        const next = { ...prev };
        for (const section of sections) {
          const hasActive = section.items.some((item) =>
            isShellSidebarPathActive(location.pathname, item.path, linkBase),
          );
          if (hasActive) next[section.id] = true;
          else if (next[section.id] === undefined) next[section.id] = true;
        }
        return next;
      });
    }, [sections, location.pathname, linkBase]);

    if (sections.length === 0) {
      return null;
    }

    const SectionBody = ({ open, children: body }: { open: boolean; children: ReactNode }) => {
      if (CollapseComp) {
        return <CollapseComp in={open}>{body}</CollapseComp>;
      }
      return open ? <Box>{body}</Box> : null;
    };

    const sectionStackGap =
      navStyle.gap != null ? resolveLayoutGap(navStyle.gap as PresentationLayout['gap'], 1) : 1;

    return (
      <Box
        sx={mergeCardSx(
          {
            display: 'flex',
            flexDirection: 'column',
            gap: sectionStackGap,
            width: '100%',
          },
          containerStyleFromSpec,
        )}
      >
        {sections.map((section) => {
          const pal = shellSidebarSectionPalette(section.color);
          const isOpen = expanded[section.id] !== false;
          const colorKey = pal.colorKey;

          const itemNodes = (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
                pt: section.flat ? 0 : 0.5,
                pr: section.flat ? 0 : 1,
              }}
            >
              {section.items.map((item) => {
                const to = resolvePresentationRouterTo(item.path, linkBase);
                const active = isShellSidebarPathActive(location.pathname, item.path, linkBase);
                return (
                  <Button
                    key={`${section.id}-${item.path}`}
                    variant="secondary"
                    component={RouterLink}
                    to={to}
                    icon={item.icon}
                    sx={mergeCardSx(
                      (t) => ({
                        width: '100%',
                        justifyContent: 'flex-start',
                        textAlign: 'right',
                        gap: 0.75,
                        py: 1.5,
                        px: 1.5,
                        minHeight: 48,
                        borderRadius: '8px',
                        textTransform: 'none',
                        fontFamily: t.typography.fontFamily,
                        ...t.typography.body2,
                        fontWeight: 500,
                        fontSize: '0.875rem',
                        bgcolor: active ? pal.activeBg : 'grey.50',
                        color: active ? pal.activeText : 'text.primary',
                        border: 'none',
                        boxShadow: active ? '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)' : 'none',
                        '& .MuiButton-startIcon': {
                          margin: 0,
                        },
                        '& .material-icons': {
                          fontFamily: '"Material Icons"',
                          color: 'inherit',
                        },
                        '&:hover': {
                          bgcolor: active ? pal.activeBg : 'grey.100',
                        },
                      }),
                      itemStyleFromSpec,
                    )}
                  >
                    {item.title}
                  </Button>
                );
              })}
            </Box>
          );

          if (section.flat) {
            return (
              <Box key={section.id} sx={{ width: '100%' }}>
                {itemNodes}
              </Box>
            );
          }

          return (
            <Box key={section.id} sx={{ width: '100%' }}>
              <Box
                component="button"
                type="button"
                onClick={() => setExpanded((p) => ({ ...p, [section.id]: !isOpen }))}
                sx={mergeCardSx(
                  (t) => ({
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    p: '12px',
                    border: 'none',
                    borderRadius: '8px',
                    bgcolor: shellSidebarHeaderTint(t, colorKey),
                    cursor: 'pointer',
                    textAlign: 'right',
                    font: 'inherit',
                    fontFamily: t.typography.fontFamily,
                    ...t.typography.subtitle2,
                    fontWeight: 600,
                    color: pal.headerText,
                    boxShadow: 'none',
                    transition: t.transitions.create(['background-color'], { duration: t.transitions.duration.shorter }),
                    '&:hover': {
                      bgcolor: shellSidebarHeaderTint(t, colorKey, 0.16),
                    },
                    '& .material-icons': {
                      fontFamily: '"Material Icons"',
                      color: 'inherit',
                    },
                  }),
                  headerStyleFromSpec,
                )}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                  {section.icon ? <Icon name={section.icon} fontSize={20} /> : null}
                  <Typography component="span" sx={{ fontWeight: 600, color: 'inherit' }}>
                    {section.title}
                  </Typography>
                </Box>
                <Icon name={isOpen ? 'expand_less' : 'expand_more'} fontSize={20} />
              </Box>
              <SectionBody open={isOpen}>{itemNodes}</SectionBody>
            </Box>
          );
        })}
      </Box>
    );
  }

  function ShellUserMenuProfileBlock({ node }: { node: PresentationNode }) {
    const ctx = useUserMenuShellOptional();
    if (!ctx) {
      return (
        <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1 }}>
          نود «{node.id}» فقط داخل منوی کاربر با پرزنتیشن شِل معتبر است.
        </Typography>
      );
    }
    if (!MenuItem || !ListItemText) return null;
    return (
      <MenuItem disabled sx={{ opacity: 1, cursor: 'default' }}>
        <ListItemText primary={ctx.displayName} secondary={ctx.username} />
      </MenuItem>
    );
  }

  function ShellUserMenuRolesBlock({ node }: { node: PresentationNode }) {
    const ctx = useUserMenuShellOptional();
    if (!ctx || !MenuItem || !ListItemIcon || !ListItemText) return null;
    const header =
      typeof node.content === 'string' && node.content.trim() !== '' ? node.content.trim() : 'نقش‌ها';
    if (!ctx.roles.length) return null;
    const rows =
      Array.isArray(ctx.roleItems) && ctx.roleItems.length > 0
        ? ctx.roleItems
        : ctx.roles.map((notation) => ({
            notation,
            title: formatRoleLabel(notation),
            subtitle: '',
            isActive: ctx.activeRole === notation,
          }));
    return (
      <>
        {ListSubheader ? (
          <ListSubheader sx={{ lineHeight: 1.75, fontSize: '0.75rem' }}>{header}</ListSubheader>
        ) : null}
        {rows.map(({ notation: role, title: label, subtitle, isActive }) => {
          const secondary =
            typeof subtitle === 'string' && subtitle.trim() !== ''
              ? subtitle.trim()
              : role.length > 48
                ? `${role.slice(0, 45)}…`
                : role;
          return (
            <MenuItem
              key={role}
              dense
              selected={isActive}
              onClick={() => ctx.onSelectRole(role)}
              disabled={ctx.switchingRole}
            >
              <ListItemIcon sx={{ minWidth: 36 }}>
                {isActive && CheckIconComp ? (
                  <CheckIconComp fontSize="small" color="primary" />
                ) : (
                  <Box component="span" sx={{ width: 24, display: 'inline-block' }} />
                )}
              </ListItemIcon>
              <ListItemText
                primary={label}
                secondary={secondary}
                secondaryTypographyProps={{
                  variant: 'caption',
                  sx: {
                    display: 'block',
                    maxWidth: 260,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  },
                }}
              />
            </MenuItem>
          );
        })}
      </>
    );
  }

  function ShellUserMenuLogoutBlock({ node }: { node: PresentationNode }) {
    const ctx = useUserMenuShellOptional();
    if (!ctx || !MenuItem || !ListItemIcon || !ListItemText) return null;
    const label =
      typeof node.content === 'string' && node.content.trim() !== '' ? node.content.trim() : 'خروج';
    return (
      <MenuItem onClick={() => ctx.onLogout()} disabled={ctx.switchingRole}>
        <ListItemIcon>{LogoutIconComp ? <LogoutIconComp fontSize="small" /> : null}</ListItemIcon>
        <ListItemText>{label}</ListItemText>
      </MenuItem>
    );
  }

  function renderShellUserMenuBlock(props: PresentationNodeRenderProps): ReactNode | null {
    const { node } = props;
    switch (node.type) {
      case 'shell-user-menu-profile':
        return <ShellUserMenuProfileBlock node={node} />;
      case 'shell-user-menu-roles':
        return <ShellUserMenuRolesBlock node={node} />;
      case 'shell-user-menu-logout':
        return <ShellUserMenuLogoutBlock node={node} />;
      default:
        return null;
    }
  }

  function renderStructuralBlock(props: PresentationNodeRenderProps): ReactNode | null {
    const { node, renderChild } = props;

    switch (node.type) {
      case 'card':
        return <CardStructuralBlock {...props} />;

      case 'shell-menu':
        return <ShellMenuStructuralBlock {...props} />;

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

  function renderPresentationNodeType(props: PresentationNodeRenderProps): ReactNode {
    const { node, renderChild } = props;
    const childNodes = getOrderedPresentationChildren(node);

    if (node.type === 'shell-sidebar-nav') {
      return <ShellSidebarNavBlock node={node} />;
    }

    if (node.type === 'datetime-card') {
      return <DatetimeCardBlock node={node} />;
    }

    if (node.type === 'shell-role-switcher') {
      return <ShellRoleSwitcherBlock node={node} />;
    }

    const shellUser = renderShellUserMenuBlock(props);
    if (shellUser != null) {
      return shellUser;
    }

    const structural = renderStructuralBlock(props);
    if (structural != null) {
      return structural;
    }

    const dataBlock = renderDataAndActionBlock(props);
    if (dataBlock != null) {
      if (node.type === 'button-group') {
        return dataBlock;
      }
      return (
        <>
          {dataBlock}
          {childNodes.length > 0 ? (
            <DefaultChildLayout node={node} renderChild={renderChild} />
          ) : null}
        </>
      );
    }

    const contentBlock = renderContentBlock(props);
    if (contentBlock != null) {
      return (
        <>
          {contentBlock}
          {childNodes.length > 0 ? (
            <DefaultChildLayout node={node} renderChild={renderChild} />
          ) : null}
        </>
      );
    }

    return (
      <Typography variant="body2" color="error" component="div">
        نوع نود پشتیبانی نشده: <code>{node.type}</code>
      </Typography>
    );
  }

  function PresentationNodeView({ node }: PresentationNodeViewProps) {
    const theme = useTheme();
    const { values, usePersianDigits } = usePresentationValues();
    const presentationDir = usePresentationSpecDir();
    const templates = usePresentationTemplates();
    const viewVariant = useContext(PresentationViewVariantContext);
    const resolvedNode = applyPresentationNodeStateVariants(node, values);

    if (!isPresentationNodeVisible(resolvedNode.showWhen, values)) {
      return null;
    }

    if (resolvedNode.type === 'template') {
      const templateId = typeof resolvedNode.template === 'string' ? resolvedNode.template.trim() : '';
      const def = templateId ? templates.get(templateId) : undefined;
      if (!def) {
        return (
          <Typography variant="body2" color="error" component="div">
            الگوی نمایش یافت نشد: <code>{templateId || '—'}</code>
          </Typography>
        );
      }
      const templateData =
        resolvedNode.templateData && typeof resolvedNode.templateData === 'object'
          ? (resolvedNode.templateData as Record<string, unknown>)
          : {};
      const expanded = expandPresentationTemplateInstance(resolvedNode, def, {
        palette: theme.palette,
        rowValues: values,
        usePersianDigits: usePersianDigits === true,
      });
      const resolvedTemplateData = resolvePresentationPlaceholderTree(templateData, values, {
        usePersianDigits: false,
      }) as Record<string, unknown>;
      const expansionValues = { ...values, ...resolvedTemplateData };
      return (
        <PresentationValuesProvider values={expansionValues} usePersianDigits={usePersianDigits === true}>
          <PresentationNodeView node={expanded} />
        </PresentationValuesProvider>
      );
    }

    const renderChild = (child: PresentationNode) => (
      <PresentationNodeView key={child.id} node={child} />
    );

    const styleHandledByRenderer =
      resolvedNode.type === 'card' ||
      resolvedNode.type === 'panel' ||
      resolvedNode.type === 'typography' ||
      resolvedNode.type === 'icon' ||
      resolvedNode.type === 'button';
    const outerStyle = styleHandledByRenderer ? undefined : (resolvedNode.style as CSSProperties | undefined);

    const inner = renderPresentationNodeType({ node: resolvedNode, renderChild });

    if (viewVariant === 'menu') {
      return <Fragment>{inner}</Fragment>;
    }

    const cardStyleRaw =
      resolvedNode.type === 'card' && resolvedNode.style && typeof resolvedNode.style === 'object'
        ? (resolvedNode.style as Record<string, unknown>)
        : undefined;
    const cardHasExplicitHeight =
      cardStyleRaw?.height != null || cardStyleRaw?.minHeight != null;

    const sectionHeightSx =
      resolvedNode.type === 'typography' ||
      resolvedNode.type === 'icon' ||
      resolvedNode.type === 'spacer' ||
      resolvedNode.type === 'stacked-bar' ||
      resolvedNode.type === 'color-dot' ||
      resolvedNode.type === 'divider'
        ? { height: 'auto', flexShrink: 0 }
        : resolvedNode.type === 'card' && !cardHasExplicitHeight
          ? { height: 'auto', alignSelf: 'flex-start', width: '100%' }
          : { height: '100%' };

    return (
      <Box
        component="section"
        data-presentation-node-id={resolvedNode.id}
        dir={presentationDir}
        style={outerStyle}
        sx={{ maxWidth: '100%', ...sectionHeightSx }}
      >
        {inner}
      </Box>
    );
  }

  function SpecPresentationView({
    spec,
    values = {},
    className,
    linkBasePath = '',
    onButtonFormSubmit,
    onPresentationAction,
    provinceMap,
    territoryTree,
    variant = 'default',
  }: SpecPresentationViewProps) {
    const [activeSlideIndex, setActiveSlideIndex] = useState(0);
    const dir = spec.settings?.dir ?? 'rtl';
    const showStepper = spec.settings?.slidesShowStepper ?? false;
    const slides = spec.slides ?? [];

    const safeIndex = slides.length > 0 ? Math.min(activeSlideIndex, slides.length - 1) : 0;
    const stepItems = slides.map((s) => ({ id: s.id, label: s.id }));

    const body =
      slides.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          اسلایدی در اسپک تعریف نشده است.
        </Typography>
      ) : (
        <>
          {showStepper && slides.length > 1 ? (
            <Stepper
              steps={stepItems}
              activeStepIndex={safeIndex}
              onStepClick={setActiveSlideIndex}
              orientation="horizontal"
            />
          ) : null}

          {showStepper ? (
            <PresentationNodeView node={slides[safeIndex]!} />
          ) : variant === 'menu' ? (
            <Fragment>
              {slides.map((slide) => (
                <PresentationNodeView key={slide.id} node={slide} />
              ))}
            </Fragment>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {slides.map((slide) => (
                <PresentationNodeView key={slide.id} node={slide} />
              ))}
            </Box>
          )}
        </>
      );

    return (
      <PresentationSpecDirProvider dir={dir}>
        <PresentationLinkBaseProvider linkBasePath={linkBasePath}>
          <PresentationTemplatesProvider templates={spec.templates}>
            <ProvinceMapOptionsContext.Provider value={provinceMap ?? {}}>
              <TerritoryTreeOptionsContext.Provider value={territoryTree ?? {}}>
              <PresentationValuesProvider values={values} usePersianDigits={dir === 'rtl'}>
                <PresentationButtonFormSubmitProvider handler={onButtonFormSubmit}>
                <PresentationActionProvider handler={onPresentationAction}>
                  <PresentationViewVariantContext.Provider value={variant}>
                  {variant === 'menu' ? (
                    <Fragment>{body}</Fragment>
                  ) : (
                    <Box
                      className={className}
                      dir={dir}
                      sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}
                    >
                      {body}
                    </Box>
                  )}
                </PresentationViewVariantContext.Provider>
              </PresentationActionProvider>
              </PresentationButtonFormSubmitProvider>
            </PresentationValuesProvider>
              </TerritoryTreeOptionsContext.Provider>
            </ProvinceMapOptionsContext.Provider>
          </PresentationTemplatesProvider>
        </PresentationLinkBaseProvider>
      </PresentationSpecDirProvider>
    );
  }

  return { SpecPresentationView, PresentationNodeView };
}
