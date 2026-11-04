const FA_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
] as const;

function toPersianDigits(s: string): string {
  return s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] ?? d);
}

/** فرمت تاریخ/ساعت فارسی برای نود `datetime-card`. */
export function formatPersianDatetimeCard(now: Date) {
  let dateLabel = '';
  try {
    dateLabel = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    dateLabel = now.toLocaleDateString('fa-IR');
  }

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const timeLabel = toPersianDigits(`${hh}:${mm}`);
  const weekdayLabel = FA_WEEKDAYS[now.getDay()] ?? '';

  return { dateLabel, timeLabel, weekdayLabel };
}
