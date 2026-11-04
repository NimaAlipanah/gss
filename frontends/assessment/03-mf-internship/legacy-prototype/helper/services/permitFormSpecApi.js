// ===================== PERMIT FORM SPEC (runtime bridge) =====================
// UI legacy حفظ می‌شود؛ label / options / validation از اسپک Flow Runtime می‌آید.

var PERMIT_FORM_SPEC_READY_EVENT = "internship:permit-form-spec-ready";

var PERIOD_HINTS = {
  during_year: "برای اجرای دوره در بازه آموزشی سال تحصیلی.",
  summer: "برای دوره‌های تابستانی و برنامه‌های فشرده.",
};

var LOCATION_HINTS = {
  inside_school: "برای برگزاری داخل فضای هنرستان و کارگاه‌های مدرسه.",
  outside_school: "برای اجرای برنامه در کارگاه یا مرکز بیرون از هنرستان.",
};

var FALLBACK_TITLE_LIMITS = { min: 8, max: 120 };
var FALLBACK_DESCRIPTION_LIMITS = { min: 30, max: 500 };
var FALLBACK_CASE_LIMITS = {
  caseTitle: { min: 5, max: 120 },
  caseDescription: { min: 10, max: 500 },
};

function getRuntimeApi() {
  if (typeof window === "undefined") return null;
  var root = window.__INTERNSHIP__ || {};
  return root.permitFormSpecApi || null;
}

function withHints(options, hintsMap) {
  return (options || []).map(function (item) {
    return Object.assign({}, item, {
      hint: hintsMap[item.value] || item.hint || "",
    });
  });
}

var PermitFormSpecApi = {
  READY_EVENT: PERMIT_FORM_SPEC_READY_EVENT,

  isReady: function () {
    return !!getRuntimeApi() && getRuntimeApi().ready === true;
  },

  onReady: function (callback) {
    if (typeof window === "undefined") return function () {};
    if (PermitFormSpecApi.isReady()) {
      callback();
    }
    var handler = function () {
      callback();
    };
    window.addEventListener(PERMIT_FORM_SPEC_READY_EVENT, handler);
    return function () {
      window.removeEventListener(PERMIT_FORM_SPEC_READY_EVENT, handler);
    };
  },

  getMaxItems: function () {
    var api = getRuntimeApi();
    return api && api.maxItems ? api.maxItems : 10;
  },

  getCaseFieldLabel: function (fieldId, fallback) {
    var api = getRuntimeApi();
    return api ? api.getCaseFieldLabel(fieldId, fallback) : fallback;
  },

  getCaseFieldPlaceholder: function (fieldId, fallback) {
    var api = getRuntimeApi();
    return api ? api.getCaseFieldPlaceholder(fieldId, fallback) : fallback;
  },

  getCaseFieldLimits: function (fieldId) {
    var api = getRuntimeApi();
    var fb = FALLBACK_CASE_LIMITS[fieldId] || {};
    return api ? api.getCaseFieldLimits(fieldId, fb) : fb;
  },

  getPermitFieldLabel: function (fieldId, fallback) {
    var api = getRuntimeApi();
    return api ? api.getPermitFieldLabel(fieldId, fallback) : fallback;
  },

  getPermitFieldPlaceholder: function (fieldId, fallback) {
    var api = getRuntimeApi();
    return api ? api.getPermitFieldPlaceholder(fieldId, fallback) : fallback;
  },

  getPermitFieldHelp: function (fieldId, fallback) {
    var api = getRuntimeApi();
    return api ? api.getPermitFieldHelp(fieldId, fallback) : fallback;
  },

  getPermitFieldLimits: function (fieldId) {
    var api = getRuntimeApi();
    var fb =
      fieldId === "planTitle"
        ? FALLBACK_TITLE_LIMITS
        : fieldId === "description"
          ? FALLBACK_DESCRIPTION_LIMITS
          : {};
    return api ? api.getPermitFieldLimits(fieldId, fb) : fb;
  },

  getPeriodTypeOptions: function () {
    var api = getRuntimeApi();
    var base = api
      ? api.getPermitFieldOptions("periodType", {})
      : PERIOD_TYPES.slice();
    if (!base.length) base = PERIOD_TYPES.slice();
    return withHints(base, PERIOD_HINTS);
  },

  getLocationScopeOptions: function () {
    var api = getRuntimeApi();
    var base = api
      ? api.getPermitFieldOptions("locationScope", {})
      : LOCATION_SCOPES.slice();
    if (!base.length) base = LOCATION_SCOPES.slice();
    return withHints(base, LOCATION_HINTS);
  },

  getPermitOptionLabel: function (fieldId, value, fallbackOptions) {
    var list = Array.isArray(fallbackOptions) ? fallbackOptions : [];
    var hit = list.find(function (item) {
      return String(item && item.value || "") === String(value || "");
    });
    var staticLabel = (hit && hit.label) || "";
    var api = getRuntimeApi();
    if (api) {
      var fromApi = api.getPermitOptionLabel(fieldId, value, staticLabel);
      if (fromApi && fromApi !== value) return fromApi;
      if (staticLabel) return staticLabel;
      return fromApi || value || "—";
    }
    return staticLabel || value || "—";
  },

  validateCase: function (values) {
    var api = getRuntimeApi();
    if (api) return api.validateCase(values);
    var errors = {};
    var title = String((values && values.caseTitle) || "").trim();
    var description = String((values && values.caseDescription) || "").trim();
    if (!title || title.length < FALLBACK_CASE_LIMITS.caseTitle.min) {
      errors.caseTitle = "عنوان پرونده باید حداقل " + FALLBACK_CASE_LIMITS.caseTitle.min + " کاراکتر باشد.";
    }
    if (!description || description.length < FALLBACK_CASE_LIMITS.caseDescription.min) {
      errors.caseDescription = "توضیحات پرونده باید حداقل " + FALLBACK_CASE_LIMITS.caseDescription.min + " کاراکتر باشد.";
    }
    return errors;
  },

  caseSubmitMessages: function (values) {
    var api = getRuntimeApi();
    if (api && api.caseValidationMessages) return api.caseValidationMessages(values);
    var messages = [];
    var title = String((values && values.caseTitle) || "").trim();
    var description = String((values && values.caseDescription) || "").trim();
    if (!title || title.length < FALLBACK_CASE_LIMITS.caseTitle.min) {
      messages.push("عنوان پرونده باید حداقل " + FALLBACK_CASE_LIMITS.caseTitle.min + " کاراکتر باشد");
    }
    if (!description || description.length < FALLBACK_CASE_LIMITS.caseDescription.min) {
      messages.push("توضیحات پرونده باید حداقل " + FALLBACK_CASE_LIMITS.caseDescription.min + " کاراکتر باشد");
    }
    return messages;
  },

  validatePermitItem: function (values, ctx) {
    var api = getRuntimeApi();
    if (api) return api.validatePermitItem(values, ctx || { descriptionRequired: true });
    var nextErrors = {};
    var trimmedPlanTitle = String((values && values.planTitle) || "").trim();
    var trimmedDescription = String((values && values.description) || "").trim();
    var totalHours = String((values && values.courseHours) || "").trim();
    var descriptionRequired = ctx && ctx.descriptionRequired !== false;

    if (!values.periodType) nextErrors.periodType = "شیوه اجرای دوره را انتخاب کنید.";
    if (!values.locationScope) nextErrors.locationScope = "محل اجرا را انتخاب کنید.";
    if (!values.academicYear) nextErrors.academicYear = "سال تحصیلی الزامی است.";
    if (!ctx.sidaMajorsByGrade && !ctx.capacityLoading) {
      nextErrors.grade =
        (ctx && ctx.capacityError) ||
        "در سیدا برای پایه یازدهم و دوازدهم رشته‌ای دریافت نشد.";
    }
    if (!values.grade) nextErrors.grade = "پایه را انتخاب کنید.";
    if (!values.vocationalGroupKey) nextErrors.vocationalGroupKey = "گروه حرفه‌ای و شغلی را انتخاب کنید.";
    if (!values.occupationalFieldKey) nextErrors.occupationalFieldKey = "رشته شغلی را انتخاب کنید.";
    if (!values.major) nextErrors.major = "رشته را انتخاب کنید.";
    if (!trimmedPlanTitle) nextErrors.planTitle = "عنوان برنامه عملیاتی الزامی است.";
    else if (trimmedPlanTitle.length < FALLBACK_TITLE_LIMITS.min) {
      nextErrors.planTitle = "عنوان برنامه عملیاتی باید حداقل " + FALLBACK_TITLE_LIMITS.min + " کاراکتر باشد.";
    } else if (trimmedPlanTitle.length > FALLBACK_TITLE_LIMITS.max) {
      nextErrors.planTitle = "عنوان برنامه عملیاتی نباید بیشتر از " + FALLBACK_TITLE_LIMITS.max + " کاراکتر باشد.";
    }
    if (!totalHours) nextErrors.courseHours = "مقدار ساعت دوره از فرم استاندارد رشته باید نمایش داده شود.";
    if (!values.startDate) nextErrors.startDate = "تاریخ شروع الزامی است.";
    if (!values.endDate) nextErrors.endDate = "تاریخ پایان الزامی است.";
    if (descriptionRequired && !trimmedDescription) nextErrors.description = "توضیحات برنامه عملیاتی الزامی است.";
    else if (descriptionRequired && trimmedDescription.length < FALLBACK_DESCRIPTION_LIMITS.min) {
      nextErrors.description = "توضیحات برنامه عملیاتی باید حداقل " + FALLBACK_DESCRIPTION_LIMITS.min + " کاراکتر باشد.";
    }
    return nextErrors;
  },
};
