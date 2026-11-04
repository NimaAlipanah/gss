// ===================== ORG PATH SCOPE (A&T hierarchy) =====================
// IR2O2 = HQ (level 2)
// IR2O2O8 = province (level 3)
// IR2O2O8Oc = region 15 (level 4)
// IR2O2O8OcO2z = school (level 5)
// هر سگمنت با O بزرگ شروع می‌شود — IR2O2Oo (کهگیلویه) یک سگمنت است (هم‌تراز roles.ts).

function normalizeOrgPath(path) {
  return String(path || "")
    .trim()
    .replace(/\u200c/g, "")
    .replace(/\s+/g, "")
    .replace(/^ir2o2/i, "IR2O2");
}

function orgPathSegments(path) {
  var raw = normalizeOrgPath(path);
  if (!raw || raw === "IR2O2") return [];
  var tail = raw.slice(5);
  var segments = [];
  var re = /O[a-z0-9]*/g;
  var match;
  while ((match = re.exec(tail)) !== null) {
    segments.push(match[0]);
  }
  return segments;
}

function provincePathFromOrganPath(organPath) {
  var segments = orgPathSegments(organPath);
  if (segments.length < 1) return null;
  return "IR2O2" + segments[0];
}

function regionPathFromOrganPath(organPath) {
  var segments = orgPathSegments(organPath);
  if (segments.length < 2) return null;
  return "IR2O2" + segments.slice(0, 2).join("");
}

function orgPathWithinScope(childPath, scopePath) {
  var child = normalizeOrgPath(childPath);
  var scope = normalizeOrgPath(scopePath);
  if (!child || !scope) return false;
  return child.toLowerCase().indexOf(scope.toLowerCase()) === 0;
}

function orgPathTier(path) {
  var raw = normalizeOrgPath(path);
  if (!raw) return "unknown";
  if (raw === "IR2O2") return "hq";
  var segments = orgPathSegments(path);
  if (segments.length === 1) return "province";
  if (segments.length === 2) return "region";
  if (segments.length >= 3) return "school";
  return "unknown";
}

function actorTerritoryScopePath(user, role) {
  if (!user) return "";
  var raw = normalizeOrgPath(
    user.path || user._orgPath || user.orgPath || user.regionPath || user.provincePath || ""
  );
  if (role === "province_expert") {
    var provinceExplicit = normalizeOrgPath(user.provincePath || user.provinceId || "");
    if (provinceExplicit && orgPathTier(provinceExplicit) === "province") return provinceExplicit;
    var provinceFromRaw = provincePathFromOrganPath(raw);
    return provinceFromRaw || "";
  }
  if (role === "region_expert" || role === "supervisor" || role === "workshop_expert") {
    var regionExplicit = normalizeOrgPath(user.regionPath || user.regionId || "");
    if (regionExplicit && orgPathTier(regionExplicit) === "region") return regionExplicit;
    var regionFromRaw = regionPathFromOrganPath(raw);
    return regionFromRaw || "";
  }
  return raw;
}

function resolveSchoolOrgPath(ar, tp) {
  var timingPermission = tp || null;
  return normalizeOrgPath(
    (ar && ar.sourcePath) ||
    (timingPermission && timingPermission.schoolOrgPath) ||
    (timingPermission && timingPermission.sourcePath) ||
    ""
  );
}

/** آیا مسیر مدرسه در محدوده نقش فعال کاربر است؟ strict=true → بدون path رد کن (outbox). */
function schoolOrgPathInActorScope(user, role, ar, tp, strict) {
  if (!user || !role || role === "hq") return true;
  var failClosed = strict !== false;
  var scopePath = actorTerritoryScopePath(user, role);
  if (!scopePath) return failClosed ? false : true;
  var schoolPath = resolveSchoolOrgPath(ar, tp);
  if (!schoolPath) return failClosed ? false : true;
  if (role === "province_expert") {
    var schoolProvince = provincePathFromOrganPath(schoolPath);
    if (schoolProvince) {
      return schoolProvince.toLowerCase() === scopePath.toLowerCase();
    }
    return false;
  }
  if (role === "region_expert" || role === "supervisor" || role === "workshop_expert") {
    var schoolRegion = regionPathFromOrganPath(schoolPath);
    if (schoolRegion) {
      return schoolRegion.toLowerCase() === scopePath.toLowerCase();
    }
    return false;
  }
  return orgPathWithinScope(schoolPath, scopePath);
}

window.OrgPathScope = {
  normalizeOrgPath: normalizeOrgPath,
  orgPathSegments: orgPathSegments,
  orgPathTier: orgPathTier,
  provincePathFromOrganPath: provincePathFromOrganPath,
  regionPathFromOrganPath: regionPathFromOrganPath,
  orgPathWithinScope: orgPathWithinScope,
  actorTerritoryScopePath: actorTerritoryScopePath,
  resolveSchoolOrgPath: resolveSchoolOrgPath,
  schoolOrgPathInActorScope: schoolOrgPathInActorScope,
};
