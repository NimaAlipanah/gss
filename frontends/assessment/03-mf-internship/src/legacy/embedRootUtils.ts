import { createRoot, type Root } from 'react-dom/client';

/** یک Root به ازای هر host — از createRoot تکراری روی همان container جلوگیری می‌کند */
const EMBED_ROOTS = new WeakMap<HTMLElement, Root>();

export function getOrCreateEmbedRoot(host: HTMLElement): Root {
  const existing = EMBED_ROOTS.get(host);
  if (existing) return existing;
  const root = createRoot(host);
  EMBED_ROOTS.set(host, root);
  return root;
}

/** unmount امن — اگر host از DOM جدا شده باشد خطا propagate نمی‌شود */
export function safeRootUnmount(root: Root | null | undefined): void {
  if (!root) return;
  try {
    root.unmount();
  } catch {
    /* host may already be detached from legacy unmount */
  }
}

function deferAfterRender(task: () => void): void {
  queueMicrotask(task);
}

/** آزادسازی فوری — قبل از اینکه React legacy host را از DOM حذف کند */
export function releaseEmbedRootImmediate(host: HTMLElement, root?: Root | null): void {
  const tracked = EMBED_ROOTS.get(host);
  const target = root ?? tracked;
  if (!target) return;
  if (EMBED_ROOTS.get(host) === target) {
    EMBED_ROOTS.delete(host);
  }
  if (host.isConnected) {
    try {
      target.render(null);
    } catch {
      /* legacy may have altered the container */
    }
  }
  safeRootUnmount(target);
}

/** آزادسازی root — render(null) فوری، unmount بعد از اتمام render فعلی React */
export function releaseEmbedRoot(host: HTMLElement, root?: Root | null): void {
  const tracked = EMBED_ROOTS.get(host);
  const target = root ?? tracked;
  if (!target) return;

  if (host.isConnected) {
    try {
      target.render(null);
    } catch {
      /* legacy may have altered the container */
    }
  }

  deferAfterRender(() => {
    if (EMBED_ROOTS.get(host) === target) {
      EMBED_ROOTS.delete(host);
    }
    safeRootUnmount(target);
  });
}

/** unmount همه rootهای یک Map — هر root پس از microtask جدا می‌شود */
export function unmountAllEmbedRoots(roots: Map<HTMLElement, Root>): void {
  const pending = Array.from(roots.entries());
  roots.clear();
  for (const [host, root] of pending) {
    releaseEmbedRoot(host, root);
  }
}

/** @deprecated alias — releaseEmbedRoot */
export function scheduleRootUnmount(root: Root): void {
  deferAfterRender(() => {
    safeRootUnmount(root);
  });
}

/** @deprecated alias — unmountAllEmbedRoots */
export function scheduleUnmountEmbedRoots(roots: Map<HTMLElement, Root>): void {
  unmountAllEmbedRoots(roots);
}

/** آزادسازی همه hostهای تایم‌لاین محل — قبل از unmount شدن container توسط React legacy */
export function releaseAllLocationTimelineEmbedHosts(): void {
  if (typeof document === 'undefined') return;
  const hosts = document.querySelectorAll<HTMLElement>('.internship-location-flow-timeline-embed');
  hosts.forEach((host) => {
    releaseEmbedRootImmediate(host);
  });
}

/** حذف امن node از DOM — برای portalهای legacy */
export function safeRemoveChild(node: Node | null | undefined): void {
  if (!node || !node.parentNode) return;
  try {
    node.parentNode.removeChild(node);
  } catch {
    /* already removed */
  }
}
