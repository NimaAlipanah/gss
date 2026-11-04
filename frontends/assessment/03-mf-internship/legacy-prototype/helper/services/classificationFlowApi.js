/**
 * Classification flow API — load courses/students for ClassClassificationPage.
 * ClassStaffFlowApi alias: LocationReviewPage uses loadApprovedCourses only.
 */
(function () {
  var API_BASE =
    (typeof window !== 'undefined' &&
      window.__INTERNSHIP_RUNTIME__ &&
      window.__INTERNSHIP_RUNTIME__.apiBase) ||
    '/api/v1/internship';

  function apiRequest(path, options) {
    return fetch(API_BASE + path, Object.assign({
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
    }, options || {})).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || body.ok === false) {
          throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس');
        }
        return body.data != null ? body.data : body;
      });
    });
  }

  function apiGet(path) {
    return apiRequest(path);
  }

  var ClassificationFlowApi = {
    loadApprovedCourses: function () {
      return apiGet('/courses/approved-for-class-creation');
    },
    loadEligibleStudents: function (coursePermissionId, options) {
      var params = new URLSearchParams({ coursePermissionId: String(coursePermissionId || '') });
      if (options && options.excludeClassId) {
        params.set('excludeClassId', String(options.excludeClassId));
      }
      return apiGet('/classes/eligible-students?' + params.toString());
    },
    loadOperationalClasses: function () {
      return apiGet('/operational-classes?scope=school');
    },
    loadOperationalClassById: function (classId) {
      return apiGet('/operational-classes/' + encodeURIComponent(String(classId)));
    },
    loadClassTimeline: function (classId) {
      return apiGet('/operational-classes/' + encodeURIComponent(String(classId)) + '/timeline');
    },
    loadEducationalPersonnel: function (coursePermissionId, options) {
      var params = new URLSearchParams();
      if (coursePermissionId) {
        params.set('coursePermissionId', String(coursePermissionId));
      }
      if (options && options.majorGroup) {
        params.set('majorGroup', String(options.majorGroup));
      }
      var q = params.toString();
      return apiGet('/personnel/educational' + (q ? '?' + q : ''));
    },
    ensureWorkspace: function (payload) {
      var body = payload && typeof payload === 'object' ? payload : {};
      return apiRequest('/operational-classes/workspace', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
  };

  if (typeof window !== 'undefined') {
    window.ClassificationFlowApi = ClassificationFlowApi;
    window.ClassStaffFlowApi = Object.assign(window.ClassStaffFlowApi || {}, {
      loadApprovedCourses: ClassificationFlowApi.loadApprovedCourses,
      loadEligibleStudents: ClassificationFlowApi.loadEligibleStudents,
    });
  }
})();
