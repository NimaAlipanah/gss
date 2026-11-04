// ===================== CALCULATION UTILITIES =====================
// Score calculations and mathematical operations

const Calculations = {
  /**
   * Calculate supervisor score component
   * Formula: (technicalActivity + reportQuality + attendance) × 5 / 3
   * Max: 15 points
   * @param {number} t - Technical activity score (0-5)
   * @param {number} r - Report quality score (0-5)
   * @param {number} a - Attendance score (0-5)
   * @returns {number} Calculated supervisor score
   */
  calcSupervisorScore(t, r, a) {
    return Math.round(((t + r + a) * 5 / 3) * 100) / 100;
  },

  /**
   * Calculate workshop manager score component
   * Formula: (technicalActivity + attendance) × 5 / 3
   * Max: 5 points
   * @param {number} t - Technical activity score (0-5)
   * @param {number} a - Attendance score (0-5)
   * @returns {number} Calculated workshop score
   */
  calcWorkshopScore(t, a) {
    return Math.round(((t + a) * 5 / 6) * 100) / 100;
  },

  /**
   * رند به بالای نمرهٔ کل تا ربع نمره (۰٫۲۵).
   * عدد صحیح و ربع‌های دقیق تغییر نمی‌کنند.
   */
  roundTotalScoreUp(score) {
    var n = Number(score);
    if (!Number.isFinite(n)) return 0;
    var clamped = Math.min(20, Math.max(0, n));
    var cents = Math.round(clamped * 100);
    var whole = Math.floor(cents / 100);
    var frac = cents - whole * 100;
    if (frac === 0) return whole;
    if (frac <= 25) return Math.min(20, whole + 0.25);
    if (frac <= 50) return Math.min(20, whole + 0.5);
    if (frac <= 75) return Math.min(20, whole + 0.75);
    return Math.min(20, whole + 1);
  },

  /**
   * Calculate final score
   * Formula: roundTotalScoreUp(supervisorScore + workshopScore)
   * Max: 20 points
   * @param {number} sup - Supervisor score
   * @param {number} ws - Workshop score
   * @returns {number} Final score
   */
  calcFinalScore(sup, ws) {
    var raw = Math.round((Number(sup) + Number(ws)) * 100) / 100;
    if (!Number.isFinite(raw)) return 0;
    return Calculations.roundTotalScoreUp(raw);
  },

  /** حداقل نمره برای قبولی (Appendix 2) */
  GRADE_PASS_MIN_SCORE: 12,

  isGradePassing(continuousScore, competencyAttained) {
    var competency = competencyAttained !== false;
    return competency && Number(continuousScore) >= Calculations.GRADE_PASS_MIN_SCORE;
  },
};
