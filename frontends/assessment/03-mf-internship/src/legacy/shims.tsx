/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * shims.tsx
 *
 * Provides the edus/raya/parham runtime symbols that the original internship
 * prototype imports, so the prototype can run unchanged inside this Vite MF.
 *
 * The important one is `createStore`: a faithful re-implementation of the
 * parham data-store contract the prototype relies on (get/set/update/persist/
 * subscribe/getModel/reset/setParams/state). For local models it behaves like
 * the original (in-memory + the prototype's own localStorage mirroring). For
 * `remote` models it delegates to a pluggable gateway (see setLegacyGateway),
 * which is how we connect the timing-permission flow to the real service
 * WITHOUT touching the prototype UI.
 */
import * as React from 'react';

/* ----------------------------- createStore ------------------------------ */

type Model = {
  name: string;
  type?: 'list' | 'detail';
  store?: 'local' | 'remote';
  remoteGateway?: Record<string, { id?: string } | string>;
  _data?: any;
  data?: any;
};

export type LegacyGateway = (
  modelName: string,
  action: string,
  value: any,
  ctx: { params: any; state: Record<string, any>; model: Model },
) => Promise<any> | any;

let __gateway: LegacyGateway | null = null;

/** Wire remote models (e.g. timingPermissions) to the real backend. */
export function setLegacyGateway(fn: LegacyGateway | null): void {
  __gateway = fn;
}

function clone<T>(v: T): T {
  if (v == null || typeof v !== 'object') return v;
  try {
    return structuredClone(v);
  } catch {
    return JSON.parse(JSON.stringify(v));
  }
}

function defaultFor(m: Model): any {
  if (Object.prototype.hasOwnProperty.call(m, '_data')) return clone(m._data);
  if (Object.prototype.hasOwnProperty.call(m, 'data')) return clone(m.data);
  return m.type === 'detail' ? null : [];
}

export function createStore(opts: { models?: Model[]; localStoreKey?: string } = {}) {
  const models: Model[] = Array.isArray(opts.models) ? opts.models : [];
  const modelByName: Record<string, Model> = {};
  models.forEach((m) => {
    modelByName[m.name] = m;
  });

  const state: Record<string, any> = {};
  models.forEach((m) => {
    state[m.name] = defaultFor(m);
  });

  const listeners = new Set<() => void>();
  const loading: Record<string, Promise<any> | undefined> = {};
  const params: Record<string, any> = {};

  function notify(): void {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[legacy store listener]', e);
      }
    });
  }

  function applyPatch(patch: any): void {
    if (patch && typeof patch === 'object') {
      Object.keys(patch).forEach((k) => {
        state[k] = patch[k];
      });
      notify();
    }
  }

  function isRemote(name: string): boolean {
    const m = modelByName[name];
    return !!(m && m.store === 'remote');
  }

  function gatewayId(name: string, action: string): string | null {
    const m = modelByName[name];
    const g = m && m.remoteGateway && (m.remoteGateway as any)[action];
    if (!g) return null;
    if (typeof g === 'string') return g || null;
    return g.id || null;
  }

  async function runGateway(name: string, action: string, value: any): Promise<any> {
    if (!__gateway || !gatewayId(name, action)) return null;
    const m = modelByName[name];
    return __gateway(name, action, value, { params: params[name], state, model: m });
  }

  const Store: any = {
    state: { __loading: loading, _data: state },

    getModel(name: string): Model | undefined {
      return modelByName[name];
    },

    get(): Record<string, any> {
      return state;
    },

    set(patch: any): Record<string, any> {
      applyPatch(patch);
      return state;
    },

    update(updater: any): Record<string, any> {
      const patch = typeof updater === 'function' ? updater(state) : updater;
      applyPatch(patch);
      return state;
    },

    subscribe(fn: () => void): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /** Remote -> gateway; local -> resolve (prototype mirrors to localStorage itself). */
    persist(name: string, action: string, value: any): Promise<any> {
      if (isRemote(name) && __gateway && gatewayId(name, action)) {
        const p = Promise.resolve(runGateway(name, action, value));
        loading[name] = p;
        return p.finally(() => {
          if (loading[name] === p) loading[name] = undefined;
        });
      }
      return Promise.resolve(null);
    },

    setParams(name: string, value: any, _action?: string): void {
      params[name] = value;
    },

    /** Re-fetch a remote model from the gateway (no-op for local / unwired). */
    reset(name: string): Promise<any> {
      if (isRemote(name) && __gateway && gatewayId(name, 'fetch')) {
        const p = Promise.resolve(runGateway(name, 'fetch', null)).then((rows) => {
          if (rows !== undefined && rows !== null) {
            state[name] = rows;
            notify();
          }
          return state[name];
        });
        loading[name] = p;
        return p.finally(() => {
          if (loading[name] === p) loading[name] = undefined;
        });
      }
      return Promise.resolve(state[name]);
    },
  };

  return Store;
}

/* ------------------------------- MIcon ---------------------------------- */

export function MIcon(props: {
  icon?: string;
  name?: string;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}) {
  const glyph = props.icon ?? props.name ?? props.children;
  return (
    <span className={'material-symbols-outlined ' + (props.className || '')} style={props.style}>
      {glyph}
    </span>
  );
}

/* --------------------------- asset loaders ------------------------------ */

export function loadScript(id: string, src: string, cb?: () => void): void {
  if (typeof document === 'undefined') return;
  const existing = id ? document.getElementById(id) : null;
  if (existing) {
    if (cb) cb();
    return;
  }
  const s = document.createElement('script');
  if (id) s.id = id;
  s.src = src;
  s.async = true;
  s.onload = () => cb && cb();
  document.head.appendChild(s);
}

export function loadCss(href: string, id?: string): void {
  if (typeof document === 'undefined') return;
  if (id && document.getElementById(id)) return;
  const exists = Array.from(document.styleSheets || []).some(
    (ss) => (ss as CSSStyleSheet).href === href,
  );
  if (exists) return;
  const l = document.createElement('link');
  if (id) l.id = id;
  l.rel = 'stylesheet';
  l.href = href;
  document.head.appendChild(l);
}

/* --------------------------- misc edus stubs ---------------------------- */

export function showPopup(): { close: () => void } {
  return { close: () => undefined };
}

export const config: any = { theme: { Navy: {} } };

export function useTranslation(): { t: (k: string) => string } {
  return { t: (k: string) => k };
}

export function useConfig(): any {
  return {};
}

export function ConfigProvider(props: { children?: React.ReactNode }) {
  return <>{props.children}</>;
}

export const clientStore: any = {
  get: () => null,
  set: () => undefined,
  remove: () => undefined,
};

export const pathJoin = (...parts: string[]): string => parts.filter(Boolean).join('/');
export const basename = (p: string): string => String(p || '').split('/').pop() || '';
export const scanDir = async (): Promise<any[]> => [];
export const getFilesListItemCodeContent = async (): Promise<string> => '';
export const readEntryContent = async (): Promise<string> => '';
export const getProjectFolderHandle = async (): Promise<null> => null;
export const saveFilesListStatesToStorage = (): void => undefined;
export const getDevUsersTitle = (): string => '';

/* --------------------- react-router v5 compatibility -------------------- */
/* The prototype imports react-router-dom v5 symbols but actually navigates via
   a custom hash/activeRoute store. These stubs keep imports satisfied. */

export function BrowserRouter(props: { children?: React.ReactNode }) {
  return <>{props.children}</>;
}
export function Switch(props: { children?: React.ReactNode }) {
  return <>{props.children}</>;
}
export function Route(): null {
  return null;
}
export function Link(props: any) {
  const { to, children, ...rest } = props || {};
  const href = typeof to === 'string' ? to : '#';
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
export function useHistory() {
  return {
    push: () => undefined,
    replace: () => undefined,
    goBack: () => undefined,
    go: () => undefined,
    location: { pathname: '/', hash: typeof window !== 'undefined' ? window.location.hash : '', search: '' },
  };
}
export function useLocation() {
  return {
    pathname: '/',
    hash: typeof window !== 'undefined' ? window.location.hash : '',
    search: '',
    state: null,
  };
}
export function useParams(): Record<string, string> {
  return {};
}
export function useRouteMatch() {
  return { params: {}, path: '', url: '', isExact: true };
}
