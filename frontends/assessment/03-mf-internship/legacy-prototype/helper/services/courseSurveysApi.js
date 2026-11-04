/**
 * Course quality survey API (responses JSONB; no flow).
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

  function buildQuery(params) {
    var parts = [];
    if (!params) return '';
    Object.keys(params).forEach(function (key) {
      var val = params[key];
      if (val == null || val === '') return;
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(val)));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  var CourseSurveysApi = {
    getAccess: function () {
      return apiRequest('/course-surveys/access', { method: 'GET' });
    },
    getMine: function () {
      return apiRequest('/course-surveys/mine', { method: 'GET' });
    },
    getContent: function () {
      return apiRequest('/course-surveys/content', { method: 'GET' });
    },
    listResults: function (filters) {
      return apiRequest('/course-surveys' + buildQuery(filters || {}), { method: 'GET' });
    },
    submit: function (payload) {
      return apiRequest('/course-surveys', { method: 'POST', body: payload || {} });
    },
  };

  if (typeof window !== 'undefined') {
    window.CourseSurveysApi = CourseSurveysApi;
  }
})();
