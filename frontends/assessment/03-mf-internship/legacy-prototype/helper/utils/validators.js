// ===================== VALIDATION UTILITIES =====================
// Input validation functions

const ValidationUtils = {
  /**
   * Validate Iranian national ID (کد ملی)
   * @param {string} id - National ID
   * @returns {boolean} Is valid
   */
  validateNationalId(id) {
    return /^\d{10}$/.test(id);
  },

  /**
   * Validate Iranian phone number
   * @param {string} p - Phone number
   * @returns {boolean} Is valid
   */
  validatePhone(p) {
    return /^0\d{10}$/.test(p);
  },

  /**
   * Generate a random ID
   * @returns {string} Random ID
   */
  genId() {
    return Math.random().toString(36).substring(2, 11);
  }
};

/**
 * Validator functions for form validation
 */
const Validators = {
  required: v => v !== null && v !== undefined && String(v).trim() !== '',
  maxLength: max => v => !v || String(v).length <= max,
  minLength: min => v => v && String(v).length >= min,
  phone: v => !v || ValidationUtils.validatePhone(v),
  nationalId: v => !v || ValidationUtils.validateNationalId(v)
};

// Combined Utils object — uses wrapper functions so load order doesn't matter
const Utils = {
  today() { return DateUtils.today(); },
  formatPersianDate(date) { return DateUtils.formatPersianDate(date); },
  sanitize(v) { return Formatters.sanitize(v); },
  truncate(v, n) { return Formatters.truncate(v, n); },
  scoreColor(n) { return Formatters.scoreColor(n); },
  stars(n) { return Formatters.stars(n); },
  reportStatusPersian(s) { return Formatters.reportStatusPersian(s); },
  calcSupervisorScore(a, b, c) { return Calculations.calcSupervisorScore(a, b, c); },
  calcWorkshopScore(a, b) { return Calculations.calcWorkshopScore(a, b); },
  calcFinalScore(a, b) { return Calculations.calcFinalScore(a, b); },
  GRADE_PASS_MIN_SCORE: Calculations.GRADE_PASS_MIN_SCORE,
  isGradePassing(continuous, competency) { return Calculations.isGradePassing(continuous, competency); },
  validateNationalId(id) { return ValidationUtils.validateNationalId(id); },
  validatePhone(p) { return ValidationUtils.validatePhone(p); },
  genId() { return ValidationUtils.genId(); }
};
