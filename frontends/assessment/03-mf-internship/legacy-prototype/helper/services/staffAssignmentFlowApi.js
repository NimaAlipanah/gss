/**
 * Staff assignment flow API — course staff profiles + personnel.
 */
(function () {
  var API_BASE =
    (typeof window !== 'undefined' &&
      window.__INTERNSHIP_RUNTIME__ &&
      window.__INTERNSHIP_RUNTIME__.apiBase) ||
    '/api/v1/internship';

  function apiRequest(path, options) {
    var opts = options || {};
    return fetch(API_BASE + path, {
      method: opts.method || 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {}),
      body: opts.body != null ? JSON.stringify(opts.body) : undefined,
    }).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || body.ok === false) {
          throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس');
        }
        return body.data != null ? body.data : body;
      });
    });
  }

  function apiGet(path) {
    return apiRequest(path, { method: 'GET' });
  }

  function apiPost(path, body) {
    return apiRequest(path, { method: 'POST', body: body || {} });
  }

  var StaffAssignmentFlowApi = {
    listProfiles: function (coursePermissionId) {
      var q = coursePermissionId
        ? '?coursePermissionId=' + encodeURIComponent(String(coursePermissionId))
        : '';
      return apiGet('/course-staff-profiles' + q);
    },
    listKartabl: function () {
      return apiGet('/course-staff-profiles?scope=kartabl');
    },
    listAcademicPeriods: function () {
      return apiGet('/course-staff-profiles/academic-periods');
    },
    ensureProfile: function (coursePermissionId) {
      var body = coursePermissionId
        ? { coursePermissionId: String(coursePermissionId || '') }
        : { scope: 'school' };
      return apiPost('/course-staff-profiles/ensure', body);
    },
    ensureSchoolProfile: function (academicYear) {
      var ay = String(academicYear || '').trim();
      if (!ay) {
        return Promise.reject(new Error('برای تخصیص عوامل اداری، انتخاب دوره تحصیلی الزامی است.'));
      }
      return apiPost('/course-staff-profiles/ensure', {
        scope: 'school',
        academicYear: ay,
      });
    },
    loadProfile: function (profileId) {
      return apiGet('/course-staff-profiles/' + encodeURIComponent(String(profileId)));
    },
    loadSummary: function (profileId) {
      return apiGet('/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/summary');
    },
    loadClassReadiness: function (profileId) {
      return apiGet('/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/class-readiness');
    },
    loadAdministrativePersonnel: function () {
      return apiGet('/personnel/administrative');
    },
    saveProfile: function (profileId, payload) {
      return apiPost('/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/save', payload || {});
    },
    submitToRegion: function (profileId, payload) {
      return apiPost(
        '/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/submit-region',
        payload || {},
      );
    },
    regionDecision: function (profileId, decision, comment) {
      return apiPost(
        '/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/region-decision',
        { decision: decision, comment: comment || '' },
      );
    },
    resubmitAfterReturn: function (profileId, payload) {
      return apiPost(
        '/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/submit-region',
        payload || {},
      );
    },
    requestRevision: function (profileId, reason) {
      return apiPost(
        '/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/request-revision',
        { reason: reason || '' },
      );
    },
    loadPostCompletion: function (profileId) {
      return apiGet(
        '/course-staff-profiles/' + encodeURIComponent(String(profileId)) + '/post-completion-actions',
      );
    },
  };

  if (typeof window !== 'undefined') {
    window.StaffAssignmentFlowApi = StaffAssignmentFlowApi;
  }
})();
