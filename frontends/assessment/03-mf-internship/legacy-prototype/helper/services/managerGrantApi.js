/** استعلام و افزودن دستی نیروی انسانی — شخص باید در پایگاه اشخاص و HRM باشد */

var ManagerGrantApi = {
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

  inquireByNationalId: function (nationalId) {
    var qs = new URLSearchParams({ nationalId: String(nationalId || '').trim() });
    return ManagerGrantApi._fetchJson('/api/v1/internship/manager-grants/inquiry?' + qs.toString());
  },

  fetchPolicy: function () {
    return ManagerGrantApi._fetchJson('/api/v1/internship/manager-grants/policy');
  },

  assign: function (payload) {
    var body = payload && typeof payload === 'object' ? payload : {};
    return ManagerGrantApi._fetchJson('/api/v1/internship/manager-grants/assign', {
      method: 'POST',
      body: JSON.stringify({
        nationalId: String(body.nationalId || '').trim(),
        cadreKind: body.cadreKind,
        positionCode: body.positionCode || '',
        responsibilityAcknowledged: body.responsibilityAcknowledged === true,
      }),
    });
  },

  fetchRemovalImpact: function (personnelId) {
    var qs = new URLSearchParams({ personnelId: String(personnelId || '').trim() });
    return ManagerGrantApi._fetchJson('/api/v1/internship/manager-grants/removal-impact?' + qs.toString());
  },

  end: function (payload) {
    var body = payload && typeof payload === 'object' ? payload : {};
    return ManagerGrantApi._fetchJson('/api/v1/internship/manager-grants/end', {
      method: 'POST',
      body: JSON.stringify({
        personnelId: String(body.personnelId || '').trim(),
        reason: String(body.reason || '').trim(),
        consequencesAcknowledged: body.consequencesAcknowledged === true,
      }),
    });
  },
};
