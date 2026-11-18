"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { toFaDigits } from "@lims/shared";
import { useEffect, useState } from "react";

type Props = {
  value: number | null;
  href: string;
};

const R = 42;
const C = 2 * Math.PI * R;

export function SlaRadial({ value, href }: Props) {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);
  const pct = value == null ? null : Math.min(100, Math.max(0, value));
  const offset = pct == null ? C : C * (1 - pct / 100);

  useEffect(() => {
    if (reduce) {
      setReady(true);
      return;
    }
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [reduce, pct]);

  return (
    <article className="rd-kpi rd-kpi-sla">
      <span className="rd-kpi-label">نرخ پایبندی به مهلت</span>
      <div className="rd-sla-radial" role="img" aria-label={pct == null ? "پایبندی به مهلت — بدون داده" : `پایبندی به مهلت ${toFaDigits(pct)} درصد`}>
        <svg viewBox="0 0 108 108" className="rd-sla-svg" aria-hidden>
          <circle className="rd-sla-track" cx="54" cy="54" r={R} fill="none" strokeWidth="10" />
          <circle
            className="rd-sla-fill"
            cx="54"
            cy="54"
            r={R}
            fill="none"
            strokeWidth="10"
            strokeDasharray={C}
            strokeDashoffset={ready ? offset : C}
            strokeLinecap="round"
            transform="rotate(-90 54 54)"
          />
        </svg>
        <div className="rd-sla-center">
          <strong className="tabular">{pct == null ? "—" : `${toFaDigits(pct)}٪`}</strong>
          <span>پایبندی به مهلت</span>
        </div>
      </div>
      <Link className="rd-kpi-link" href={href}>جزئیات SLA</Link>
    </article>
  );
}
