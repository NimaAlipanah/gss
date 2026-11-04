/** استعلام و ثبت هنرجوی مهمان — API واقعی سرویس کارورزی */

var GuestStudentApi = {
  _fetchJson: function (path, options) {
    var base = '';
    if (typeof window !== 'undefined' && window.__INTERNSHIP__ && window.__INTERNSHIP__.apiBase) {
      base = String(window.__INTERNSHIP__.apiBase || '');
    }
    var opts = options || {};
    var headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    return fetch(base + path, {
      method: opts.method || 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: headers,
      body: opts.body != null ? JSON.stringify(opts.body) : undefined,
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

  inquireByNationalId: function (nationalId) {
    var digits =
      typeof Formatters !== 'undefined' && Formatters.normalizeNationalIdDigits
        ? Formatters.normalizeNationalIdDigits(nationalId)
        : String(nationalId || '').trim();
    var qs = 'nationalId=' + encodeURIComponent(digits);
    return GuestStudentApi._fetchJson('/api/v1/internship/guest-students/inquiry?' + qs);
  },

  fetchPolicy: function () {
    return GuestStudentApi._fetchJson('/api/v1/internship/guest-students/policy');
  },

  assignByNationalId: function (nationalId, options) {
    var opts = options || {};
    return GuestStudentApi._fetchJson('/api/v1/internship/guest-students/assign', {
      method: 'POST',
      body: {
        nationalId: typeof Formatters !== 'undefined' && Formatters.normalizeNationalIdDigits
          ? Formatters.normalizeNationalIdDigits(nationalId)
          : String(nationalId || '').trim(),
        legalProcessAcknowledged: opts.legalProcessAcknowledged === true,
      },
    });
  },

  endMembership: function (membershipId, reason, options) {
    var opts = options && typeof options === 'object' ? options : {};
    return GuestStudentApi._fetchJson(
      '/api/v1/internship/guest-students/' + encodeURIComponent(String(membershipId || '')) + '/end',
      {
        method: 'POST',
        body: {
          reason: String(reason || '').trim(),
          consequencesAcknowledged: opts.consequencesAcknowledged === true,
        },
      }
    );
  },

  fetchRemovalImpact: function (membershipId) {
    return GuestStudentApi._fetchJson(
      '/api/v1/internship/guest-students/' + encodeURIComponent(String(membershipId || '')) + '/removal-impact'
    );
  },
};
