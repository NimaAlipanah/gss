// ===================== DATE UTILITIES =====================
// Persian (Jalali) calendar + Asia/Tehran — نمایش یکدست تاریخ/ساعت

var TEHRAN_TZ = 'Asia/Tehran';
var PERSIAN_LOCALE = 'fa-IR-u-ca-persian';

function _toFaDigits(str) {
  return String(str).replace(/\d/g, function (digit) {
    return '۰۱۲۳۴۵۶۷۸۹'[Number(digit)] || digit;
  });
}

function _formatPersianIntl(date, withTime, withSeconds) {
  if (!withTime) {
    return _toFaDigits(new Intl.DateTimeFormat(PERSIAN_LOCALE, {
      timeZone: TEHRAN_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date));
  }
  var datePart = new Intl.DateTimeFormat(PERSIAN_LOCALE, {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  var timeOpts = {
    timeZone: TEHRAN_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  };
  if (withSeconds) timeOpts.second = '2-digit';
  var timePart = new Intl.DateTimeFormat('en-GB', timeOpts).format(date);
  return _toFaDigits(datePart + '، ' + timePart);
}

function _isUtcApiIsoWithoutZone(raw) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/i.test(raw);
}

function _parseInstantToUtcMs(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    var t = value.getTime();
    return isNaN(t) ? null : t;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  var raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return null;
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    var parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (/^\d{4}-\d{2}-\d{2}\s/.test(raw)) {
    var wallPg = raw.replace(' ', 'T');
    var msPg = Date.parse(wallPg + '+03:30');
    return Number.isNaN(msPg) ? null : msPg;
  }
  if (_isUtcApiIsoWithoutZone(raw)) {
    var msUtc = Date.parse(raw + 'Z');
    return Number.isNaN(msUtc) ? null : msUtc;
  }
  var wallStr = raw.replace(' ', 'T');
  var msWall = Date.parse(wallStr + '+03:30');
  return Number.isNaN(msWall) ? null : msWall;
}

function _normalizeInstant(value) {
  var ms = _parseInstantToUtcMs(value);
  return ms == null ? null : new Date(ms).toISOString();
}

function _coerceInstant(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    var dn = new Date(value);
    return isNaN(dn.getTime()) ? null : dn;
  }
  var raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return null;
  if (/^\d+$/.test(raw) && raw.length >= 10) {
    var dt = new Date(Number(raw));
    return isNaN(dt.getTime()) ? null : dt;
  }
  var norm = _normalizeInstant(raw);
  if (norm) {
    var dNorm = new Date(norm);
    return isNaN(dNorm.getTime()) ? null : dNorm;
  }
  var d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

const DateUtils = {
  /**
   * Convert Gregorian date to Jalali (Persian) calendar
   * Uses the 33-year cycle algorithm
   * @param {number} gy - Gregorian year
   * @param {number} gm - Gregorian month (1-12)
   * @param {number} gd - Gregorian day
   * @returns {number[]} [jy, jm, jd]
   */
  toJalali(gy, gm, gd) {
    var g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var gy2 = (gm > 2) ? (gy + 1) : gy;
    var days = 355666 + (365 * gy) + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g_d_m[gm - 1];
    var jy = -1595 + (33 * Math.floor(days / 12053));
    days = days % 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      jy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    var jm, jd;
    if (days < 186) {
      jm = 1 + Math.floor(days / 31);
      jd = 1 + (days % 31);
    } else {
      jm = 7 + Math.floor((days - 186) / 30);
      jd = 1 + ((days - 186) % 30);
    }
    return [jy, jm, jd];
  },

  /** امروز — شمسی، بر اساس ساعت تهران */
  today() {
    return DateUtils.formatDisplayDate(new Date());
  },

  formatPersianDate(date) {
    return DateUtils.formatDisplayDate(date);
  },

  /** اکنون — تاریخ و ساعت شمسی تهران */
  nowTimestamp() {
    return DateUtils.formatDisplayDateTime(new Date());
  },

  /**
   * نمایش استاندارد تاریخ+ساعت (شمسی + Asia/Tehran)
   * ISO · timestamp · رشتهٔ شمسی
   */
  formatDisplayDateTime(value) {
    if (value == null || value === '') return '—';
    var raw = String(value).trim();
    if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return _toFaDigits(raw);
    var ms = _parseInstantToUtcMs(raw);
    if (ms == null) return raw ? _toFaDigits(raw) : '—';
    return _formatPersianIntl(new Date(ms), true, true);
  },

  /** فقط تاریخ شمسی */
  formatDisplayDate(value) {
    if (value == null || value === '') return '—';
    var raw = String(value).trim();
    if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return _toFaDigits(raw.split(/\s+/)[0]);
    var d = _coerceInstant(value);
    if (!d && /^\d{4}-\d{2}-\d{2}/.test(raw)) d = _coerceInstant(raw + 'T12:00:00+03:30');
    if (!d) return raw ? _toFaDigits(raw) : '—';
    return _formatPersianIntl(d, false, false);
  },

  /** فقط ساعت (تهران) */
  formatDisplayTime(value) {
    var d = value != null ? _coerceInstant(value) : new Date();
    if (!d) return '—';
    return _toFaDigits(new Intl.DateTimeFormat(PERSIAN_LOCALE, {
      timeZone: TEHRAN_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d));
  },

  /** @deprecated — از formatDisplayDateTime استفاده کنید */
  isoToJalali(iso) {
    return DateUtils.formatDisplayDateTime(iso);
  },

  /** نرمال‌سازی instant برای sort/compare — خروجی ISO UTC */
  normalizeInstantForDisplay(value) {
    return _normalizeInstant(value);
  },

  hoursElapsedSince(jalaliDateStr) {
    if (!jalaliDateStr) return 0;
    var nowMs = Date.now();

    if (typeof jalaliDateStr === 'number' && Number.isFinite(jalaliDateStr)) {
      return Math.max(0, (nowMs - jalaliDateStr) / 3600000);
    }

    if (jalaliDateStr instanceof Date) {
      return Math.max(0, (nowMs - jalaliDateStr.getTime()) / 3600000);
    }

    if (typeof jalaliDateStr !== 'string') return 0;

    var raw = jalaliDateStr.trim();
    if (!raw) return 0;

    if (/^\d+$/.test(raw)) {
      var num = Number(raw);
      if (!Number.isNaN(num)) return Math.max(0, (nowMs - num) / 3600000);
    }

    var jalaliMatch = raw.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/);
    if (jalaliMatch) {
      var jy = Number(jalaliMatch[1]);
      var jm = Number(jalaliMatch[2]);
      var jd = Number(jalaliMatch[3]);
      var sh = jalaliMatch[4] != null ? Number(jalaliMatch[4]) : 0;
      var sm = jalaliMatch[5] != null ? Number(jalaliMatch[5]) : 0;

      var isLikelyJalali = jy >= 1300 && jy <= 1700;
      var validDate = jm >= 1 && jm <= 12 && jd >= 1 && jd <= 31;
      var validTime = sh >= 0 && sh <= 23 && sm >= 0 && sm <= 59;
      if (isLikelyJalali && validDate && validTime) {
        var todayStr = DateUtils.today();
        var todayParts = todayStr.replace(/[۰-۹]/g, function (ch) {
          return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch));
        }).split('/').map(Number);
        if (todayParts.length < 3 || todayParts.some(function (p) { return Number.isNaN(p); })) return 0;
        var nowTime = DateUtils.formatDisplayTime(new Date()).replace(/[۰-۹]/g, function (ch) {
          return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch));
        });
        var nowParts = nowTime.split(':').map(Number);
        var nowHours = nowParts[0] || 0;
        var nowMinutes = nowParts[1] || 0;
        var dayDiff = (todayParts[0] - jy) * 365 +
                      (todayParts[1] - jm) * 30 +
                      (todayParts[2] - jd);
        var hourDiff = (nowHours - sh) + (nowMinutes - sm) / 60;
        return Math.max(0, dayDiff * 24 + hourDiff);
      }
    }

    var parsedMs = Date.parse(raw);
    if (!Number.isNaN(parsedMs)) {
      return Math.max(0, (nowMs - parsedMs) / 3600000);
    }

    return 0;
  }
};
