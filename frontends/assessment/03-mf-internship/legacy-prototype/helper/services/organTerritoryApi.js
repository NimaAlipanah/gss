/**
 * استان / منطقه از base-entity — برای انتخاب محل گذراندن کارورزی
 */
var organTerritoryCache = {};

function fetchOrganHierarchy(parentPath) {
  var key = String(parentPath || "IR2O2").trim() || "IR2O2";
  if (organTerritoryCache[key]) {
    return Promise.resolve(organTerritoryCache[key].slice());
  }
  return fetch(
    "/api/v1/base-entity/organs/hierarchy?parentPath=" + encodeURIComponent(key),
    { credentials: "include", cache: "no-store" }
  )
    .then(function (res) {
      return res.json().catch(function () {
        return null;
      });
    })
    .then(function (json) {
      if (!json || !json.ok || !json.data) return [];
      var items = Array.isArray(json.data.items) ? json.data.items : [];
      var mapped = items
        .map(function (item) {
          return {
            path: String(item.path || "").trim(),
            name: String(item.name || "").trim(),
            label: String(item.name || "").trim(),
            value: String(item.path || "").trim(),
          };
        })
        .filter(function (row) {
          return row.path && row.name;
        });
      organTerritoryCache[key] = mapped;
      return mapped.slice();
    })
    .catch(function () {
      return [];
    });
}

function loadProvinces() {
  return fetchOrganHierarchy("IR2O2");
}

function loadRegions(provincePath) {
  var path = String(provincePath || "").trim();
  if (!path) return Promise.resolve([]);
  return fetchOrganHierarchy(path);
}

/** مدارس/واحدهای زیر منطقه (سطح سوم مسیر سازمانی) */
function loadSchools(regionPath) {
  var path = String(regionPath || "").trim();
  if (!path) return Promise.resolve([]);
  return fetchOrganHierarchy(path);
}

function findTerritoryByPath(options, path) {
  var key = String(path || "").trim();
  if (!key) return null;
  var list = Array.isArray(options) ? options : [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].path === key) return list[i];
  }
  return null;
}

function findTerritoryByName(options, name) {
  var needle = String(name || "").trim();
  if (!needle) return null;
  var list = Array.isArray(options) ? options : [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].name === needle) return list[i];
  }
  return null;
}

function fetchOrganLocalIdsByPaths(paths) {
  var list = Array.isArray(paths) ? paths : [paths];
  var normalized = list
    .map(function (p) { return String(p || "").trim(); })
    .filter(Boolean);
  if (!normalized.length) return Promise.resolve({});
  var qs = normalized.map(encodeURIComponent).join(",");
  return fetch(
    "/api/v1/base-entity/organs/local-ids-by-paths?paths=" + qs,
    { credentials: "include", cache: "no-store" }
  )
    .then(function (res) {
      return res.json().catch(function () { return null; });
    })
    .then(function (json) {
      if (!json || !json.ok || !json.data || typeof json.data !== "object") return {};
      return json.data;
    })
    .catch(function () {
      return {};
    });
}

var OrganTerritoryApi = {
  loadProvinces: loadProvinces,
  loadRegions: loadRegions,
  loadSchools: loadSchools,
  findTerritoryByPath: findTerritoryByPath,
  findTerritoryByName: findTerritoryByName,
  fetchOrganLocalIdsByPaths: fetchOrganLocalIdsByPaths,
  clearCache: function () {
    organTerritoryCache = {};
  },
};
