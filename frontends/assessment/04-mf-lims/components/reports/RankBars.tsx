"use client";

import { toFaDigits } from "@lims/shared";

export type RankItem = { label: string; value: number };

type Props = {
  items: RankItem[];
  maxItems?: number;
};

export function RankBars({ items, maxItems = 6 }: Props) {
  const ranked = [...items].sort((a, b) => b.value - a.value).slice(0, maxItems);
  const max = Math.max(1, ...ranked.map((item) => item.value));

  if (!ranked.length) return null;

  return (
    <ul className="rd-rank" aria-label="رتبه‌بندی کارشناسان">
      {ranked.map((item, index) => {
        const pct = Math.round((item.value / max) * 100);
        const hero = index === 0;
        return (
          <li key={`${item.label}-${index}`} className={hero ? "rd-rank-item hero" : "rd-rank-item"}>
            <div className="rd-rank-meta">
              <span className={`rd-rank-num tabular${hero ? " gold" : ""}`}>{toFaDigits(index + 1)}</span>
              <span className="rd-rank-name" title={item.label}>{item.label}</span>
              <strong className="rd-rank-val tabular">{toFaDigits(item.value)}</strong>
            </div>
            <div className="rd-rank-track" aria-hidden>
              <div className="rd-rank-fill" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
