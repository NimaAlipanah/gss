import type { KeyboardEvent, MouseEvent } from "react";

/** True when click landed on control that should keep its own behavior. */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("a, button, input, textarea, select, label, summary, [data-no-row-nav]"),
  );
}

/** Spread onto `<tr>` / `<article>` so whole row opens the same page as the name link. */
export function rowNavHandlers(href: string, push: (href: string) => void) {
  return {
    className: "row-nav",
    role: "link" as const,
    tabIndex: 0,
    onClick: (event: MouseEvent) => {
      if (isInteractiveTarget(event.target)) return;
      push(href);
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (isInteractiveTarget(event.target)) return;
      event.preventDefault();
      push(href);
    },
  };
}
