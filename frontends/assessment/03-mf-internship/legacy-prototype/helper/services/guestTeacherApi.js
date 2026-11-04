/** استعلام و ثبت هنرآموز/استادکار مهمان */

var GuestTeacherApi = {
  _fetchJson: function (path, init) {
    var base = '';
    if (typeof window !== 'undefined' && window.__INTERNSHIP__ && window.__INTERNSHIP__.apiBase) {
      base = String(window.__INTERNSHIP__.apiBase || '');
    }
    return fetch(base + path, Object.assign({
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    }, init || {}))
      .then(function (res) {
        return res.json().then(function (body) { return { res: res, body: body }; });
      })
      .then(function (pair) {
        if (!pair.res.ok || (pair.body && pair.body.ok === false)) {
          var err = new Error((pair.body && pair.body.message) || ('HTTP ' + pair.res.status));
          throw err;
        }
        return pair.body && pair.body.data != null ? pair.body.data : pair.body;
      });
  },

  fetchPolicy: function () {
    return GuestTeacherApi._fetchJson('/api/v1/internship/guest-teachers/policy');
  },

  fetchMine: function () {
    return GuestTeacherApi._fetchJson('/api/v1/internship/guest-teachers/me');
  },

  inquireByNationalId: function (nationalId) {
    var qs = new URLSearchParams({ nationalId: String(nationalId || '').trim() });
    return GuestTeacherApi._fetchJson('/api/v1/internship/guest-teachers/inquiry?' + qs.toString());
  },

  assignByNationalId: function (nationalId, options) {
    var opts = options && typeof options === 'object' ? options : {};
    return GuestTeacherApi._fetchJson('/api/v1/internship/guest-teachers/assign', {
      method: 'POST',
      body: JSON.stringify({
        nationalId: String(nationalId || '').trim(),
        responsibilityAcknowledged: opts.responsibilityAcknowledged === true,
      }),
    });
  },

  fetchRemovalImpact: function (membershipId) {
    return GuestTeacherApi._fetchJson(
      '/api/v1/internship/guest-teachers/' + encodeURIComponent(String(membershipId || '')) + '/removal-impact'
    );
  },

  endMembership: function (membershipId, options) {
    var opts = options && typeof options === 'object' ? options : {};
    return GuestTeacherApi._fetchJson(
      '/api/v1/internship/guest-teachers/' + encodeURIComponent(String(membershipId || '')) + '/end',
      {
        method: 'POST',
        body: JSON.stringify({
          reason: String(opts.reason || '').trim(),
          consequencesAcknowledged: opts.consequencesAcknowledged === true,
        }),
      }
    );
  },
};
