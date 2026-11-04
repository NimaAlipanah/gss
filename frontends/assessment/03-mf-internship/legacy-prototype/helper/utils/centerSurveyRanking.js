/**
 * رتبه‌بندی مراکز بر اساس شاخص‌های نظرسنجی مرتبط با مرکز (q2–q6).
 * q7 (مهارت‌های جدید کسب‌شده) در برترین مراکز نمایش داده نمی‌شود.
 * هم‌تراز منطق TrainingCenterDetailPage / courseSurveyContent سرور (به‌جز q7 در UI رتبه‌بندی).
 */
var CENTER_RELATED_SURVEY_KEYS = {
  q2: true,
  q3: true,
  q4: true,
  q5: true,
  q6: true,
};

var STUDENT_CENTERS_LIST_MODES = [
  { key: 'school', label: 'مراکز مدارس' },
  { key: 'all', label: 'همه مراکز' },
  { key: 'best', label: 'برترین مراکز' },
];

var STUDENT_CENTERS_STATE_KEY = 'internship.centersBank.studentBestState';

/**
 * مخاطب ساب‌نویگ بانک مراکز (مراکز مدارس / همه / برترین):
 * مدیر واحد و هنرجو — همان الگوی تب.
 */
function isStudentCentersBestModeAudience(user) {
  if (!user || typeof ROLES === 'undefined') return false;
  return user.role === ROLES.MANAGER || user.role === ROLES.STUDENT;
}

/** Scope Redesign بانک مراکز: مدیر واحد. */
function isManagerUnitCentersBankRedesign(user) {
  return !!(user && typeof ROLES !== 'undefined' && user.role === ROLES.MANAGER);
}

/** Scope Redesign بانک مراکز: هنرجو — همان الگوی UI، بدون افزودن محتوای مدیر. */
function isStudentCentersBankRedesign(user) {
  return !!(user && typeof ROLES !== 'undefined' && user.role === ROLES.STUDENT);
}

function isCentersBankUiRedesign(user) {
  return isManagerUnitCentersBankRedesign(user) || isStudentCentersBankRedesign(user);
}

function centerRelatedSurveyQuestions() {
  var catalog =
    typeof SURVEY_QUESTIONS !== 'undefined' && Array.isArray(SURVEY_QUESTIONS)
      ? SURVEY_QUESTIONS
      : [];
  return catalog.filter(function (q) {
    return q && CENTER_RELATED_SURVEY_KEYS[String(q.key)];
  });
}

function rankingMetricOptions() {
  return [{ key: 'overall', label: 'امتیاز کلی' }].concat(
    centerRelatedSurveyQuestions().map(function (q) {
      return { key: String(q.key), label: String(q.label || q.key) };
    }),
  );
}

function rankingMetricLabel(metricKey) {
  var opts = rankingMetricOptions();
  for (var i = 0; i < opts.length; i++) {
    if (String(opts[i].key) === String(metricKey)) return opts[i].label;
  }
  return metricKey === 'overall' ? 'امتیاز کلی' : String(metricKey || '');
}

/** هم‌تراز TrainingCenterDetailPage — وضعیت کیفی میانگین ۰–۴ */
function rankingSurveyScoreTone(avg) {
  var n = Number(avg) || 0;
  if (n >= 3) return { status: 'مطلوب', tone: 'good' };
  if (n >= 2) return { status: 'نیازمند توجه', tone: 'warn' };
  if (n > 0) return { status: 'بحرانی', tone: 'bad' };
  return { status: 'بدون داده', tone: 'muted' };
}

function rankingSurveyQuestionIcon(key) {
  var k = String(key || '');
  if (k === 'q2') return 'build';
  if (k === 'q3') return 'verified_user';
  if (k === 'q4') return 'handshake';
  if (k === 'q5') return 'menu_book';
  if (k === 'q6') return 'conversion_path';
  if (k === 'q7') return 'trending_up';
  if (k === 'overall') return 'star';
  return 'query_stats';
}

function surveyScoreForMetric(center, metricKey) {
  var agg = center && center.surveyAggregate;
  if (!agg || !(Number(agg.respondentCount) > 0)) return null;
  if (!metricKey || metricKey === 'overall') {
    var overall = Number(agg.overallAvg);
    return isNaN(overall) ? null : overall;
  }
  var averages = Array.isArray(agg.averages) ? agg.averages : [];
  for (var i = 0; i < averages.length; i++) {
    if (String(averages[i].key) === String(metricKey)) {
      var avg = Number(averages[i].avg);
      return isNaN(avg) ? null : avg;
    }
  }
  return null;
}

function surveyRespondentCount(center) {
  var agg = center && center.surveyAggregate;
  return agg ? Number(agg.respondentCount) || 0 : 0;
}

function strongMetricTags(center, maxTags) {
  var agg = center && center.surveyAggregate;
  if (!agg || !Array.isArray(agg.averages)) return [];
  var limit = Math.max(1, Number(maxTags) || 3);
  return agg.averages
    .filter(function (a) {
      return Number(a.avg) >= 3;
    })
    .slice()
    .sort(function (a, b) {
      return Number(b.avg) - Number(a.avg);
    })
    .slice(0, limit)
    .map(function (a) {
      return { key: a.key, label: a.label, avg: a.avg };
    });
}

function rankCentersBySurveyMetric(centers, metricKey) {
  var list = Array.isArray(centers) ? centers.slice() : [];
  list = list.filter(function (c) {
    return surveyScoreForMetric(c, metricKey) != null;
  });
  list.sort(function (a, b) {
    var sa = surveyScoreForMetric(a, metricKey);
    var sb = surveyScoreForMetric(b, metricKey);
    if (sa !== sb) return sb - sa;
    var ca = surveyRespondentCount(a);
    var cb = surveyRespondentCount(b);
    if (ca !== cb) return cb - ca;
    return String(a.name || '').localeCompare(String(b.name || ''), 'fa', {
      numeric: true,
      sensitivity: 'base',
    });
  });
  return list;
}

function topRankedCenters(centers, metricKey, limit) {
  var n = Math.max(1, Number(limit) || 10);
  var ranked = rankCentersBySurveyMetric(centers, metricKey);
  return ranked.slice(0, n);
}

function resolveStudentMajorLabel(user) {
  if (!user) return '';
  return String(user.majorTitle || user.major || user.majorName || user.fieldOfStudy || '').trim();
}

function resolveStudentGradeLabel(user) {
  if (!user) return '';
  return String(user.grade || user.gradeTitle || user.baseGrade || '').trim();
}

function resolveStudentRegionLabel(user) {
  if (!user) return '';
  return String(user.region || user.regionName || '').trim();
}

function centerMatchesStudentMajor(center, majorLabel) {
  var major = String(majorLabel || '').trim();
  if (!major) return false;
  var majors = Array.isArray(center && center.majors) ? center.majors : [];
  for (var i = 0; i < majors.length; i++) {
    if (String(majors[i] || '').trim() === major) return true;
  }
  return false;
}

function guessActivityFieldFromMajor(majorLabel) {
  var m = String(majorLabel || '').trim();
  if (!m) return '';
  if (
    m.indexOf('کامپیوتر') >= 0 ||
    m.indexOf('نرم‌افزار') >= 0 ||
    m.indexOf('نرم افزار') >= 0 ||
    m.toLowerCase().indexOf('it') >= 0
  ) {
    return 'فناوری اطلاعات';
  }
  if (typeof MAJOR_TO_BRANCH !== 'undefined' && MAJOR_TO_BRANCH[m]) {
    var branch = MAJOR_TO_BRANCH[m];
    if (typeof MAJOR_BRANCH_LABEL_BY_VALUE !== 'undefined' && MAJOR_BRANCH_LABEL_BY_VALUE[branch]) {
      return String(MAJOR_BRANCH_LABEL_BY_VALUE[branch]);
    }
  }
  return '';
}

function readStudentCentersBankState() {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    var raw = sessionStorage.getItem(STUDENT_CENTERS_STATE_KEY);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) {
    return null;
  }
}

function writeStudentCentersBankState(state) {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(STUDENT_CENTERS_STATE_KEY, JSON.stringify(state || {}));
  } catch (e) {
    /* ignore quota */
  }
}

if (typeof window !== 'undefined') {
  window.CENTER_RELATED_SURVEY_KEYS = CENTER_RELATED_SURVEY_KEYS;
  window.STUDENT_CENTERS_LIST_MODES = STUDENT_CENTERS_LIST_MODES;
  window.isStudentCentersBestModeAudience = isStudentCentersBestModeAudience;
  window.rankingMetricOptions = rankingMetricOptions;
  window.rankingMetricLabel = rankingMetricLabel;
  window.rankingSurveyScoreTone = rankingSurveyScoreTone;
  window.rankingSurveyQuestionIcon = rankingSurveyQuestionIcon;
  window.surveyScoreForMetric = surveyScoreForMetric;
  window.surveyRespondentCount = surveyRespondentCount;
  window.strongMetricTags = strongMetricTags;
  window.rankCentersBySurveyMetric = rankCentersBySurveyMetric;
  window.topRankedCenters = topRankedCenters;
  window.resolveStudentMajorLabel = resolveStudentMajorLabel;
  window.resolveStudentGradeLabel = resolveStudentGradeLabel;
  window.resolveStudentRegionLabel = resolveStudentRegionLabel;
  window.centerMatchesStudentMajor = centerMatchesStudentMajor;
  window.guessActivityFieldFromMajor = guessActivityFieldFromMajor;
  window.readStudentCentersBankState = readStudentCentersBankState;
  window.writeStudentCentersBankState = writeStudentCentersBankState;
}
