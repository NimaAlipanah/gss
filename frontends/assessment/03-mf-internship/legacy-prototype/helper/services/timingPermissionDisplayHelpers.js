/**
 * برچسب‌های نمایشی مجوز زمان‌بندی:
 * - شاخه: فنی‌حرفه‌ای / کاردانش (نوع هنرستان)
 * - رشته: عنوان رشته + کد رشته در یک فیلد
 */

function resolveTimingPermissionBranchLabel(tp) {
  var schoolType = String((tp && tp.schoolStageTypeLabel) || "").trim();
  if (schoolType) {
    return typeof Formatters !== "undefined" && Formatters.toPersianDigits
      ? Formatters.toPersianDigits(schoolType)
      : schoolType;
  }
  return "—";
}

function resolveTimingPermissionMajorFieldDisplay(tp, faFn) {
  var fa =
    typeof faFn === "function"
      ? faFn
      : function (v) {
          return typeof Formatters !== "undefined" && Formatters.toPersianDigits
            ? Formatters.toPersianDigits(v)
            : String(v || "");
        };
  var majorCode = String((tp && tp.major) || "").trim();
  if (!majorCode || majorCode === "-") return "—";

  var majorTitle = "";
  if (/^\d+$/.test(majorCode) && typeof getSidaMajorLabel === "function") {
    var fromCatalog = getSidaMajorLabel(majorCode);
    var placeholder = "رشته " + majorCode;
    if (fromCatalog && fromCatalog !== placeholder) majorTitle = fromCatalog;
  } else if (!/^\d+$/.test(majorCode)) {
    majorTitle = fa(majorCode);
    majorCode = "";
  }

  if (majorTitle && majorCode && majorTitle !== majorCode) {
    return majorTitle + " / " + fa(majorCode);
  }
  if (majorTitle) return majorTitle;
  if (majorCode) return fa(majorCode);
  return "—";
}

function collectTimingPermissionMajorIds(requests) {
  var ids = [];
  (requests || []).forEach(function (tp) {
    var code = String((tp && tp.major) || "").trim();
    if (/^\d+$/.test(code)) ids.push(code);
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    items.forEach(function (it) {
      var itemCode = String((it && it.major) || "").trim();
      if (/^\d+$/.test(itemCode)) ids.push(itemCode);
    });
  });
  return Array.from(new Set(ids));
}

function resolveTimingPermissionSchoolDisplay(tp) {
  var school = String((tp && tp.school) || "").trim();
  var localId = String(
    (tp && tp.schoolLocalId) || (tp && tp.school_local_id) || ""
  ).trim();
  if (typeof Formatters !== "undefined" && Formatters.formatSchoolNameWithLocalId) {
    return Formatters.formatSchoolNameWithLocalId(school, localId) || "—";
  }
  if (school && localId) {
    var code =
      typeof Formatters !== "undefined" && Formatters.toPersianDigits
        ? Formatters.toPersianDigits(localId)
        : localId;
    return school + " (" + code + ")";
  }
  return school || "—";
}
