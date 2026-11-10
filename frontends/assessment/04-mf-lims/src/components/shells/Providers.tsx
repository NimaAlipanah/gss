import type { ReactNode } from "react";

import { ToastHost } from "@/components/ui/toast";

/** Shell wrappers live in route layouts; keep Providers thin. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ToastHost />
    </>
  );
}
