// Permission service (handled by isRouteAllowed in route.js)
const PermissionService = {};

// Shared workflow helpers for approval pages and expert dashboard.
// Kept in a service file so it is available globally like other helpers.
var ApprovalWorkflow = (function () {
  var STORAGE_KEY = "internship_approval_workflow_state_v1";

  var API = {
    INBOX_STATUSES: ["pending", "viewed"],
    PENDING_STATUSES: ["pending", "viewed"],
    DEFAULT_HISTORY_STATUSES: ["approved", "rejected", "returned", "waiting"],

    findById: function (approvalRequests, requestId) {
      var list = Array.isArray(approvalRequests) ? approvalRequests : [];
      return (
        list.find(function (ar) {
          return String(ar && ar.id) === String(requestId);
        }) || null
      );
    },

    getCurrentLevel: function (request) {
      if (!request || !Array.isArray(request.levels)) return null;
      var idx = Number(request.currentLevel);
      if (Number.isInteger(idx) && idx >= 0 && idx < request.levels.length) {
        return request.levels[idx] || null;
      }
      return (
        request.levels.find(function (l) {
          return l && (l.status === "pending" || l.status === "viewed");
        }) || request.levels[0] || null
      );
    },

    isMyTurn: function (request, userId, inboxStatuses) {
      if (!request || !userId) return false;
      var currentLevel = API.getCurrentLevel(request);
      if (!currentLevel) return false;
      var statuses = _safeStatuses(inboxStatuses, API.INBOX_STATUSES);
      return (
        String(currentLevel.userId || "") === String(userId) &&
        statuses.indexOf(String(currentLevel.status || "")) >= 0
      );
    },

    shouldMarkViewed: function (request, userId, inboxStatuses) {
      if (!request || !userId) return false;
      var currentLevel = API.getCurrentLevel(request);
      if (!currentLevel) return false;
      var statuses = _safeStatuses(inboxStatuses, API.INBOX_STATUSES);
      return (
        String(currentLevel.userId || "") === String(userId) &&
        statuses.indexOf(String(currentLevel.status || "")) >= 0 &&
        !currentLevel.viewedAt
      );
    },

    filterForUser: function (approvalRequests, options) {
      var list = Array.isArray(approvalRequests) ? approvalRequests : [];
      var opts = options || {};
      var type = opts.type ? String(opts.type) : "";
      var userId = opts.userId != null ? String(opts.userId) : "";
      var excludedStatuses = _safeStatuses(opts.excludedStatuses, []);
      var historyStatuses = _safeStatuses(
        opts.historyStatuses,
        API.DEFAULT_HISTORY_STATUSES,
      );

      if (!userId) return [];

      return list.filter(function (ar) {
        if (!ar) return false;
        if (type && String(ar.type || "") !== type) return false;
        if (excludedStatuses.indexOf(String(ar.status || "")) >= 0) return false;

        var levels = Array.isArray(ar.levels) ? ar.levels : [];
        var hasUserLevel = levels.some(function (level) {
          return String(level && level.userId || "") === userId;
        });
        var createdByMe = String(ar.createdBy || "") === userId;
        if (!hasUserLevel && !createdByMe) return false;

        if (!hasUserLevel) return createdByMe;

        var isActiveForUser = levels.some(function (level) {
          if (String(level && level.userId || "") !== userId) return false;
          var status = String(level && level.status || "");
          return (
            API.INBOX_STATUSES.indexOf(status) >= 0 ||
            status === "in_progress" ||
            status === "waiting"
          );
        });
        if (isActiveForUser) return true;

        return levels.some(function (level) {
          if (String(level && level.userId || "") !== userId) return false;
          return historyStatuses.indexOf(String(level && level.status || "")) >= 0;
        });
      });
    },

    splitInboxOutbox: function (approvalRequests, userId, inboxStatuses) {
      var list = Array.isArray(approvalRequests) ? approvalRequests : [];
      var resolvedUserId = userId != null ? String(userId) : "";
      var statuses = _safeStatuses(inboxStatuses, API.INBOX_STATUSES);
      var inbox = [];
      var outbox = [];

      list.forEach(function (ar) {
        if (!ar || !resolvedUserId) return;
        var levels = Array.isArray(ar.levels) ? ar.levels : [];
        var userLevels = levels.filter(function (level) {
          return String(level && level.userId || "") === resolvedUserId;
        });
        if (userLevels.length === 0 && String(ar.createdBy || "") !== resolvedUserId) {
          return;
        }

        var isInbox = API.isMyTurn(ar, resolvedUserId, statuses);
        if (isInbox) inbox.push(ar);
        else outbox.push(ar);
      });

      _persistSnapshot(function (state) {
        if (!state.byUser) state.byUser = {};
        if (!state.byUser[resolvedUserId]) state.byUser[resolvedUserId] = {};
        state.byUser[resolvedUserId].inboxIds = inbox.map(function (ar) { return ar.id; });
        state.byUser[resolvedUserId].outboxIds = outbox.map(function (ar) { return ar.id; });
        state.byUser[resolvedUserId].updatedAt = Date.now();
        return state;
      });

      return { inbox: inbox, outbox: outbox };
    },

    countInboxByType: function (approvalRequests, userId, type, pendingStatuses) {
      var resolvedUserId = userId != null ? String(userId) : "";
      if (!resolvedUserId) return 0;
      var statuses = _safeStatuses(pendingStatuses, API.PENDING_STATUSES);
      var filtered = API.filterForUser(approvalRequests, {
        type: type,
        userId: resolvedUserId,
        excludedStatuses: ["cancelled"],
      });
      var split = API.splitInboxOutbox(filtered, resolvedUserId, statuses);
      var count = split.inbox.length;

      _persistSnapshot(function (state) {
        if (!state.counts) state.counts = {};
        if (!state.counts[resolvedUserId]) state.counts[resolvedUserId] = {};
        state.counts[resolvedUserId][String(type || "all")] = {
          value: count,
          updatedAt: Date.now(),
        };
        return state;
      });

      return count;
    },
  };

  function _safeStatuses(input, fallback) {
    return Array.isArray(input) ? input.slice() : (fallback || []).slice();
  }

  function _readSnapshot() {
    if (typeof window === "undefined" || !window.localStorage) return {};
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_error) {
      return {};
    }
  }

  function _persistSnapshot(mutator) {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      var state = _readSnapshot();
      var next = typeof mutator === "function" ? mutator(state) || state : state;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_error) {
      // Keep workflow logic functional even if localStorage is unavailable.
    }
  }

  return API;
})();
