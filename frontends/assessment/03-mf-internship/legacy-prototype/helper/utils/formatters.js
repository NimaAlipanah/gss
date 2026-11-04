// ===================== FORMATTING UTILITIES =====================
// String formatting, sanitization, and display helpers

const _PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const _ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const Formatters = {
  /**
   * Convert Latin digits to Persian digits for display
   * @param {string|number} value
   * @returns {string}
   */
  toPersianDigits(value) {
    if (value == null) return '';
    return String(value).replace(/\d/g, function (d) {
      return _PERSIAN_DIGITS[Number(d)] || d;
    });
  },

  /** تبدیل ارقام لاتین به فارسی در متن نمایشی — برای داشبورد و UI */
  formatDigits(value) {
    if (value == null || value === '') return value;
    return Formatters.toPersianDigits(value);
  },

  /**
   * Normalize Persian/Arabic digits to Latin for storage and validation
   * @param {string|number} value
   * @returns {string}
   */
  toEnglishDigits(value) {
    if (value == null) return '';
    return String(value).replace(/[۰-۹٠-٩]/g, function (ch) {
      var faIndex = _PERSIAN_DIGITS.indexOf(ch);
      if (faIndex >= 0) return String(faIndex);
      var arIndex = _ARABIC_DIGITS.indexOf(ch);
      return arIndex >= 0 ? String(arIndex) : ch;
    });
  },

  /**
   * کد ملی: ارقام فارسی/عربی/انگلیسی → فقط رقم انگلیسی، حداکثر ۱۰ رقم
   * @param {unknown} value
   * @returns {string}
   */
  normalizeNationalIdDigits(value) {
    return Formatters.toEnglishDigits(value).replace(/\D/g, '').slice(0, 10);
  },

  /**
   * Display helper — dates/times via DateUtils; other values with Persian digits
   * @param {unknown} value
   * @param {{ kind?: 'datetime'|'date'|'time'|'text' }} [opts]
   * @returns {string}
   */
  displayValue(value, opts) {
    if (value == null || value === '') return '—';
    var kind = (opts && opts.kind) || 'auto';
    if (kind === 'datetime' || kind === 'date' || kind === 'time') {
      if (typeof DateUtils === 'undefined') return Formatters.toPersianDigits(value);
      if (kind === 'date') return DateUtils.formatDisplayDate(value);
      if (kind === 'time') return DateUtils.formatDisplayTime(value);
      return DateUtils.formatDisplayDateTime(value);
    }
    var raw = String(value).trim();
    if (!raw) return '—';
    if (kind === 'auto') {
      if (/^\d{4}-\d{2}-\d{2}/.test(raw) && typeof DateUtils !== 'undefined') {
        return DateUtils.formatDisplayDateTime(raw);
      }
      if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) {
        return Formatters.toPersianDigits(raw);
      }
    }
    return Formatters.toPersianDigits(raw);
  },

  /**
   * Sanitize user input to prevent XSS
   * @param {string} str - Input string
   * @returns {string} Sanitized string
   */
  sanitize(str) {
    if (!str) return '';
    return String(str).trim().replace(/[<>]/g, '');
  },

  /**
   * Truncate long strings with ellipsis
   * @param {string} str - Input string
   * @param {number} len - Maximum length
   * @returns {string} Truncated string
   */
  truncate(str, len = 60) {
    if (!str) return '';
    return str.length > len ? str.slice(0, len) + '...' : str;
  },

  /**
   * Short label for table cells; full text is shown on hover via data-tooltip.
   * @param {string} str
   * @param {number} len
   * @returns {{ display: string, full: string, truncated: boolean }}
   */
  truncateForTableCell(str, len = 40) {
    var s = str == null ? '' : String(str).trim();
    if (!s) return { display: '—', full: '', truncated: false };
    if (s.length <= len) return { display: s, full: s, truncated: false };
    return { display: s.slice(0, len) + '…', full: s, truncated: true };
  },

  /**
   * Get color class for score display
   * @param {number} n - Score value
   * @returns {string} Tailwind color class
   */
  scoreColor(n) {
    if (n >= 17) return 'text-green-600';
    if (n >= 14) return 'text-blue-600';
    if (n >= 10) return 'text-yellow-600';
    return 'text-red-600';
  },

  /**
   * Render star rating
   * @param {number} n - Rating 0-5
   * @returns {string} Star string
   */
  stars(n) {
    return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
  },

  /**
   * Convert report status to Persian label
   * @param {string} status - Status key
   * @returns {string} Persian label
   */
  reportStatusPersian(status) {
    const map = {
      draft: 'پیش‌نویس',
      submitted: 'ارسال شده',
      viewed_by_supervisor: 'مشاهده شده',
      approved: 'تأیید شده'
    };
    return map[status] || status;
  },

  /**
   * برچسب نمایشی مدرسه: «نام (کد local_id)» — فقط UI؛ فیلد school خام برای مقایسه بماند.
   * @param {string} name
   * @param {string|number|null|undefined} localId
   * @returns {string}
   */
  formatSchoolNameWithLocalId(name, localId) {
    var n = name == null ? '' : String(name).trim();
    var raw = localId == null ? '' : String(localId).trim();
    var code = raw ? Formatters.toPersianDigits(raw) : '';
    if (n && code) return n + ' (' + code + ')';
    if (n) return n;
    if (code) return code;
    return '';
  }
};

/** shorthand for Persian digit display — shared across wizard/flow pages */
function fa(value) {
  return Formatters && Formatters.toPersianDigits
    ? Formatters.toPersianDigits(value)
    : value;
}
