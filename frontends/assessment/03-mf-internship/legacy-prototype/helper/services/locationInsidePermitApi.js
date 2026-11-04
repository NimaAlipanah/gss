/** تشخیص مجوز داخلی (inside_school) — هم‌تراز با findInsideSchoolPermitForMajor در سرور */

var LocationInsidePermitApi = {
  normalizeMajorToken: function (value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    var digits = raw.replace(/\D/g, '');
    return digits ? (digits.replace(/^0+/, '') || digits) : raw.toLowerCase();
  },

  majorsMatch: function (courseMajor, studentMajor, studentMajorTitle) {
    var cm = String(courseMajor || '').trim();
    if (!cm) return true;
    var sm = String(studentMajor || '').trim();
    var st = String(studentMajorTitle || '').trim();
    if (sm && (sm === cm || LocationInsidePermitApi.normalizeMajorToken(sm) === LocationInsidePermitApi.normalizeMajorToken(cm))) {
      return true;
    }
    if (st && (st === cm || st.toLowerCase() === cm.toLowerCase())) return true;
    return false;
  },

  resolveTimingItemState: function (item) {
    if (!item) return '';
    if (item.workflow && item.workflow.state) return String(item.workflow.state);
    return String(item.state || '');
  },

  isApprovedTimingItem: function (item) {
    var state = LocationInsidePermitApi.resolveTimingItemState(item);
    return state === 'approved_final' || state === 'issued' || state === 'registered';
  },

  timingCaseAccessible: function (perm, currentUser) {
    if (!perm || !currentUser) return false;
    var caseStatus = String(perm.status || '').toLowerCase();
    if (caseStatus === 'rejected' || caseStatus === 'draft') return false;

    var managerPath = String(currentUser.path || currentUser.orgPath || '').trim();
    var managerSchool = String(currentUser.school || '').trim();
    var permPath = String(perm.schoolOrgPath || '').trim();
    var permSchool = String(perm.school || '').trim();
    if (permPath && managerPath && permPath === managerPath) return true;
    if (permSchool && managerSchool && permSchool.toLowerCase() === managerSchool.toLowerCase()) return true;
    return String(perm.managerId || '') === String(currentUser.id || '');
  },

  collectApprovedInsideSchoolCourses: function (timingPermissions, currentUser) {
    var out = [];
    (Array.isArray(timingPermissions) ? timingPermissions : []).forEach(function (perm) {
      if (!LocationInsidePermitApi.timingCaseAccessible(perm, currentUser)) return;
      var items = Array.isArray(perm.items) ? perm.items : [];
      items.forEach(function (item) {
        if (!LocationInsidePermitApi.isApprovedTimingItem(item)) return;
        if (String(item.locationScope || '') !== 'inside_school') return;
        out.push({
          major: item.major || perm.major || '',
          majorBranch: item.majorBranch || perm.majorBranch || '',
          locationScope: item.locationScope,
        });
      });
    });
    return out;
  },

  hasInsideSchoolPermitForMajor: function (major, timingPermissions, currentUser, majorTitle) {
    var target = LocationInsidePermitApi.normalizeMajorToken(major);
    var title = String(majorTitle || '').trim();
    if (!target && !title) return false;
    var courses = LocationInsidePermitApi.collectApprovedInsideSchoolCourses(timingPermissions, currentUser);
    return courses.some(function (course) {
      return LocationInsidePermitApi.majorsMatch(course.major, major, title) ||
        LocationInsidePermitApi.majorsMatch(course.majorBranch, major, title);
    });
  },

  _fetchJson: function (path) {
    var base = '';
    if (typeof window !== 'undefined' && window.__INTERNSHIP__ && window.__INTERNSHIP__.apiBase) {
      base = String(window.__INTERNSHIP__.apiBase || '');
    }
    return fetch(base + path, {
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    })
      .then(function (res) {
        return res.json().then(function (body) {
          return { res: res, body: body };
        });
      })
      .then(function (pair) {
        if (!pair.res.ok || pair.body.ok === false) {
          throw new Error((pair.body && pair.body.message) || ('HTTP ' + pair.res.status));
        }
        return pair.body.data;
      });
  },

  checkEligibilityFromServer: function (major, majorTitle) {
    var qs = 'major=' + encodeURIComponent(String(major || '').trim());
    var title = String(majorTitle || '').trim();
    if (title) qs += '&majorTitle=' + encodeURIComponent(title);
    return LocationInsidePermitApi._fetchJson(
      '/api/v1/internship/location-registrations/inside-school-permit-check?' + qs
    );
  },
};

var ClassStaffFlowApi = {
  loadApprovedCourses: function () {
    return LocationInsidePermitApi._fetchJson(
      '/api/v1/internship/courses/approved-for-class-creation'
    ).then(function (data) {
      return Array.isArray(data) ? data : [];
    }).catch(function () {
      return [];
    });
  },
};
