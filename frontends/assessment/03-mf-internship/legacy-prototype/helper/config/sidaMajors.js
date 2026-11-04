/**
 * برچسب رشته‌های سیدا — از API سرویس کارورزی (internship.major_internship_catalog) پر می‌شود.
 */
var SIDA_MAJOR_LABELS_CACHE = {};

function setSidaMajorLabelsCache(labels) {
  if (!labels || typeof labels !== "object") return;
  Object.assign(SIDA_MAJOR_LABELS_CACHE, labels);
}

function getSidaMajorLabel(majorId) {
  var id = String(majorId || "").trim();
  if (!id) return "";
  var label = SIDA_MAJOR_LABELS_CACHE[id] || ("رشته " + id);
  if (typeof Formatters !== "undefined" && Formatters.toPersianDigits) {
    return Formatters.toPersianDigits(label);
  }
  return label;
}

function getSidaMajorBranch(majorId) {
  var id = String(majorId || "").trim();
  return SIDA_MAJOR_BRANCH_CACHE[id] || "";
}

var SIDA_MAJOR_BRANCH_CACHE = {};

function setSidaMajorBranchCache(map) {
  if (!map || typeof map !== "object") return;
  Object.assign(SIDA_MAJOR_BRANCH_CACHE, map);
}
