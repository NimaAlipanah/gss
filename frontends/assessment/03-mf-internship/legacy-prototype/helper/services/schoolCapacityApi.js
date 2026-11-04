/**
 * رشته‌های مدرسه از سیدا (پروکسی سرویس کارورزی) — SchoolId = local_id مدرسه.
 * کش به scope مدرسه و سال تحصیلی وابسته است؛ ظرفیت اجتماع ضمن‌سال و تابستان است.
 */
var SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA = "خطا در ارتباط با سرویس مدرسه";
var SIDA_SCHOOL_MAJORS_EMPTY_FOR_GRADES_11_12_FA =
  "در سیدا برای پایه یازدهم و دوازدهم رشته‌ای دریافت نشد.";
var GATEWAY_ACCESS_DENIED_MARKERS = [
  "شما دسترسی به این مسیر را ندارید",
  "دسترسی به این مسیر مجاز نیست",
];
var GATEWAY_ACCESS_RETRY_ATTEMPTS = 3;
var GATEWAY_ACCESS_RETRY_DELAY_MS = 350;

function isGatewayAccessDeniedMessage(message) {
  var m = String(message || "").trim();
  for (var i = 0; i < GATEWAY_ACCESS_DENIED_MARKERS.length; i += 1) {
    if (m.indexOf(GATEWAY_ACCESS_DENIED_MARKERS[i]) >= 0) return true;
  }
  return false;
}

function refreshInternshipGatewaySession() {
  return fetch("/api/v1/sso/me/internship", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  }).catch(function () { return null; });
}

function delayMs(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function fetchWithGatewayAccessRetry(doFetch, attempt) {
  var nextAttempt = attempt || 1;
  return doFetch().catch(function (err) {
    if (!isGatewayAccessDeniedMessage(err && err.message) || nextAttempt >= GATEWAY_ACCESS_RETRY_ATTEMPTS) {
      throw err;
    }
    return refreshInternshipGatewaySession()
      .then(function () { return delayMs(GATEWAY_ACCESS_RETRY_DELAY_MS); })
      .then(function () { return fetchWithGatewayAccessRetry(doFetch, nextAttempt + 1); });
  });
}

var schoolCapacityCache = {};
var schoolCapacityInflight = {};
var SCHOOL_CAPACITY_TTL_MS = 120000;

function schoolCapacityScopeKey(opts) {
  var scope =
    opts && opts.schoolScope
      ? String(opts.schoolScope)
      : opts && opts.orgPath
        ? String(opts.orgPath)
        : "";
  return scope.trim();
}

function schoolCapacityCacheKey(opts) {
  var academicYear = opts && opts.academicYear ? String(opts.academicYear) : "";
  var schoolScope = schoolCapacityScopeKey(opts) || "*";
  return schoolScope + "|union|" + academicYear;
}

function clearSchoolCapacityCache() {
  schoolCapacityCache = {};
  schoolCapacityInflight = {};
}

if (typeof window !== "undefined") {
  window.__INTERNSHIP_CLEAR_SCHOOL_CAPACITY_CACHE__ = clearSchoolCapacityCache;
}

function fetchSchoolCapacityMajors(opts) {
  var key = schoolCapacityCacheKey(opts);
  var forceRefresh = opts && opts.forceRefresh;
  if (!forceRefresh) {
    var hit = schoolCapacityCache[key];
    if (hit && (Date.now() - hit.at) < SCHOOL_CAPACITY_TTL_MS) {
      return Promise.resolve(hit.data);
    }
  } else {
    delete schoolCapacityCache[key];
  }
  if (schoolCapacityInflight[key]) return schoolCapacityInflight[key];

  var periodType = opts && opts.periodType ? String(opts.periodType) : "during_year";
  var academicYear = opts && opts.academicYear ? String(opts.academicYear) : "";
  var qs = new URLSearchParams();
  qs.set("periodType", periodType);
  if (academicYear) qs.set("academicYear", academicYear);

  schoolCapacityInflight[key] = fetchWithGatewayAccessRetry(function () {
    return fetch("/api/v1/internship/school-capacity?" + qs.toString(), {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    }).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || !body || body.ok === false) {
          var msg =
            (body && body.message) ||
            (res.status === 403 ? "شما دسترسی به این مسیر را ندارید." : "") ||
            SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA;
          throw new Error(msg);
        }
        var data = body.data || {};
        if (data.majorLabels) setSidaMajorLabelsCache(data.majorLabels);
        return data;
      });
    });
  })
    .then(function (data) {
      schoolCapacityCache[key] = { at: Date.now(), data: data };
      return data;
    })
    .finally(function () {
      delete schoolCapacityInflight[key];
    });

  return schoolCapacityInflight[key];
}

var sidaMajorLabelsInflight = {};

function fetchSidaMajorLabels(ids) {
  var list = Array.isArray(ids) ? ids : [];
  var uniq = Array.from(
    new Set(list.map(function (id) { return String(id || "").trim(); }).filter(Boolean)),
  );
  if (!uniq.length) return Promise.resolve({});
  var qs = uniq.map(encodeURIComponent).join(",");
  if (sidaMajorLabelsInflight[qs]) return sidaMajorLabelsInflight[qs];
  sidaMajorLabelsInflight[qs] = fetchWithGatewayAccessRetry(function () {
    return fetch("/api/v1/internship/majors/labels?ids=" + qs, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    }).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || !body || body.ok === false) {
          var msg =
            (body && body.message) ||
            (res.status === 403 ? "شما دسترسی به این مسیر را ندارید." : "") ||
            "خطا در دریافت برچسب رشته‌ها";
          throw new Error(msg);
        }
        var labels = body.data || {};
        setSidaMajorLabelsCache(labels);
        return labels;
      });
    });
  })
    .finally(function () {
      delete sidaMajorLabelsInflight[qs];
    });
  return sidaMajorLabelsInflight[qs];
}
