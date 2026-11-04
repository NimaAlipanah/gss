/**
 * Global State Store using createStore library
 * Migrated from custom implementation to createStore pattern
 */

/**
 * Create the Store instance using createStore from package
 */

window.ClientAppConfig.APP_RAYA_SERVICE_ID = 'internship.medu.ir';



const Store = createStore({
  models: storeModels,
  localStoreKey: "INTERNSHIP_app",
});

// Initialize store with seed data if not already populated
try {
  const LOCAL_STORE_KEY = "INTERNSHIP_app";
  const STORE_INIT_MAX_ATTEMPTS = 20;
  const STORE_INIT_RETRY_MS = 25;
  // surveys عمداً persist نمی‌شود — منبع حقیقت API/DB است (نه localStorage)
  const PERSISTED_SLICE_KEYS = [
    "currentUser",
    "actionFeedback",
    "activeRoute",
    "users",
    "locations",
    "classes",
    "courses",
    "reports",
    "scores",
    "centers",
    "certificates",
    "approvalHistory",
    "notifications",
    "uiState",
  ];
  const NON_PERSISTED_SLICE_KEYS = ["surveys", "toasts"];

  function getPersistedStoreSnapshot() {
    if (typeof window === "undefined" || !window.localStorage) return null;
    try {
      return window.localStorage.getItem(LOCAL_STORE_KEY);
    } catch (storageError) {
      console.warn("Persisted store read failed:", storageError);
      return null;
    }
  }

  function hasPersistedStoreSnapshot() {
    var rawSnapshot = getPersistedStoreSnapshot();
    return typeof rawSnapshot === "string" && rawSnapshot.trim() !== "";
  }

  function parsePersistedStoreSnapshot() {
    var rawSnapshot = getPersistedStoreSnapshot();
    if (typeof rawSnapshot !== "string" || rawSnapshot.trim() === "")
      return null;
    try {
      return JSON.parse(rawSnapshot);
    } catch (parseError) {
      console.warn("Persisted store parse failed:", parseError);
      return null;
    }
  }

  function writePersistedStoreSnapshotPatch(patch) {
    if (
      typeof window === "undefined" ||
      !window.localStorage ||
      !patch ||
      typeof patch !== "object"
    )
      return;
    try {
      var currentSnapshot = parsePersistedStoreSnapshot();
      var nextSnapshot =
        currentSnapshot && typeof currentSnapshot === "object"
          ? Object.assign({}, currentSnapshot)
          : {};
      Object.keys(patch).forEach(function (key) {
        nextSnapshot[key] = patch[key];
      });
      window.localStorage.setItem(
        LOCAL_STORE_KEY,
        JSON.stringify(nextSnapshot),
      );
    } catch (storageError) {
      console.warn("Persisted store write failed:", storageError);
    }
  }

  function hydrateStoreFromSnapshot(snapshot, currentState) {
    if (!snapshot || typeof snapshot !== "object") return currentState || {};
    var state = currentState || {};
    var hydrationPatch = {};

    PERSISTED_SLICE_KEYS.forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(snapshot, key)) return;
      var snapshotValue = snapshot[key];
      var currentValue = state[key];
      var shouldHydrate = false;

      if (Array.isArray(snapshotValue)) {
        shouldHydrate =
          !Array.isArray(currentValue) || currentValue.length === 0;
      } else if (snapshotValue && typeof snapshotValue === "object") {
        shouldHydrate =
          !currentValue ||
          typeof currentValue !== "object" ||
          Object.keys(currentValue).length === 0;
      } else if (typeof snapshotValue === "string") {
        shouldHydrate = typeof currentValue !== "string" || currentValue === "";
      } else {
        shouldHydrate = currentValue == null;
      }

      if (shouldHydrate) hydrationPatch[key] = snapshotValue;
    });

    if (Object.keys(hydrationPatch).length > 0) {
      Store.update(function () {
        return hydrationPatch;
      });
      state = Object.assign({}, state, hydrationPatch);
    }

    return state;
  }

  function persistPatch(patch) {
    Object.keys(patch).forEach(function (key) {
      if (patch[key] !== null && patch[key] !== "") {
        Store.persist(key, "update", patch[key]);
      }
    });
  }

  if (Store && typeof Store.update === "function") {
    var originalUpdate = Store.update.bind(Store);
    Store.update = function (updater) {
      var result = originalUpdate(updater);
      try {
        var latestState = Store.get() || {};
        var snapshotPatch = {};
        PERSISTED_SLICE_KEYS.forEach(function (key) {
          if (Object.prototype.hasOwnProperty.call(latestState, key)) {
            snapshotPatch[key] = latestState[key];
          }
        });
        if (Object.keys(snapshotPatch).length > 0) {
          writePersistedStoreSnapshotPatch(snapshotPatch);
        }
      } catch (storageError) {
        console.warn("Store update mirror failed:", storageError);
      }
      return result;
    };
  }

  if (Store && typeof Store.persist === "function") {
    var originalPersist = Store.persist.bind(Store);
    Store.persist = function (key, action, value) {
      if (NON_PERSISTED_SLICE_KEYS.indexOf(key) >= 0) {
        return Promise.resolve(null);
      }
      if (action === "update" && typeof key === "string") {
        var mirrorPatch = {};
        mirrorPatch[key] = value;
        writePersistedStoreSnapshotPatch(mirrorPatch);
      }
      var result = originalPersist(key, action, value);
      if (result && typeof result.then === "function") {
        result = result.catch(function (persistError) {
          console.error("Store persist failed [" + key + "/" + action + "]:", persistError);
          return Promise.reject(persistError);
        });
      }
      return result;
    };
  }

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem("internship_auth_user_id");
      window.localStorage.removeItem("internship_auth_user");
      window.localStorage.removeItem("internship_statcard_visit_counts_v1");
      window.localStorage.removeItem("internship_statcard_visit_locks_v1");
      window.localStorage.removeItem("internship_statcard_prev_values_v1");
      window.localStorage.removeItem("internship_statcard_highlights_v1");
      window.localStorage.removeItem("internship_statcard_state_v2");
      // Remove remote-model slices from persisted snapshot — cached data prevents
      // createStore from fetching fresh data on load
      var _snap = parsePersistedStoreSnapshot();
      if (_snap) {
        var _changed = false;
        ['approvalRequests', 'timingPermissions', 'locations', 'users', 'classes', 'toasts', 'surveys'].forEach(function (k) {
          if (Object.prototype.hasOwnProperty.call(_snap, k)) {
            delete _snap[k];
            _changed = true;
          }
        });
        if (_changed) window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(_snap));
      }
    }
  } catch (storageError) {
    console.warn("Legacy storage cleanup failed:", storageError);
  }

  const seedData = {
    currentUser: null,
    toasts: [],
    actionFeedback: null,
    activeRoute: "",
    users: SEED_USERS,
    locations: SEED_LOCATIONS,
    classes: SEED_CLASSES,
    courses: SEED_COURSES,
    reports: SEED_REPORTS,
    scores: SEED_SCORES,
    centers: SEED_CENTERS,
    certificates: SEED_CERTIFICATES,
    surveys: [],
    approvalRequests: SEED_APPROVAL_REQUESTS,
    approvalHistory: SEED_APPROVAL_HISTORY,
    timingPermissions: SEED_TIMING_PERMISSIONS,
    notifications: SEED_NOTIFICATIONS,
    uiState: {
      statCards: {
        visitCounts: {},
        visitLocks: {},
        prevValues: {},
        highlights: {},
      },
      hqSettings: {
        consentLocationPdf: null,
      },
    },
  };

  function toTimingStageNumber(value, fallback) {
    var stage = Number(value);
    if (!Number.isFinite(stage)) stage = Number(fallback);
    if (!Number.isFinite(stage)) stage = 1;
    stage = Math.trunc(stage);
    if (stage < 1) stage = 1;
    if (stage > 3) stage = 3;
    return stage;
  }

  function stageFromTimingState(state) {
    var normalized = String(state || "");
    var match = normalized.match(/_(\d+)$/);
    if (match && match[1]) return toTimingStageNumber(match[1], 1);
    if (normalized === "approved_final") return 3;
    return null;
  }

  function normalizeTimingState(state, stage, fallbackDraft) {
    var normalized = String(state || "").trim();
    if (
      normalized === "approved_final" ||
      normalized === "rejected_at_any_stage" ||
      normalized === "cancelled_by_manager"
    )
      return normalized;
    if (
      /^(pending_stage_|needs_correction_stage_|approved_stage_)[1-3]$/.test(
        normalized,
      )
    )
      return normalized;
    if (normalized === "draft_stage_1" || fallbackDraft) return "draft_stage_1";
    return "pending_stage_" + String(toTimingStageNumber(stage, 1));
  }

  function cloneTimingStageDecision(entry, fallbackStatus) {
    var source = entry && typeof entry === "object" ? entry : {};
    return {
      status: String(source.status || fallbackStatus || "waiting"),
      viewedAt: source.viewedAt || null,
      decidedAt: source.decidedAt || null,
      comment: source.comment || "",
    };
  }

  function ensureTimingStageDecisions(stageDecisions, stage, state) {
    var activeStage = toTimingStageNumber(stage, 1);
    var decisions =
      stageDecisions && typeof stageDecisions === "object"
        ? stageDecisions
        : {};
    var next = {
      1: cloneTimingStageDecision(
        decisions["1"],
        activeStage === 1 ? "pending" : "approved",
      ),
      2: cloneTimingStageDecision(
        decisions["2"],
        activeStage === 2
          ? "pending"
          : activeStage > 2
            ? "approved"
            : "waiting",
      ),
      3: cloneTimingStageDecision(
        decisions["3"],
        activeStage === 3 ? "pending" : "waiting",
      ),
    };
    if (String(state || "").indexOf("needs_correction_stage_") === 0) {
      var correctionStage = stageFromTimingState(state) || activeStage;
      next[String(correctionStage)] = cloneTimingStageDecision(
        decisions[String(correctionStage)],
        "needs_correction",
      );
    }
    if (state === "approved_final") {
      next["1"].status = "approved";
      next["2"].status = "approved";
      next["3"].status = "approved";
    }
    if (state === "rejected_at_any_stage") {
      next[String(activeStage)].status = "rejected";
    }
    if (state === "cancelled_by_manager") {
      next["1"].status = "cancelled";
      next["2"].status = "cancelled";
      next["3"].status = "cancelled";
    }
    if (state === "draft_stage_1") {
      next["1"].status = "draft";
      next["2"].status = "waiting";
      next["3"].status = "waiting";
    }
    return next;
  }

  function createTimingItemWorkflow(stage, state, workflowSource, itemSource) {
    var resolvedStage = toTimingStageNumber(stage, 1);
    var fallbackDraft = !!(
      itemSource && String(itemSource.submitMode || "") === "draft"
    );
    var resolvedState = normalizeTimingState(
      state || (workflowSource && workflowSource.state),
      resolvedStage,
      fallbackDraft,
    );
    var stageFromStateValue = stageFromTimingState(resolvedState);
    if (stageFromStateValue != null) resolvedStage = stageFromStateValue;
    var source =
      workflowSource && typeof workflowSource === "object"
        ? workflowSource
        : {};
    var finalDecision = source.finalDecision;
    if (finalDecision !== "approved" && finalDecision !== "rejected")
      finalDecision = null;
    if (resolvedState === "approved_final") finalDecision = "approved";
    if (resolvedState === "rejected_at_any_stage") finalDecision = "rejected";
    return {
      currentStage: resolvedStage,
      state: resolvedState,
      locked: !!(source.locked != null
        ? source.locked
        : itemSource && itemSource.isLocked),
      finalDecision: finalDecision,
      lastActionAt:
        source.lastActionAt || (itemSource && itemSource.updatedAt) || null,
      lastActionBy: source.lastActionBy || null,
      stageDecisions: ensureTimingStageDecisions(
        source.stageDecisions,
        resolvedStage,
        resolvedState,
      ),
      history: Array.isArray(source.history) ? source.history.slice() : [],
    };
  }

  function buildTimingItemPermissionData(permission, item) {
    var source = item || {};
    var pd =
      source.permissionData && typeof source.permissionData === "object"
        ? source.permissionData
        : null;
    return {
      periodType:
        source.periodType || (pd && pd.periodType) || (permission && permission.periodType) || "",
      locationScope:
        source.locationScope || (pd && pd.locationScope) || (permission && permission.locationScope) || "",
      majorBranch:
        source.majorBranch || (pd && pd.majorBranch) || (permission && permission.majorBranch) || "",
      grade: source.grade || (pd && pd.grade) || (permission && permission.grade) || "",
      major: source.major || (pd && pd.major) || (permission && permission.major) || "",
      courseHours:
        source.courseHours || (pd && pd.courseHours) || (permission && permission.courseHours) || null,
      operationalPlan: Object.assign(
        {},
        (pd && pd.operationalPlan) || {},
        source.operationalPlan || (permission && permission.operationalPlan) || {},
      ),
    };
  }

  function normalizeTimingPermissionItem(permission, item, index) {
    if (!item || typeof item !== "object") return null;
    var stage =
      item.currentStage != null
        ? item.currentStage
        : item.workflow && item.workflow.currentStage != null
          ? item.workflow.currentStage
          : stageFromTimingState(item.state);
    var workflow = createTimingItemWorkflow(
      stage,
      (item.workflow && item.workflow.state) || item.state,
      item.workflow,
      item,
    );
    var permissionData = buildTimingItemPermissionData(permission, item);
    var stageKey = String(workflow.currentStage || 1);
    var note =
      item.expertNote ||
      (workflow.stageDecisions &&
        workflow.stageDecisions[stageKey] &&
        workflow.stageDecisions[stageKey].comment) ||
      "";
    return Object.assign({}, item, {
      id:
        item.id ||
        (permission && permission.id ? String(permission.id) : "tp") +
          "_item_" +
          String(index + 1),
      title:
        item.title ||
        (permissionData &&
          permissionData.operationalPlan &&
          permissionData.operationalPlan.title) ||
        "Timing item " + String(index + 1),
      permissionData: permissionData,
      workflow: workflow,
      state: workflow.state,
      currentStage: workflow.currentStage,
      isLocked: !!workflow.locked,
      lastDecision: item.lastDecision || workflow.finalDecision || "",
      expertNote: note,
    });
  }

  function createFallbackTimingItem(permission) {
    var source = permission && typeof permission === "object" ? permission : {};
    var fallback = {
      id: (source.id ? String(source.id) : "tp") + "_item_1",
      title:
        (source.operationalPlan && source.operationalPlan.title) ||
        "Main permission",
      permissionData: buildTimingItemPermissionData(source, source),
      currentStage: source.currentStage || 1,
      state: source.state || "pending_stage_1",
      isLocked: !!source.isLocked,
      lastDecision: source.lastDecision || "",
      expertNote: source.expertNote || "",
      updatedAt: source.updatedAt || source.createdAt || null,
    };
    return normalizeTimingPermissionItem(source, fallback, 0);
  }

  function normalizeTimingPermissionCase(permission) {
    if (!permission || typeof permission !== "object") return permission;
    var sourceItems =
      Array.isArray(permission.items) && permission.items.length
        ? permission.items
        : [createFallbackTimingItem(permission)];
    var normalizedItems = sourceItems
      .map(function (item, index) {
        return normalizeTimingPermissionItem(permission, item, index);
      })
      .filter(Boolean);
    if (!normalizedItems.length)
      normalizedItems = [createFallbackTimingItem(permission)];
    return Object.assign({}, permission, { items: normalizedItems });
  }

  function normalizeTimingPermissionsSlice(timingPermissions) {
    var list = Array.isArray(timingPermissions) ? timingPermissions : [];
    return list.map(function (permission) {
      return normalizeTimingPermissionCase(permission);
    });
  }

  function normalizeApprovalHistorySlice(history) {
    var list = Array.isArray(history) ? history : [];
    return list.map(function (entry) {
      if (!entry || typeof entry !== "object") return entry;
      var nextItemId = Object.prototype.hasOwnProperty.call(entry, "itemId")
        ? entry.itemId
        : null;
      var nextScope = entry.scope || (nextItemId ? "item" : "request");
      return Object.assign({}, entry, {
        itemId: nextItemId == null ? null : nextItemId,
        scope: nextScope,
      });
    });
  }

  function buildTimingWorkflowMigrationPatch(state) {
    var currentState = state || {};
    var patch = {};
    var timingPermissions = Array.isArray(currentState.timingPermissions)
      ? currentState.timingPermissions
      : [];
    var normalizedTimingPermissions =
      normalizeTimingPermissionsSlice(timingPermissions);
    if (
      JSON.stringify(normalizedTimingPermissions) !==
      JSON.stringify(timingPermissions)
    ) {
      patch.timingPermissions = normalizedTimingPermissions;
    }

    var approvalHistory = Array.isArray(currentState.approvalHistory)
      ? currentState.approvalHistory
      : [];
    var normalizedApprovalHistory =
      normalizeApprovalHistorySlice(approvalHistory);
    if (
      JSON.stringify(normalizedApprovalHistory) !==
      JSON.stringify(approvalHistory)
    ) {
      patch.approvalHistory = normalizedApprovalHistory;
    }
    return patch;
  }

  function isRealSsoSession(state) {
    var currentUser = state && state.currentUser;
    return !!(currentUser && currentUser.__sso);
  }

  function initializeStoreData(attempt) {
    var currentAttempt = typeof attempt === "number" ? attempt : 0;
    var hasPersistedSnapshot = hasPersistedStoreSnapshot();
    var persistedSnapshot = parsePersistedStoreSnapshot();
    var initialState = Store.get() || {};
    initialState = hydrateStoreFromSnapshot(persistedSnapshot, initialState);
    var isHydrated = Array.isArray(initialState.users);
    var expectsPersistedAuth = !!(
      persistedSnapshot &&
      typeof persistedSnapshot === "object" &&
      ((persistedSnapshot.currentUser &&
        persistedSnapshot.currentUser.id != null) ||
        (typeof persistedSnapshot.activeRoute === "string" &&
          persistedSnapshot.activeRoute.trim() !== ""))
    );
    var missingPersistedAuth =
      expectsPersistedAuth &&
      (!initialState.currentUser ||
        initialState.currentUser.id == null ||
        !initialState.activeRoute);

    // Avoid seeding over persisted data before the store finishes hydrating.
    if (
      hasPersistedSnapshot &&
      (!isHydrated || missingPersistedAuth) &&
      currentAttempt < STORE_INIT_MAX_ATTEMPTS
    ) {
      setTimeout(function () {
        initializeStoreData(currentAttempt + 1);
      }, STORE_INIT_RETRY_MS);
      return;
    }

    if (
      !hasPersistedSnapshot &&
      (!initialState.users || initialState.users.length === 0)
    ) {
      Store.update(() => seedData);
      persistPatch(seedData);
      initialState = Store.get() || seedData;
    }

    // Seed migration: keep users synced with the latest SEED_USERS by id.
    var currentState = Store.get() || {};
    var realSsoSession = isRealSsoSession(currentState);
    var currentUsers = Array.isArray(currentState.users)
      ? currentState.users
      : [];
    if (!realSsoSession) {
    var seededUsers = Array.isArray(SEED_USERS) ? SEED_USERS : [];
    var seedUserById = {};
    seededUsers.forEach(function (seedUser) {
      if (!seedUser || seedUser.id == null) return;
      seedUserById[String(seedUser.id)] = seedUser;
    });

    var hasUserSyncChange = false;
    var mergedUsers = currentUsers.map(function (currentUser) {
      if (!currentUser || currentUser.id == null) return currentUser;
      var replacement = seedUserById[String(currentUser.id)];
      if (!replacement) return currentUser;
      // Keep persisted/runtime user changes authoritative and only backfill from seeds.
      var next = { ...replacement, ...currentUser };
      if (JSON.stringify(next) !== JSON.stringify(currentUser))
        hasUserSyncChange = true;
      delete seedUserById[String(currentUser.id)];
      return next;
    });

    var newUsers = Object.keys(seedUserById).map(function (id) {
      return seedUserById[id];
    });
    if (newUsers.length > 0) hasUserSyncChange = true;

    if (hasUserSyncChange) {
      var nextUsers = mergedUsers.concat(newUsers);
      Store.update(() => ({ users: nextUsers }));
      Store.persist("users", "update", nextUsers);
      currentState = Object.assign({}, currentState, { users: nextUsers });
    }
    }

    // Ensure all main data slices exist when older local data is incomplete.
    var seedListSlices = [
      "locations",
      "classes",
      "courses",
      "reports",
      "scores",
      "centers",
      "certificates",
      "approvalHistory",
      "notifications",
      "toasts",
      "surveys",
    ];
    var missingSlicesPatch = {};
    seedListSlices.forEach(function (sliceKey) {
      if (!Array.isArray(currentState[sliceKey])) {
        missingSlicesPatch[sliceKey] = realSsoSession
          ? []
          : (Array.isArray(seedData[sliceKey]) ? seedData[sliceKey] : []);
      }
    });
    if (Object.keys(missingSlicesPatch).length > 0) {
      Store.update(() => missingSlicesPatch);
      persistPatch(missingSlicesPatch);
      currentState = Object.assign({}, currentState, missingSlicesPatch);
    }

    var workflowMigrationPatch =
      buildTimingWorkflowMigrationPatch(currentState);
    if (Object.keys(workflowMigrationPatch).length > 0) {
      Store.update(() => workflowMigrationPatch);
      persistPatch(workflowMigrationPatch);
      currentState = Object.assign({}, currentState, workflowMigrationPatch);
    }

    if (!currentState.uiState || typeof currentState.uiState !== "object") {
      var nextUiState = {
        statCards: {
          visitCounts: {},
          visitLocks: {},
          prevValues: {},
          highlights: {},
        },
        hqSettings: {
          consentLocationPdf: null,
        },
      };
      Store.update(() => ({ uiState: nextUiState }));
      Store.persist("uiState", "update", nextUiState);
      currentState = Object.assign({}, currentState, { uiState: nextUiState });
    } else if (
      !currentState.uiState.hqSettings ||
      typeof currentState.uiState.hqSettings !== "object"
    ) {
      var patchedUiState = Object.assign({}, currentState.uiState, {
        hqSettings: { consentLocationPdf: null },
      });
      Store.update(() => ({ uiState: patchedUiState }));
      Store.persist("uiState", "update", patchedUiState);
      currentState = Object.assign({}, currentState, {
        uiState: patchedUiState,
      });
    }

    // If selected user no longer exists after sync, clear auth state.
    var allUsersAfterSync = Array.isArray(currentState.users)
      ? currentState.users
      : [];
    var currentUser = currentState.currentUser;
    if (currentUser && currentUser.id != null) {
      var syncedCurrentUser =
        allUsersAfterSync.find(function (u) {
          return String(u.id) === String(currentUser.id);
        }) || null;
      if (!syncedCurrentUser) {
        Store.update(() => ({ currentUser: null }));
        Store.persist("currentUser", "update", null);
        currentState = Object.assign({}, currentState, { currentUser: null });
      } else if (
        JSON.stringify(syncedCurrentUser) !== JSON.stringify(currentUser)
      ) {
        Store.update(() => ({ currentUser: syncedCurrentUser }));
        Store.persist("currentUser", "update", syncedCurrentUser);
        currentState = Object.assign({}, currentState, {
          currentUser: syncedCurrentUser,
        });
      }
    }

    // Repair invalid persisted slices from older versions.
    var listSlices = ["toasts", "notifications"];
    var repairPatch = {};
    listSlices.forEach(function (sliceKey) {
      if (!Array.isArray(currentState[sliceKey])) {
        repairPatch[sliceKey] = [];
      }
    });
    if (Object.keys(repairPatch).length > 0) {
      Store.update(() => repairPatch);
      persistPatch(repairPatch);
      currentState = Object.assign({}, currentState, repairPatch);
    }

    // Toasts are ephemeral — never restore from a previous session.
    if (Array.isArray(currentState.toasts) && currentState.toasts.length > 0) {
      Store.update(function () {
        return { toasts: [] };
      });
      currentState = Object.assign({}, currentState, { toasts: [] });
    }

    // createStore may bootstrap model defaults in memory without writing an initial snapshot.
    // Persist the fully repaired state once so auth/route can survive a hard reload.
    if (!hasPersistedSnapshot) {
      persistPatch(currentState);
    }
  }

  initializeStoreData(0);
} catch (error) {
  console.error("Store initialization error:", error);
}

/**
 * Shallow equality check for store values
 * @param {*} a - First value
 * @param {*} b - Second value
 * @returns {boolean} True if values are shallowly equal
 */
function shallowEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;

  var keysA = Object.keys(a);
  var keysB = Object.keys(b);

  if (keysA.length !== keysB.length) return false;

  for (var i = 0; i < keysA.length; i++) {
    var key = keysA[i];
    if (a[key] !== b[key]) return false;
  }

  return true;
}

/**
 * Custom hook for using store state with React
 * Works with the proxy-based state from createStore
 * @param {function} selector - State selector function
 * @returns {*} Selected state
 */
function useStore(selector) {
  // Use ref to store selector to avoid re-subscription on every render
  var selectorRef = React.useRef(selector);
  selectorRef.current = selector;

  var [state, setState] = React.useState(function () {
    var proxyState = Store.get();
    return selectorRef.current ? selectorRef.current(proxyState) : proxyState;
  });

  // Store current state in ref for comparison
  var stateRef = React.useRef(state);

  React.useEffect(function () {
    // Subscribe only once on mount
    var unsubscribe = Store.subscribe(function () {
      var proxyState = Store.get();
      var selected = selectorRef.current
        ? selectorRef.current(proxyState)
        : proxyState;

      // Only update if value actually changed (shallow comparison)
      if (!shallowEqual(stateRef.current, selected)) {
        stateRef.current = selected;
        setState(selected);
      }
    });

    return unsubscribe;
  }, []); // Empty dependency array - subscribe only once

  return state;
}

// ============================================================================
// MODEL INTROSPECTION HELPERS
// ============================================================================
function isRemoteModel(modelName) {
  const model = Store.getModel(modelName);
  return !!(model && model.store === 'remote');
}

function hasRemoteAction(modelName, action) {
  const model = Store.getModel(modelName);
  if (!model || model.store !== 'remote') return false;
  const cfg = model.remoteGateway?.[action];
  return !!(cfg && (cfg.id || cfg.formId));
}

// ============================================================================
// CORE STORE HELPERS
// For local/session models: full-array persist via 'update'.
// For remote models: optimistic in-memory update + per-item gateway action.
// ============================================================================
function getItems(modelName) {
  return Store.get()[modelName] || [];
}

function saveItems(modelName, items) {
  Store.set({ [modelName]: items });
  if (!isRemoteModel(modelName)) {
    Store.persist(modelName, 'update', items);
  }
}

function addItem(modelName, item) {
  const items = getItems(modelName);
  const newItem = {
    ...item,
    id: item.id || Date.now().toString(),
    createdAt: item.createdAt || new Date().toISOString(),
  };
  const newItems = [...items, newItem];

  if (isRemoteModel(modelName)) {
    Store.set({ [modelName]: newItems });
    if (hasRemoteAction(modelName, 'create')) {
      Store.persist(modelName, 'create', newItem).catch(function (err) {
        console.error('[store] addItem remote create failed (' + modelName + '):', err);
      });
    }
  } else {
    saveItems(modelName, newItems);
  }
  return newItem;
}

function updateItem(modelName, id, updates) {
  const items = getItems(modelName);
  const index = items.findIndex(function (it) { return String(it.id) === String(id); });
  if (index === -1) return null;

  const updatedItem = Object.assign({}, items[index], updates, { updatedAt: new Date().toISOString() });
  const newItems = items.slice();
  newItems[index] = updatedItem;

  if (isRemoteModel(modelName)) {
    Store.set({ [modelName]: newItems });
    if (hasRemoteAction(modelName, 'update')) {
      Store.persist(modelName, 'update', Object.assign({ id: id }, updates)).catch(function (err) {
        console.error('[store] updateItem remote update failed (' + modelName + '):', err);
      });
    }
  } else {
    saveItems(modelName, newItems);
  }
  return updatedItem;
}

function deleteItem(modelName, id) {
  const items = getItems(modelName);
  const filtered = items.filter(function (it) { return String(it.id) !== String(id); });

  if (isRemoteModel(modelName)) {
    Store.set({ [modelName]: filtered });
    if (hasRemoteAction(modelName, 'delete')) {
      Store.persist(modelName, 'delete', { id: id }).catch(function (err) {
        console.error('[store] deleteItem remote delete failed (' + modelName + '):', err);
      });
    }
  } else {
    saveItems(modelName, filtered);
  }
}

// ============================================================================
// ASYNC VARIANTS — use when the caller needs to await the server's response.
// Returns { item?, result, error } so callers can branch on error without
// try/catch at every call site.
// ============================================================================
async function addItemAsync(modelName, item) {
  const items = getItems(modelName);
  const newItem = {
    ...item,
    id: item.id || Date.now().toString(),
    createdAt: item.createdAt || new Date().toISOString(),
  };
  const newItems = [...items, newItem];

  if (isRemoteModel(modelName)) {
    Store.set({ [modelName]: newItems });
    try {
      const result = hasRemoteAction(modelName, 'create')
        ? await Store.persist(modelName, 'create', newItem)
        : null;
      return { item: newItem, result, error: null };
    } catch (error) {
      return { item: newItem, result: null, error };
    }
  }

  saveItems(modelName, newItems);
  return { item: newItem, result: null, error: null };
}

async function updateItemAsync(modelName, id, updates) {
  const items = getItems(modelName);
  const index = items.findIndex(function (it) { return String(it.id) === String(id); });
  if (index === -1) return { item: null, result: null, error: new Error('Item not found') };

  const updatedItem = Object.assign({}, items[index], updates, { updatedAt: new Date().toISOString() });
  const newItems = items.slice();
  newItems[index] = updatedItem;

  if (isRemoteModel(modelName)) {
    Store.set({ [modelName]: newItems });
    try {
      const result = hasRemoteAction(modelName, 'update')
        ? await Store.persist(modelName, 'update', Object.assign({ id }, updates))
        : null;
      return { item: updatedItem, result, error: null };
    } catch (error) {
      return { item: updatedItem, result: null, error };
    }
  }

  saveItems(modelName, newItems);
  return { item: updatedItem, result: null, error: null };
}

async function deleteItemAsync(modelName, id) {
  const items = getItems(modelName);
  const filtered = items.filter(function (it) { return String(it.id) !== String(id); });

  if (isRemoteModel(modelName)) {
    Store.set({ [modelName]: filtered });
    try {
      const result = hasRemoteAction(modelName, 'delete')
        ? await Store.persist(modelName, 'delete', { id })
        : null;
      return { result, error: null };
    } catch (error) {
      return { result: null, error };
    }
  }

  saveItems(modelName, filtered);
  return { result: null, error: null };
}

// ============================================================================
// REFRESH — force re-fetch a remote model, optionally updating its params.
// Waits for the in-flight load to complete before returning fresh data.
// ============================================================================
var refreshModelInflight = {};
var TIMING_PERMISSION_MODELS = { timingPermissions: 1, approvalRequests: 1 };
var REMOTE_BOOTSTRAP_SKIP_MS = 60000;

function isRemoteModelsBootstrapFresh() {
  var ts = typeof window !== 'undefined' && window.__INTERNSHIP_REMOTE_MODELS_BOOTSTRAPPED__;
  return typeof ts === 'number' && (Date.now() - ts) < REMOTE_BOOTSTRAP_SKIP_MS;
}

function clearRemoteModelsBootstrapMarker() {
  if (typeof window !== 'undefined') {
    try {
      delete window.__INTERNSHIP_REMOTE_MODELS_BOOTSTRAPPED__;
    } catch (e) {
      window.__INTERNSHIP_REMOTE_MODELS_BOOTSTRAPPED__ = 0;
    }
  }
}

function invalidateTimingCasesRemoteCache() {
  if (
    typeof window !== 'undefined' &&
    typeof window.__INTERNSHIP_INVALIDATE_TIMING_CACHE__ === 'function'
  ) {
    window.__INTERNSHIP_INVALIDATE_TIMING_CACHE__();
  }
}

async function refreshModel(modelName, params, options) {
  const model = Store.getModel(modelName);
  if (!model || model.store !== 'remote') return null;

  // اگر دادهٔ از قبل fetch‌شده پاس شده، دوباره شبکه نزن
  if (options && Object.prototype.hasOwnProperty.call(options, 'data')) {
    var preloaded = options.data;
    Store.set({ [modelName]: preloaded });
    return preloaded;
  }

  var force = options && options.force;
  if (!force && !params && TIMING_PERMISSION_MODELS[modelName] && isRemoteModelsBootstrapFresh()) {
    var existing = Store.state._data && Store.state._data[modelName];
    if (existing !== undefined) return existing;
  }

  if (force) {
    clearRemoteModelsBootstrapMarker();
    invalidateTimingCasesRemoteCache();
  }

  var inflightKey = modelName + (params ? JSON.stringify(params) : '');
  if (refreshModelInflight[inflightKey]) return refreshModelInflight[inflightKey];

  refreshModelInflight[inflightKey] = (async function () {
    try {
      if (params) {
        Store.setParams(modelName, params, 'fetch');
      }
      Store.reset(modelName);

      // Accessing the proxy triggers ensureSliceLoaded()
      Store.get()[modelName]; // eslint-disable-line no-unused-expressions

      const loadingPromise = Store.state.__loading && Store.state.__loading[modelName];
      if (loadingPromise) {
        await loadingPromise;
      }
      return Store.state._data && Store.state._data[modelName];
    } catch (err) {
      console.warn('[internship] refreshModel failed:', modelName, err);
      return null;
    }
  })().finally(function () {
    delete refreshModelInflight[inflightKey];
  });

  return refreshModelInflight[inflightKey];
}

/** timingPermissions + approvalRequests share one upstream list — coalesce refresh calls. */
async function refreshTimingPermissionModels(options) {
  try {
    return await Promise.all([
      refreshModel('timingPermissions', null, options),
      refreshModel('approvalRequests', null, options),
    ]);
  } catch (err) {
    console.warn('[internship] refreshTimingPermissionModels failed:', err);
    return [null, null];
  }
}

if (typeof window !== 'undefined') {
  window.refreshTimingPermissionModels = refreshTimingPermissionModels;
  window.refreshInternshipRemoteModel = refreshModel;
}
