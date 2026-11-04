import { Children, cloneElement, isValidElement, ReactElement } from 'react';
import type { TabProps, TabsProps } from '../../../types';


type OnChangeOneArg = (tabId: string) => void;
type OnChangeMui = NonNullable<TabsProps['onChange']>;

type InternalTabMeta = {
  value: unknown;
  spaPath?: string;
  hasExplicitValue: boolean;
};

function commonPathPrefix(paths: string[]): string {
  if (paths.length === 0) return '';
  const split = paths.map((p) => p.split('/').filter(Boolean));
  const base: string[] = [];
  for (let i = 0; ; i += 1) {
    const seg = split[0][i];
    if (!seg) break;
    if (split.every((parts) => parts[i] === seg)) base.push(seg);
    else break;
  }
  return base.length ? `/${base.join('/')}` : '';
}

function adaptSpaPathToTabId(spaPath: string, allSpaPaths: string[]): string {
  const prefix = commonPathPrefix(allSpaPaths);
  if (!prefix) return spaPath;
  const normalized = spaPath.startsWith(prefix) ? spaPath.slice(prefix.length) : spaPath;
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

export function TabsFactory({
  BaseTabs,
  BaseTab,
}: {
  BaseTabs: React.ComponentType<any>;
  BaseTab: React.ComponentType<any>;
}) {
  function Tabs({
    children,
    onChange,
    variant = 'scrollable',
    scrollButtons = 'auto',
    allowScrollButtonsMobile = true,
    ...props
  }: TabsProps) {
    const tabElements = Children.toArray(children).filter(isValidElement) as ReactElement<TabProps>[];
    const spaPaths: string[] = [];
    const metas: InternalTabMeta[] = [];
    const normalizedChildren = tabElements.map((child) => {
      const spaPath = (child.props as { 'data-spa-path'?: string })['data-spa-path'];
      const hasExplicitValue = child.props.value !== undefined;
      const inferredValue = !hasExplicitValue && typeof spaPath === 'string' ? spaPath : undefined;
      const nextValue = hasExplicitValue ? child.props.value : inferredValue;
      if (typeof spaPath === 'string') spaPaths.push(spaPath);
      metas.push({ value: nextValue, spaPath: typeof spaPath === 'string' ? spaPath : undefined, hasExplicitValue });
      if (inferredValue === undefined) return child;
      return cloneElement(child, { value: inferredValue });
    });
    const handleChange: OnChangeMui = (event, value) => {
      if (!onChange) return;
      if (onChange.length >= 2) return (onChange as OnChangeMui)(event, value);
      const matched = metas.find((m) => m.value === value);
      if (typeof value === 'string' && matched?.spaPath && !matched.hasExplicitValue) {
        return (onChange as OnChangeOneArg)(adaptSpaPathToTabId(value, spaPaths));
      }
      (onChange as OnChangeOneArg)(String(value));
    };
    return (
      <BaseTabs
        {...props}
        variant={variant}
        scrollButtons={scrollButtons}
        allowScrollButtonsMobile={allowScrollButtonsMobile}
        onChange={handleChange}
      >
        {normalizedChildren}
      </BaseTabs>
    );
  }
  function Tab(props: TabProps) {
    return <BaseTab {...props} />;
  }
  return { Tabs, Tab };
}
