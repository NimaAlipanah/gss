/** تبدیل میلادی → شمسی بدون وابستگی npm (هم‌تراز jalaali-js / shared-ui). */

function div(a: number, b: number): number {
  return ~~(a / b);
}
function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

const breaks = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
];

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { year: number; month: number; day: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { year: gy, month: gm, day: gd };
}

function jalCal(jy: number, withoutLeap: boolean): { gy: number; march: number; leap?: number } {
  const bl = breaks.length;
  let leapJ = -14;
  let jp = breaks[0]!;
  let jm: number;
  let jump = 0;
  let n: number;
  let i: number;

  if (jy < jp || jy >= breaks[bl - 1]!) {
    throw new Error('Invalid Jalaali year ' + jy);
  }

  for (i = 1; i < bl; i += 1) {
    jm = breaks[i]!;
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  const gy = jy + 621;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (withoutLeap) return { gy, march };

  let leap: number;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function d2j(jdn: number): { year: number; month: number; day: number } {
  const g = d2g(jdn);
  let jy = g.year - 621;
  const r = jalCal(jy, false);
  const jdn1f = g2d(g.year, 3, r.march);
  let k = jdn - jdn1f;
  let jd: number;
  let jm: number;

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { year: jy, month: jm, day: jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { year: jy, month: jm, day: jd };
}

function gregorianToJalali(
  gy: number,
  gm: number,
  gd: number,
): { year: number; month: number; day: number } {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliYearFromGregorian(gy: number, gm: number, gd: number): number {
  return gregorianToJalali(gy, gm, gd).year;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** تاریخ شمسی امروز (Asia/Tehran) به صورت YYYY/MM/DD با رقم لاتین. */
export function todayShamsiYmd(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const gy = Number(parts.find((p) => p.type === 'year')?.value);
  const gm = Number(parts.find((p) => p.type === 'month')?.value);
  const gd = Number(parts.find((p) => p.type === 'day')?.value);
  if (!Number.isFinite(gy) || !Number.isFinite(gm) || !Number.isFinite(gd)) {
    const j = gregorianToJalali(at.getFullYear(), at.getMonth() + 1, at.getDate());
    return `${j.year}/${pad2(j.month)}/${pad2(j.day)}`;
  }
  const j = gregorianToJalali(gy, gm, gd);
  return `${j.year}/${pad2(j.month)}/${pad2(j.day)}`;
}

/** سال جاری هجری شمسی (بر اساس تاریخ صدور، منطقهٔ تهران). */
export function currentShamsiYear(at: Date = new Date()): number {
  const ymd = todayShamsiYmd(at);
  return Number(ymd.slice(0, 4)) || gregorianToJalali(at.getFullYear(), at.getMonth() + 1, at.getDate()).year;
}
