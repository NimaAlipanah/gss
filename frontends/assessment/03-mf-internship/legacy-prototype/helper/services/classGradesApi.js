/**
 * Class grades API — competency evaluation (Appendix 2).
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

  var ClassGradesApi = {
    listClasses: function (scope) {
      var q = scope ? '?scope=' + encodeURIComponent(String(scope)) : '';
      return apiGet('/class-grades/classes' + q);
    },
    loadStudents: function (classId) {
      return apiGet('/class-grades/' + encodeURIComponent(String(classId)) + '/students');
    },
    saveDraft: function (classId, lines) {
      return apiPost('/class-grades/' + encodeURIComponent(String(classId)) + '/save-draft', {
        lines: lines || [],
      });
    },
    submit: function (classId, lines) {
      return apiPost('/class-grades/' + encodeURIComponent(String(classId)) + '/submit', {
        lines: lines || [],
      });
    },
    managerUnlock: function (classId, section) {
      return apiPost(
        '/class-grades/' + encodeURIComponent(String(classId)) + '/manager/unlock',
        { section: section },
      );
    },
    managerReturn: function (classId, section, comment) {
      return apiPost(
        '/class-grades/' + encodeURIComponent(String(classId)) + '/manager/return',
        { section: section, comment: comment || '' },
      );
    },
    loadTimeline: function (classId) {
      return apiGet('/class-grades/' + encodeURIComponent(String(classId)) + '/timeline');
    },
    managerApprove: function (classId, lines) {
      return apiPost(
        '/class-grades/' + encodeURIComponent(String(classId)) + '/manager/approve',
        { lines: lines || [] },
      );
    },
    getPostCompletionActions: function (classId) {
      return apiGet(
        '/class-grades/' + encodeURIComponent(String(classId)) + '/post-completion-actions',
      );
    },
    requestRevision: function (classId, reason) {
      return apiPost(
        '/class-grades/' + encodeURIComponent(String(classId)) + '/request-revision',
        { reason: reason || '' },
      );
    },
    loadSidaExport: function (classId) {
      return apiGet('/class-grades/' + encodeURIComponent(String(classId)) + '/sida-export');
    },
    sendSidaExport: function (classId) {
      return apiPost('/class-grades/' + encodeURIComponent(String(classId)) + '/sida-export', {
        confirm: true,
      });
    },
  };

  if (typeof window !== 'undefined') {
    window.ClassGradesApi = ClassGradesApi;
  }
})();
