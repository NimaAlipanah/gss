import { useLocation } from "react-router-dom";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import {
  PageSkeleton,
  resolveSkeletonVariant,
  type SkeletonVariant,
} from "@/components/skeletons/PageSkeletons";

const MIN_VISIBLE_MS = 380;

/**
 * Glassy route skeleton without unmounting the active tree.
 * Previous bug: replacing `children` on click-capture aborted Next.js
 * client navigations (system tabs bounced back to SLA settings).
 */
export function RouteSkeletonGate({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const [busy, setBusy] = useState(false);
  const [variant, setVariant] = useState<SkeletonVariant>(() =>
    resolveSkeletonVariant(pathname),
  );
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownAt = useRef(0);
  const pathRef = useRef(pathname);

  const clearHideTimer = () => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  const begin = (nextPath: string) => {
    clearHideTimer();
    setVariant(resolveSkeletonVariant(nextPath));
    shownAt.current = Date.now();
    setBusy(true);
  };

  const scheduleHide = () => {
    clearHideTimer();
    const elapsed = Date.now() - shownAt.current;
    const wait = Math.max(0, MIN_VISIBLE_MS - elapsed);
    hideTimer.current = setTimeout(() => {
      setBusy(false);
      hideTimer.current = null;
    }, wait);
  };

  useLayoutEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    begin(pathname);
    scheduleHide();
    return clearHideTimer;
  }, [pathname]);

  useEffect(() => {
    const onClickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      try {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === window.location.pathname && url.search === window.location.search) {
          return;
        }
        // Overlay only — never unmount the clicked <Link>.
        begin(url.pathname);
      } catch {
        /* ignore */
      }
    };

    document.addEventListener("click", onClickCapture, true);
    return () => document.removeEventListener("click", onClickCapture, true);
  }, []);

  return (
    <div className="relative min-h-[12rem]">
      <div
        className={busy ? "invisible pointer-events-none select-none" : undefined}
        aria-hidden={busy || undefined}
      >
        {children}
      </div>
      {busy ? (
        <div className="absolute inset-0 z-10 bg-background/70 backdrop-blur-[2px]">
          <PageSkeleton variant={variant} />
        </div>
      ) : null}
    </div>
  );
}
