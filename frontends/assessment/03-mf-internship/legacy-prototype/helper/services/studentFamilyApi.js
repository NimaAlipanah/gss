/**
 * بارگذاری خانواده هنرجو از base-entity (GET /persons/prereg-student-family)
 * — همان منبع پیش‌ثبت‌نام؛ برای مرحله «اطلاعات ولی» در ثبت محل کارآموزی.
 */
var studentFamilyCache = {};
var studentFamilyInflight = {};
var STUDENT_FAMILY_TTL_MS = 120000;

function readPersonStr(person) {
  if (!person || typeof person !== "object") return { firstName: "", lastName: "", nationalCode: "" };
  var keysFirst = ["firstName", "fname"];
  var keysLast = ["lastName", "lname"];
  var keysNat = ["natcode", "nationalCode", "national_code"];
  var firstName = "";
  var lastName = "";
  var nationalCode = "";
  var i;
  for (i = 0; i < keysFirst.length; i++) {
    var f = String(person[keysFirst[i]] || "").trim();
    if (f) { firstName = f; break; }
  }
  for (i = 0; i < keysLast.length; i++) {
    var l = String(person[keysLast[i]] || "").trim();
    if (l) { lastName = l; break; }
  }
  for (i = 0; i < keysNat.length; i++) {
    var n = String(person[keysNat[i]] || "").replace(/\D/g, "");
    if (n) { nationalCode = n; break; }
  }
  return {
    firstName: firstName,
    lastName: lastName,
    nationalCode: nationalCode,
    fullName: [firstName, lastName].filter(Boolean).join(" ").trim(),
  };
}

function pickMobilePhone(contacts) {
  var rows = Array.isArray(contacts) ? contacts : [];
  var preferredTypes = ["mobile", "cellphone", "cell", "phone", "tel", "mobile_phone"];
  var hit = null;
  var j;
  for (j = 0; j < rows.length; j++) {
    var row = rows[j] || {};
    var type = String(row.contactType || row.type || "").trim().toLowerCase();
    if (preferredTypes.indexOf(type) >= 0) {
      hit = row;
      break;
    }
  }
  if (!hit && rows.length) hit = rows[0];
  var raw = hit ? String(hit.contactValue || hit.value || "").replace(/\D/g, "") : "";
  if (raw.length === 11 && raw.charAt(0) === "0") return raw;
  if (raw.length === 10 && raw.charAt(0) === "9") return "0" + raw;
  return raw.slice(0, 11);
}

function pickGuardianFromFamily(payload) {
  if (!payload || typeof payload !== "object") return null;
  var father = payload.father;
  var mother = payload.mother;
  var bundle = null;
  var relation = "";
  if (father && father.person) {
    var fp = readPersonStr(father.person);
    if (fp.fullName) {
      bundle = father;
      relation = "father";
    }
  }
  if (!bundle && mother && mother.person) {
    var mp = readPersonStr(mother.person);
    if (mp.fullName) {
      bundle = mother;
      relation = "mother";
    }
  }
  if (!bundle) return null;
  var person = readPersonStr(bundle.person);
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    fullName: person.fullName,
    nationalCode: person.nationalCode,
    phone: pickMobilePhone(bundle.contacts),
    relation: relation,
  };
}

function normalizeStudentFromFamily(payload) {
  if (!payload || !payload.student || !payload.student.person) return null;
  var person = readPersonStr(payload.student.person);
  var gradeRaw = payload.studentCurrentSchoolGrade;
  var grade =
    typeof gradeRaw === "number" && Number.isFinite(gradeRaw) ? Math.trunc(gradeRaw) : null;
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    fullName: person.fullName,
    nationalCode: person.nationalCode,
    grade: grade,
  };
}

function isTenDigitNatcode(value) {
  var n = String(value || "").replace(/\D/g, "");
  return n.length === 10;
}

/** SSO username معمولاً rand_id است (cll:…) نه natcode — فقط ۱۰ رقم خالص = کد ملی */
function looksLikePersonRandId(value) {
  var s = String(value || "").trim();
  if (!s) return false;
  return !isTenDigitNatcode(s);
}

function fetchPersonByRandId(personId) {
  var id = String(personId || "").trim();
  if (!id) {
    return Promise.reject(new Error("شناسه شخص برای خواندن natcode از base-entity یافت نشد."));
  }
  return fetch("/api/v1/base-entity/persons/" + encodeURIComponent(id), {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  }).then(function (res) {
    return res.json().then(function (body) {
      if (!res.ok || !body || body.ok === false || !body.data) {
        var msg = (body && body.message) || res.statusText || "خطا در دریافت شخص از base-entity";
        throw new Error(msg);
      }
      return body.data;
    });
  });
}

function extractNatcodeFromPersonRow(person) {
  if (!person || typeof person !== "object") return "";
  return String(person.natcode || person.nationalCode || person.national_code || "")
    .replace(/\D/g, "")
    .slice(0, 10);
}

function resolveStudentNatcode(input) {
  input = input || {};
  var natFromField = String(input.natCode || input.natcode || input.nationalId || "")
    .replace(/\D/g, "")
    .slice(0, 10);
  if (natFromField.length === 10 && !looksLikePersonRandId(input.nationalId || input.natCode)) {
    return Promise.resolve(natFromField);
  }
  var personId = String(
    input.personId || input.id || input.randId || input.username || input.nationalId || "",
  ).trim();
  if (!personId) {
    return Promise.reject(new Error("شناسه هنرجو برای خواندن natcode از entity.persons یافت نشد."));
  }
  return fetchPersonByRandId(personId).then(function (row) {
    var nat = extractNatcodeFromPersonRow(row);
    if (nat.length !== 10) {
      throw new Error("فیلد natcode برای این هنرجو در entity.persons ثبت نشده است.");
    }
    return nat;
  });
}

function fetchStudentFamilyByNatcode(natcodeRaw) {
  var natcode = String(natcodeRaw || "").replace(/\D/g, "").slice(0, 10);
  if (natcode.length !== 10) {
    return Promise.reject(new Error("کد ملی هنرجو برای بارگذاری از پایگاه اشخاص معتبر نیست."));
  }

  var cached = studentFamilyCache[natcode];
  if (cached && (Date.now() - cached.at) < STUDENT_FAMILY_TTL_MS) {
    return Promise.resolve(cached.data);
  }
  if (studentFamilyInflight[natcode]) return studentFamilyInflight[natcode];

  studentFamilyInflight[natcode] = fetch(
    "/api/v1/base-entity/persons/prereg-student-family?natcode=" + encodeURIComponent(natcode),
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    },
  )
    .then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || !body || body.ok === false) {
          var msg =
            (body && body.message) ||
            (res.status === 404 ? "اطلاعات هنرجو در پایگاه اشخاص یافت نشد." : res.statusText) ||
            "خطا در دریافت اطلاعات از پایگاه اشخاص";
          throw new Error(msg);
        }
        var payload = body.data || {};
        var normalized = {
          raw: payload,
          student: normalizeStudentFromFamily(payload),
          guardian: pickGuardianFromFamily(payload),
        };
        studentFamilyCache[natcode] = { at: Date.now(), data: normalized };
        return normalized;
      });
    })
    .finally(function () {
      delete studentFamilyInflight[natcode];
    });

  return studentFamilyInflight[natcode];
}

/** هنرجو: ابتدا natcode از entity.persons (با rand_id)، سپس prereg-student-family */
function fetchStudentFamilyForStudentUser(user) {
  user = user || {};
  return resolveStudentNatcode({
    personId: user.id,
    username: user.__iamNotation ? undefined : user.id,
    nationalId: user.nationalId,
    natCode: user.natCode || user.natcode,
  }).then(function (nat) {
    return fetchStudentFamilyByNatcode(nat).then(function (data) {
      return Object.assign({}, data, { resolvedNatcode: nat });
    });
  });
}

function clearStudentFamilyCache() {
  studentFamilyCache = {};
  studentFamilyInflight = {};
}

if (typeof window !== "undefined") {
  window.__INTERNSHIP_CLEAR_STUDENT_FAMILY_CACHE__ = clearStudentFamilyCache;
}
