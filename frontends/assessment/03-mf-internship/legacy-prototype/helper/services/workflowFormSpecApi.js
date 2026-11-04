// ===================== WORKFLOW FORM SPEC BRIDGES =====================

var CLASSIFICATION_FORM_SPEC_READY_EVENT = "internship:classification-form-spec-ready";
var STAFF_ASSIGNMENT_FORM_SPEC_READY_EVENT = "internship:staff-assignment-form-spec-ready";
var LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT = "internship:location-registration-form-spec-ready";

function getClassificationApi() {
  if (typeof window === "undefined") return null;
  return (window.__INTERNSHIP__ || {}).classificationFormSpecApi || null;
}

function getStaffAssignmentApi() {
  if (typeof window === "undefined") return null;
  return (window.__INTERNSHIP__ || {}).staffAssignmentFormSpecApi || null;
}

function getLocationRegistrationApi() {
  if (typeof window === "undefined") return null;
  return (window.__INTERNSHIP__ || {}).locationRegistrationFormSpecApi || null;
}

function createSpecFacade(getApi, readyEvent) {
  return {
    READY_EVENT: readyEvent,
    isReady: function () {
      var api = getApi();
      return !!api && api.ready === true;
    },
    onReady: function (callback) {
      if (typeof window === "undefined") return function () {};
      if (createSpecFacade(getApi, readyEvent).isReady()) callback();
      var handler = function () { callback(); };
      window.addEventListener(readyEvent, handler);
      return function () { window.removeEventListener(readyEvent, handler); };
    },
    getWizardSteps: function () {
      var api = getApi();
      return api && api.wizardSteps ? api.wizardSteps.slice() : [];
    },
    getSectionTitle: function (sectionId, fallback) {
      var api = getApi();
      return api ? api.getSectionTitle(sectionId, fallback) : fallback;
    },
    getSectionDescription: function (sectionId, fallback) {
      var api = getApi();
      return api ? api.getSectionDescription(sectionId, fallback || "") : fallback || "";
    },
    getFieldLabel: function (sectionId, fieldId, fallback) {
      var api = getApi();
      return api ? api.getFieldLabel(sectionId, fieldId, fallback) : fallback;
    },
    getFieldPlaceholder: function (sectionId, fieldId, fallback) {
      var api = getApi();
      return api ? api.getFieldPlaceholder(sectionId, fieldId, fallback) : fallback;
    },
    getFieldHelp: function (sectionId, fieldId, fallback) {
      var api = getApi();
      return api ? api.getFieldHelp(sectionId, fieldId, fallback || "") : fallback || "";
    },
    getOptionLabel: function (sectionId, fieldId, value, fallback) {
      var api = getApi();
      return api ? api.getOptionLabel(sectionId, fieldId, value, fallback || "") : fallback || value || "—";
    },
  };
}

var ClassificationFormSpecApi = createSpecFacade(getClassificationApi, CLASSIFICATION_FORM_SPEC_READY_EVENT);

var FALLBACK_CLASSIFICATION_WIZARD_STEPS = [
  { key: 'course', sectionId: 'step_select_course', title: 'انتخاب دوره / مجوز تأییدشده', sortOrder: 1 },
  { key: 'className', sectionId: 'step_class_name', title: 'نام کلاس', sortOrder: 2 },
  { key: 'students', sectionId: 'step_select_students', title: 'انتخاب هنرجو', sortOrder: 3 },
  { key: 'supervisor', sectionId: 'step_assign_supervisor', title: 'تخصیص مربی ناظر', sortOrder: 4 },
  { key: 'summary', sectionId: 'step_classification_summary', title: 'خلاصه کلاس‌بندی', sortOrder: 5 },
];

function resolveClassificationWizardSteps(apiSteps) {
  if (!Array.isArray(apiSteps) || !apiSteps.length) {
    return FALLBACK_CLASSIFICATION_WIZARD_STEPS.slice();
  }
  var mapped = apiSteps
    .map(function (s) {
      return {
        key: s.key,
        sectionId: s.sectionId || ('step_' + s.key),
        title: s.title,
        sortOrder: s.sortOrder,
      };
    })
    .sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
  // اگر اسپک قدیمی ۴مرحله‌ای آمد، همان fallback پنج‌مرحله‌ای را بگیر
  if (mapped.length < 5) {
    return FALLBACK_CLASSIFICATION_WIZARD_STEPS.slice();
  }
  return mapped;
}

ClassificationFormSpecApi.getWizardSteps = function () {
  var api = getClassificationApi();
  if (api && api.wizardSteps && api.wizardSteps.length) {
    return resolveClassificationWizardSteps(api.wizardSteps);
  }
  return FALLBACK_CLASSIFICATION_WIZARD_STEPS.slice();
};
var StaffAssignmentFormSpecApi = createSpecFacade(getStaffAssignmentApi, STAFF_ASSIGNMENT_FORM_SPEC_READY_EVENT);

var FALLBACK_STAFF_WIZARD_STEPS = [
  { key: 'hour_cap', sectionId: 'step_hour_cap_summary', title: 'سقف ساعت و آمادگی کلاس‌ها', sortOrder: 1 },
  { key: 'admin_staff', sectionId: 'step_admin_staff_table', title: 'عوامل اداری', sortOrder: 2 },
  { key: 'summary', sectionId: 'step_admin_summary', title: 'خلاصه و ارسال به منطقه', sortOrder: 3 },
];

StaffAssignmentFormSpecApi.getWizardSteps = function () {
  var api = getStaffAssignmentApi();
  if (api && api.wizardSteps && api.wizardSteps.length) {
    return api.wizardSteps
      .map(function (s) {
        return {
          key: s.key,
          sectionId: s.sectionId || ('step_' + s.key),
          title: s.title,
          sortOrder: s.sortOrder,
        };
      })
      .sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
  }
  return FALLBACK_STAFF_WIZARD_STEPS.slice();
};

var FALLBACK_LOCATION_WIZARD_STEPS = [
  { key: "confirm", sectionId: "step_confirm", title: "اطلاعات هنرجو", sortOrder: 1 },
  { key: "center", sectionId: "step_organization", title: "اطلاعات مرکز", sortOrder: 2 },
  { key: "address", sectionId: "step_address", title: "نشانی و موقعیت", sortOrder: 3 },
  { key: "supervisor", sectionId: "step_supervisor", title: "مسئول محل", sortOrder: 4 },
  { key: "people", sectionId: "step_people", title: "اطلاعات ولی", sortOrder: 5 },
  { key: "consent", sectionId: "step_consent", title: "رضایت‌نامه", sortOrder: 6 },
  { key: "review", sectionId: "step_review", title: "بازبینی و ارسال", sortOrder: 7 },
];

function isCompleteLocationWizardSteps(steps) {
  if (!Array.isArray(steps) || steps.length < 7) return false;
  var keys = {};
  steps.forEach(function (s) { keys[s.key] = true; });
  return !!keys.supervisor && !!keys.review && (!!keys.center || !!keys.organization) && (!!keys.address || !!keys.location);
}

function resolveLocationWizardSteps(apiSteps) {
  if (!Array.isArray(apiSteps) || !apiSteps.length) {
    return FALLBACK_LOCATION_WIZARD_STEPS.slice();
  }
  var mapped = apiSteps.map(function (s) {
    return {
      key: s.key,
      sectionId: s.sectionId || ("step_" + s.key),
      title: s.title,
      sortOrder: s.sortOrder,
    };
  });
  if (isCompleteLocationWizardSteps(mapped)) {
    return mapped.sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
  }
  return FALLBACK_LOCATION_WIZARD_STEPS.slice();
}

var FALLBACK_LOCATION_LIMITS = {
  orgAddress: 300,
  orgName: 120,
  orgIdentifier: 40,
  fullNamePart: 40,
  phone: 11,
  mapLink: 320,
  consentFileBytes: 1024 * 1024,
};

var LocationRegistrationFormSpecApi = {
  READY_EVENT: LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT,

  isReady: function () {
    var api = getLocationRegistrationApi();
    return !!api && api.ready === true;
  },

  onReady: function (callback) {
    if (typeof window === "undefined") return function () {};
    if (LocationRegistrationFormSpecApi.isReady()) callback();
    var handler = function () { callback(); };
    window.addEventListener(LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT, handler);
    return function () { window.removeEventListener(LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT, handler); };
  },

  getWizardSteps: function () {
    var api = getLocationRegistrationApi();
    if (api && api.wizardSteps && api.wizardSteps.length) {
      return resolveLocationWizardSteps(api.wizardSteps);
    }
    return FALLBACK_LOCATION_WIZARD_STEPS.slice();
  },

  getSectionTitle: function (sectionId, fallback) {
    var api = getLocationRegistrationApi();
    return api ? api.getSectionTitle(sectionId, fallback) : fallback;
  },

  getFieldLabel: function (sectionId, fieldId, fallback) {
    var api = getLocationRegistrationApi();
    if (api) {
      var label = api.getFieldLabel(sectionId, fieldId, "");
      if (label) return label;
      if (sectionId === "step_supervisor") {
        label = api.getFieldLabel("step_organization", fieldId, "");
        if (label) return label;
      }
      if (sectionId === "step_address") {
        label = api.getFieldLabel("step_location", fieldId, "");
        if (label) return label;
      }
    }
    return fallback;
  },

  getFieldPlaceholder: function (sectionId, fieldId, fallback) {
    var api = getLocationRegistrationApi();
    return api ? api.getFieldPlaceholder(sectionId, fieldId, fallback) : fallback;
  },

  getFieldHelp: function (sectionId, fieldId, fallback) {
    var api = getLocationRegistrationApi();
    return api ? api.getFieldHelp(sectionId, fieldId, fallback || "") : fallback || "";
  },

  isFieldRequired: function (sectionId, fieldId, fallback) {
    var api = getLocationRegistrationApi();
    return api && typeof api.isFieldRequired === "function"
      ? api.isFieldRequired(sectionId, fieldId, fallback)
      : fallback;
  },

  getFieldMinLength: function (sectionId, fieldId, fallback) {
    var api = getLocationRegistrationApi();
    if (api && typeof api.getFieldMinLength === "function") {
      var v = api.getFieldMinLength(sectionId, fieldId, undefined);
      if (typeof v === "number") return v;
      if (sectionId === "step_address") {
        v = api.getFieldMinLength("step_location", fieldId, undefined);
        if (typeof v === "number") return v;
      }
    }
    return fallback;
  },

  getFieldMaxLength: function (sectionId, fieldId, fallback) {
    var api = getLocationRegistrationApi();
    if (api && typeof api.getFieldMaxLength === "function") {
      var m = api.getFieldMaxLength(sectionId, fieldId, fallback);
      return typeof m === "number" ? m : fallback;
    }
    return fallback;
  },

  getLimits: function (fallback) {
    var api = getLocationRegistrationApi();
    var fb = fallback || FALLBACK_LOCATION_LIMITS;
    return api && typeof api.getFieldLimitsMap === "function" ? api.getFieldLimitsMap(fb) : Object.assign({}, fb);
  },

  getStepSectionId: function (stepIndex) {
    var steps = LocationRegistrationFormSpecApi.getWizardSteps();
    return (steps[stepIndex] && steps[stepIndex].sectionId) || "";
  },

  getFieldOptions: function (sectionId, fieldId, fallbackOptions) {
    var api = getLocationRegistrationApi();
    var fromApi = api && typeof api.getFieldOptions === "function" ? api.getFieldOptions(sectionId, fieldId) : [];
    if (fromApi && fromApi.length) return fromApi.slice();
    return Array.isArray(fallbackOptions) ? fallbackOptions.slice() : [];
  },

  getOrgTypeOptions: function () {
    return LocationRegistrationFormSpecApi.getFieldOptions("step_organization", "orgType", ORG_TYPES || []);
  },

  getActivityFieldOptions: function () {
    return LocationRegistrationFormSpecApi.getFieldOptions("step_organization", "activityField", ACTIVITY_FIELDS || []);
  },

  specError: function () {
    return ((window.__INTERNSHIP__ || {}).locationRegistrationFormSpecError) || "";
  },
};
