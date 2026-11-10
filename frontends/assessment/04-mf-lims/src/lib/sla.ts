import { toPersianDigits } from "@/lib/persian";

export type SlaTone = "safe" | "warning" | "danger" | "expired";

export interface SlaSnapshot {
  elapsedHours: number;
  remainingHours: number;
  totalDaysElapsed: number;
  totalDaysRemaining: number;
  tone: SlaTone;
  label: string;
  totalLabel: string;
  isPulsing: boolean;
}

/** Manager-gate SLA color bands from PRD: green <24h, amber 24–40h, red >40h (of 48h). */
export function getManagerSlaTone(elapsedHours: number): SlaTone {
  if (elapsedHours >= 48) return "expired";
  if (elapsedHours > 40) return "danger";
  if (elapsedHours >= 24) return "warning";
  return "safe";
}

/** Expert SLA bands: green <48h, amber 48–64h, red >64h (of 72h). */
export function getExpertSlaTone(elapsedHours: number): SlaTone {
  if (elapsedHours >= 72) return "expired";
  if (elapsedHours > 64) return "danger";
  if (elapsedHours >= 48) return "warning";
  return "safe";
}

export function getTotalCycleTone(totalDaysElapsed: number): SlaTone {
  if (totalDaysElapsed >= 30) return "expired";
  if (totalDaysElapsed > 25) return "danger";
  if (totalDaysElapsed >= 20) return "warning";
  return "safe";
}

function formatHoursLabel(hours: number): string {
  if (hours < 1) return `کمتر از ${toPersianDigits(1)} ساعت`;
  if (hours < 24) return `${toPersianDigits(Math.max(0, Math.round(hours)))} ساعت`;
  const days = Math.floor(hours / 24);
  const rem = Math.round(hours % 24);
  if (rem === 0) return `${toPersianDigits(days)} روز`;
  return `${toPersianDigits(days)} روز و ${toPersianDigits(rem)} ساعت`;
}

export function buildSlaSnapshot(
  slaElapsedHours: number,
  totalDaysElapsed: number,
  mode: "manager" | "expert" = "manager",
): SlaSnapshot {
  const limit = mode === "manager" ? 48 : 72;
  const remainingHours = Math.max(0, limit - slaElapsedHours);
  const tone = mode === "manager" ? getManagerSlaTone(slaElapsedHours) : getExpertSlaTone(slaElapsedHours);
  const totalDaysRemaining = Math.max(0, 30 - totalDaysElapsed);
  const totalTone = getTotalCycleTone(totalDaysElapsed);

  const label =
    tone === "expired"
      ? "مهلت SLA به پایان رسیده"
      : `باقی‌مانده: ${formatHoursLabel(remainingHours)}`;

  const totalLabel =
    totalTone === "expired"
      ? "مهلت ۳۰ روزه منقضی شده"
      : `مهلت کل: ${toPersianDigits(totalDaysRemaining)} روز باقی‌مانده`;

  return {
    elapsedHours: slaElapsedHours,
    remainingHours,
    totalDaysElapsed,
    totalDaysRemaining,
    tone,
    label,
    totalLabel,
    isPulsing: tone === "danger",
  };
}
