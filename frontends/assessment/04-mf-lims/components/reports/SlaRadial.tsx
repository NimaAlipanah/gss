"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { toFaDigits } from "@lims/shared";
import { useEffect, useState } from "react";

type Props = {
  value: number | null;
  href: string;
  index?: string;
};

const R = 48;
const C = 2 * Math.PI * R;

export function SlaRadial({ value, href, index }: Props) {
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
      <div className="rd-kpi-top">
        {index ? <span className="rd-kpi-index" aria-hidden>{index}</span> : null}
        <span className="rd-kpi-label">نرخ پایبندی به مهلت</span>
      </div>
      <div
        className="rd-sla-radial"
        role="img"
        aria-label={pct == null ? "پایبندی به مهلت — بدون داده" : `پایبندی به مهلت ${toFaDigits(pct)} درصد`}
      >
        <svg viewBox="0 0 120 120" className="rd-sla-svg" aria-hidden>
          <circle className="rd-sla-track" cx="60" cy="60" r={R} fill="none" strokeWidth="12" />
          <circle
            className="rd-sla-fill"
            cx="60"
            cy="60"
            r={R}
            fill="none"
            strokeWidth="12"
            strokeDasharray={C}
            strokeDashoffset={ready ? offset : C}
            strokeLinecap="round"
            transform="rotate(-90 60 60)"
          />
        </svg>
        <div className="rd-sla-center">
          <strong className="tabular">{pct == null ? "—" : `${toFaDigits(pct)}٪`}</strong>
          <span>پایبندی</span>
        </div>
      </div>
      <Link className="rd-kpi-cta" href={href}>جزئیات SLA</Link>
    </article>
  );
}
