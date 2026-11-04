/** API استعلام، افزودن و فهرست سرپرستان کارگاه */

var LocationSupervisorApi = {
  _cache: { workshopExperts: null },

  _fetchJson: function (path, init) {
    var base = "";
    if (typeof window !== "undefined" && window.__INTERNSHIP__ && window.__INTERNSHIP__.apiBase) {
      base = String(window.__INTERNSHIP__.apiBase || "");
    }
    return fetch(base + path, Object.assign({
      credentials: "include",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
    }, init || {}))
      .then(function (res) { return res.json().then(function (body) { return { res: res, body: body }; }); })
      .then(function (pair) {
        if (!pair.res.ok || pair.body.ok === false) {
          throw new Error((pair.body && pair.body.message) || ("HTTP " + pair.res.status));
        }
        return pair.body.data;
      });
  },

  loadWorkshopExperts: function (forceRefresh) {
    if (!forceRefresh && LocationSupervisorApi._cache.workshopExperts) {
      return Promise.resolve(LocationSupervisorApi._cache.workshopExperts);
    }
    return LocationSupervisorApi._fetchJson("/api/v1/internship/personnel/workshop-experts")
      .then(function (data) {
        LocationSupervisorApi._cache.workshopExperts = Array.isArray(data) ? data : [];
        return LocationSupervisorApi._cache.workshopExperts;
      })
      .catch(function () {
        LocationSupervisorApi._cache.workshopExperts = [];
        return [];
      });
  },

  clearWorkshopExpertsCache: function () {
    LocationSupervisorApi._cache.workshopExperts = null;
    if (typeof ClassStaffFlowApi !== "undefined" && ClassStaffFlowApi.clearWorkshopExpertsCache) {
      ClassStaffFlowApi.clearWorkshopExpertsCache();
    }
  },

  inquire: function (nationalId) {
    var qs = "nationalId=" + encodeURIComponent(String(nationalId || "").trim());
    return LocationSupervisorApi._fetchJson("/api/v1/internship/personnel/supervisor-inquiry?" + qs);
  },

  importToSchool: function (payload) {
    return LocationSupervisorApi._fetchJson("/api/v1/internship/personnel/supervisor-import", {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }).then(function (data) {
      LocationSupervisorApi.clearWorkshopExpertsCache();
      return data;
    });
  },
};
