/**
 * پروفایل هنرجو از سرویس کارورزی (GET /student-profile/me) — رشته، پایه، ساعت دوره.
 */
function mergeStudentProfileFields(base, incoming) {
  base = base && typeof base === "object" ? base : {};
  if (!incoming || typeof incoming !== "object") return Object.assign({}, base);
  var merged = Object.assign({}, base, incoming);

  var incomingGrade = incoming.grade;
  if ((incomingGrade == null || incomingGrade === "") && base.grade != null && base.grade !== "") {
    merged.grade = base.grade;
  }

  var hasIncomingMajor = String(
    incoming.major || incoming.majorCode || incoming.majorTitle || "",
  ).trim();
  if (!hasIncomingMajor) {
    if (base.major) merged.major = base.major;
    if (base.majorCode) merged.majorCode = base.majorCode;
    if (base.majorTitle) merged.majorTitle = base.majorTitle;
  }

  var baseNat = String(base.natCode || base.nationalId || "").replace(/\D/g, "");
  var incomingNat = String(incoming.natCode || incoming.nationalId || "").replace(/\D/g, "");
  if (!incomingNat && baseNat) {
    merged.nationalId = base.nationalId != null ? base.nationalId : base.natCode;
    merged.natCode = base.natCode != null ? base.natCode : base.nationalId;
  }

  if (
    (incoming.courseHours == null || incoming.courseHours === "") &&
    base.courseHours != null &&
    base.courseHours !== ""
  ) {
    merged.courseHours = base.courseHours;
  }

  return merged;
}

function fetchMyInternshipStudentProfile() {
  return fetch("/api/v1/internship/student-profile/me", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  }).then(function (res) {
    return res.json().then(function (body) {
      if (!res.ok || !body || body.ok === false) {
        var msg =
          (body && body.message) ||
          res.statusText ||
          "خطا در دریافت پروفایل هنرجو";
        throw new Error(msg);
      }
      return body.data || {};
    });
  });
}

function studentProfilePatchFromApi(data) {
  if (!data || typeof data !== "object") return {};
  var patch = {};
  if (data.grade != null && data.grade !== "") patch.grade = data.grade;
  var majorCode = String(data.majorCode || data.major || "").trim();
  if (majorCode) {
    patch.majorCode = majorCode;
    patch.major = String(data.major || "").trim() || majorCode;
  }
  if (data.majorTitle) patch.majorTitle = data.majorTitle;
  if (data.courseHours != null && data.courseHours !== "") patch.courseHours = data.courseHours;
  if (data.school) patch.school = data.school;
  if (data.name && String(data.name).trim()) patch.name = data.name;
  var nat = String(data.natCode || data.nationalId || "").replace(/\D/g, "").slice(0, 10);
  if (nat.length === 10) {
    patch.natCode = nat;
    patch.nationalId = nat;
  }
  if (data.studentCode) patch.studentCode = data.studentCode;
  if (data.internshipGuestActive) patch.internshipGuestActive = true;
  if (data.internshipHostSchool) patch.internshipHostSchool = data.internshipHostSchool;
  if (data.internshipHostProvince) patch.internshipHostProvince = data.internshipHostProvince;
  if (data.internshipHostRegion) patch.internshipHostRegion = data.internshipHostRegion;
  if (data.internshipGuestOriginSchool) patch.internshipGuestOriginSchool = data.internshipGuestOriginSchool;
  if (data.internshipGuestOriginProvince) patch.internshipGuestOriginProvince = data.internshipGuestOriginProvince;
  if (data.internshipGuestOriginRegion) patch.internshipGuestOriginRegion = data.internshipGuestOriginRegion;
  return patch;
}
