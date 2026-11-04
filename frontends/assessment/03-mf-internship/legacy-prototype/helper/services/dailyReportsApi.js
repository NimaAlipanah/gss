/**
 * Daily reports notebook API (no flow).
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

  var DailyReportsApi = {
    getAccess: function (reportDate) {
      var q = reportDate ? '?reportDate=' + encodeURIComponent(String(reportDate)) : '';
      return apiRequest('/daily-reports/access' + q, { method: 'GET' });
    },
    listMine: function () {
      return apiRequest('/daily-reports/mine', { method: 'GET' });
    },
    listScoped: function () {
      return apiRequest('/daily-reports', { method: 'GET' });
    },
    getById: function (id) {
      return apiRequest('/daily-reports/' + encodeURIComponent(String(id)), { method: 'GET' });
    },
    create: function (payload) {
      return apiRequest('/daily-reports', { method: 'POST', body: payload || {} });
    },
    update: function (id, payload) {
      return apiRequest('/daily-reports/' + encodeURIComponent(String(id)), {
        method: 'PUT',
        body: payload || {},
      });
    },
    addComment: function (id, body) {
      return apiRequest('/daily-reports/' + encodeURIComponent(String(id)) + '/comments', {
        method: 'POST',
        body: { body: body },
      });
    },
    analyticsSummary: function () {
      return apiRequest('/daily-reports/analytics/summary', { method: 'GET' });
    },
  };

  if (typeof window !== 'undefined') {
    window.DailyReportsApi = DailyReportsApi;
  }
})();
