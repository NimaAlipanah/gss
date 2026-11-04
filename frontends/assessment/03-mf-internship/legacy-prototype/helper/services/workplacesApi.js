/**
 * بانک مراکز کارورزی + تجربیات هنرجو (با تأیید مدیر).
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

  var WorkplacesApi = {
    list: function (filters) {
      return apiRequest('/workplaces' + buildQuery(filters || {}), { method: 'GET' });
    },
    getDetail: function (id) {
      return apiRequest('/workplaces/' + encodeURIComponent(id), { method: 'GET' });
    },
    create: function (payload) {
      return apiRequest('/workplaces', { method: 'POST', body: payload || {} });
    },
    update: function (id, payload) {
      return apiRequest('/workplaces/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: payload || {},
      });
    },
    setStatus: function (id, action) {
      return apiRequest('/workplaces/' + encodeURIComponent(id) + '/status', {
        method: 'POST',
        body: { action: action },
      });
    },
    getStudentExperienceEntry: function () {
      return apiRequest('/workplaces/student-experience-entry', { method: 'GET' });
    },
    listExperiences: function (id, filters) {
      return apiRequest(
        '/workplaces/' + encodeURIComponent(id) + '/experiences' + buildQuery(filters || {}),
        { method: 'GET' },
      );
    },
    createExperience: function (id, payload) {
      return apiRequest('/workplaces/' + encodeURIComponent(id) + '/experiences', {
        method: 'POST',
        body: payload || {},
      });
    },
    updateExperience: function (experienceId, payload) {
      return apiRequest('/workplace-experiences/' + encodeURIComponent(experienceId), {
        method: 'PATCH',
        body: payload || {},
      });
    },
    decideExperience: function (experienceId, payload) {
      return apiRequest('/workplace-experiences/' + encodeURIComponent(experienceId) + '/decision', {
        method: 'POST',
        body: payload || {},
      });
    },
    withdrawExperience: function (experienceId) {
      return apiRequest('/workplace-experiences/' + encodeURIComponent(experienceId) + '/withdraw', {
        method: 'POST',
        body: {},
      });
    },
    listQueue: function () {
      return apiRequest('/workplace-experiences/queue', { method: 'GET' });
    },
    listExperienceReview: function (filters) {
      return apiRequest('/workplace-experiences/review' + buildQuery(filters || {}), { method: 'GET' });
    },
    listMine: function () {
      return apiRequest('/workplace-experiences/mine', { method: 'GET' });
    },
    getExperience: function (experienceId) {
      return apiRequest('/workplace-experiences/' + encodeURIComponent(experienceId), { method: 'GET' });
    },
    /** باز کردن ردیف توسط مسئول بررسی — ثبت مشاهده جدا از GET */
    openExperience: function (experienceId) {
      return apiRequest('/workplace-experiences/' + encodeURIComponent(experienceId) + '/seen', {
        method: 'POST',
        body: {},
      });
    },
    /** تجربه روی محل تأییدشدهٔ هنرجو؛ نوع و مرکز را سرور تعیین می‌کند */
    createMyExperience: function (payload) {
      return apiRequest('/workplace-experiences', { method: 'POST', body: payload || {} });
    },
  };

  if (typeof window !== 'undefined') {
    window.WorkplacesApi = WorkplacesApi;
  }
})();
