// ===================== TIMING PERMISSION APPROVAL PAGE =====================
// Shared list page for region expert, province expert, and HQ

function TimingPermissionApprovalPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var timingPermissions = useStore(function (s) { return s.timingPermissions || []; }) || [];
  var approvalRequests = useStore(function (s) { return s.approvalRequests || []; }) || [];
  var approvalHistory = useStore(function (s) { return s.approvalHistory || []; }) || [];
  var uiState = useStore(function (s) { return s.uiState || {}; }) || {};

  var DISPLAY_MODES = [
    { key: "default", label: "پیش‌فرض", icon: "view_agenda" },
    { key: "table", label: "جدولی", icon: "table_rows" },
    { key: "box", label: "جعبه‌ای", icon: "dashboard" },
  ];

  function fa(value) {
    return Formatters.toPersianDigits(value);
  }
  function fmtDateTime(v) {
    return fa(DateUtils.formatDisplayDateTime(v));
  }
  function fmtDateOnly(v) {
    return fa(DateUtils.formatDisplayDate(v));
  }
  function fmtDateRange(start, end) {
    if (!start && !end) return "ثبت نشده";
    if (start && end) return fmtDateOnly(start) + " تا " + fmtDateOnly(end);
    return fmtDateOnly(start || end);
  }
  function displayMajorLabel(major) {
    var m = String(major || "").trim();
    if (!m || m === "-") return "—";
    if (/^\d+$/.test(m)) return getSidaMajorLabel(m);
    return fa(m);
  }
  function resolveBranchLabel(tp) {
    return resolveTimingPermissionBranchLabel(tp);
  }
  function resolveMajorFieldDisplay(tp) {
    return resolveTimingPermissionMajorFieldDisplay(tp, fa);
  }
  function renderDetailButton(onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50"
      >
        <span className="material-symbols-outlined text-sm leading-none">visibility</span>
        جزئیات
      </button>
    );
  }

  var _useTab = React.useState("inbox");
  var activeTab = _useTab[0];
  var setActiveTab = _useTab[1];
  var _useDisplayModeByTab = React.useState({ inbox: "default", outbox: "default" });
  var displayModeByTab = _useDisplayModeByTab[0];
  var setDisplayModeByTab = _useDisplayModeByTab[1];
  var _useMajorLabelsTick = React.useState(0);
  var majorLabelsTick = _useMajorLabelsTick[0];
  var bumpMajorLabelsTick = _useMajorLabelsTick[1];

  React.useEffect(function () {
    refreshTimingPermissionModels({ force: true })
      .then(function () { return Actions.pruneStaleTimingOutboxCache && Actions.pruneStaleTimingOutboxCache(); })
      .catch(function () {});
    Actions.checkSlaWarnings();
  }, []);

  React.useEffect(function () {
    function onReviewDone() {
      refreshTimingPermissionModels({ force: true })
        .then(function () {
          setActiveTab("outbox");
        })
        .catch(function () {});
    }
    window.addEventListener("internship:review-decision-done", onReviewDone);
    return function () {
      window.removeEventListener("internship:review-decision-done", onReviewDone);
    };
  }, []);

  function getPeriodLabel(value) {
    var found = PERIOD_TYPES.find(function (item) { return item.value === value; });
    return (found && found.label) || value || "-";
  }

  function getLocationLabel(value) {
    var found = LOCATION_SCOPES.find(function (item) { return item.value === value; });
    return (found && found.label) || value || "-";
  }

  function getGradeLabel(value) {
    if (!value) return "-";
    if (String(value) === "11") return "پایه یازدهم";
    if (String(value) === "12") return "پایه دوازدهم";
    return "پایه " + String(value);
  }

  function getDecisionText(status) {
    if (status === "approved") return "تأیید نهایی";
    if (status === "rejected") return "رد شده";
    if (status === "returned") return "بازگشت برای اصلاح";
    if (status === "partially_approved") return "تأیید جزئی";
    if (status === "closed_mixed") return "مختومه ترکیبی";
    return "در جریان";
  }

  function getDecisionTone(status, isMyTurn) {
    if (isMyTurn) return { chipClass: "border-blue-200 bg-blue-50 text-blue-700" };
    if (status === "approved") return { chipClass: "border-emerald-200 bg-emerald-50 text-emerald-700" };
    if (status === "rejected") return { chipClass: "border-rose-200 bg-rose-50 text-rose-700" };
    if (status === "returned") return { chipClass: "border-amber-200 bg-amber-50 text-amber-700" };
    if (status === "partially_approved") return { chipClass: "border-cyan-200 bg-cyan-50 text-cyan-700" };
    if (status === "closed_mixed") return { chipClass: "border-violet-200 bg-violet-50 text-violet-700" };
    return { chipClass: "border-slate-200 bg-slate-50 text-slate-700" };
  }

  function getCaseActionability(ar) {
    var permission = timingPermissions.find(function (item) { return String(item.id) === String(ar.entityId); }) || (ar && ar.timingPermission) || null;
    var items = Array.isArray(permission && permission.items) ? permission.items : [];
    var actionable = [];
    var viewOnly = [];
    items.forEach(function (item) {
      var access = Actions.canActOnTimingPermissionItem(ar.id, item && item.id, currentUser && currentUser.id);
      if (access && access.canAct) actionable.push(item);
      else viewOnly.push({ item: item, reason: access && access.reason ? access.reason : "خارج از دسترسی" });
    });
    return {
      actionableCount: actionable.length,
      viewOnlyCount: viewOnly.length,
      isInbox: actionable.length > 0,
      firstDenyReason: viewOnly.length ? viewOnly[0].reason : "",
    };
  }

  function actorStageFromUser(user) {
    if (!user) return null;
    if (user.role === "region_expert") return 1;
    if (user.role === "province_expert") return 2;
    if (user.role === "hq") return 3;
    var OrgPathScope = (typeof window !== "undefined" && window.OrgPathScope) || null;
    var path = String(
      (user && (user.path || user._orgPath || user.orgPath || user.regionPath || user.provincePath || "")) || ""
    );
    var tier = OrgPathScope && typeof OrgPathScope.orgPathTier === "function"
      ? OrgPathScope.orgPathTier(path)
      : "unknown";
    if (tier === "region") return 1;
    if (tier === "province") return 2;
    if (tier === "hq") return 3;
    return null;
  }

  function hasMyDecisionOnCase(ar, tp) {
    var me = currentUser && currentUser.id;
    if (!me || !ar) return false;
    var reqId = String(ar.id || "");
    var directHistoryHit = approvalHistory.some(function (h) {
      if (!h) return false;
      if (String(h.requestId || "") !== reqId) return false;
      if (String(h.actorId || "") !== String(me)) return false;
      return h.action === "approve" || h.action === "reject" || h.action === "return";
    });
    if (directHistoryHit) return true;

    var myStage = actorStageFromUser(currentUser);
    if (!myStage) return false;
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    return items.some(function (item) {
      if (!item) return false;
      var wf = item.workflow || {};
      var state = String(wf.state || item.state || "");
      var currentStage = Number(wf.currentStage || item.currentStage || 1);
      var stageDecisions = (wf && wf.stageDecisions) || {};
      var stageDecision = stageDecisions[String(myStage)] || stageDecisions[myStage] || {};
      var stageStatus = String((stageDecision && stageDecision.status) || "");
      if (stageStatus === "approved" || stageStatus === "rejected" || stageStatus === "returned") return true;
      if (state.indexOf("approved_stage_" + String(myStage)) === 0) return true;
      if (state.indexOf("rejected_at_stage_" + String(myStage)) === 0) return true;
      if (state === "rejected_at_any_stage" && currentStage === myStage) return true;
      if (state === "needs_manager_correction" && currentStage <= myStage) return true;
      return false;
    });
  }

  function getActiveStages(tp) {
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    var stageSet = {};
    items.forEach(function (item) {
      var wf = item.workflow || {};
      var state = String(wf.state || item.state || "");
      var stage = Number(wf.currentStage || item.currentStage || 1);
      var isPending = state === ("pending_stage_" + stage) || state === ("needs_correction_stage_" + stage);
      if (isPending) stageSet[stage] = true;
    });
    var stageLabels = { 1: "منطقه", 2: "استان", 3: "ستاد" };
    return Object.keys(stageSet).map(function (s) { return stageLabels[Number(s)] || ("مرحله " + fa(s)); });
  }

  function getCaseFlowSummary(tp) {
    var items = Array.isArray(tp && tp.items) ? tp.items : [];
    var stageLabels = { 1: "منطقه", 2: "استان", 3: "ستاد" };
    var counts = {
      pending: 0,
      approved: 0,
      rejected: 0,
      returned: 0,
      final: 0,
    };
    var highestPendingStage = 0;

    items.forEach(function (item) {
      var wf = item && item.workflow ? item.workflow : {};
      var state = String((wf && wf.state) || item.state || "");
      var stage = Number((wf && wf.currentStage) || item.currentStage || 1);
      if (!Number.isFinite(stage) || stage < 1 || stage > 3) stage = 1;

      if (state.indexOf("pending_stage_") === 0 || state.indexOf("needs_correction_stage_") === 0) {
        counts.pending += 1;
        if (stage > highestPendingStage) highestPendingStage = stage;
      } else if (state.indexOf("approved_stage_") === 0 || state === "approved_final") {
        counts.approved += 1;
      } else if (state === "rejected_at_any_stage" || state.indexOf("rejected_at_stage_") === 0) {
        counts.rejected += 1;
      } else if (state === "needs_manager_correction") {
        counts.returned += 1;
      }
      if (state === "approved_final" || state === "rejected_at_any_stage") {
        counts.final += 1;
      }
    });

    var currentStageLabel = highestPendingStage > 0 ? (stageLabels[highestPendingStage] || ("مرحله " + fa(highestPendingStage))) : "پایان گردش";
    var routeText = "مدیر → منطقه → استان → ستاد";
    return {
      routeText: routeText,
      currentStageLabel: currentStageLabel,
      countsText:
        "در انتظار: " + fa(counts.pending) +
        " | تاییدشده: " + fa(counts.approved) +
        " | برگشتی: " + fa(counts.returned) +
        " | ردشده: " + fa(counts.rejected),
    };
  }

  function getRequestPresentation(ar, tp) {
    var plan = (tp && tp.operationalPlan) || {};
    var actionability = getCaseActionability(ar);
    var tone = getDecisionTone(ar && ar.status, actionability.isInbox);
    var activeStages = getActiveStages(tp);
    var flowSummary = getCaseFlowSummary(tp);
    return {
      caseTitle: (tp && tp.caseTitle) || "پرونده مجوز دوره کارآموزی",
      caseDescription: (tp && tp.caseDescription) || "",
      schoolLabel: typeof resolveTimingPermissionSchoolDisplay === "function"
        ? resolveTimingPermissionSchoolDisplay(tp)
        : ((tp && tp.school) || "-"),
      managerLabel: (tp && tp.managerName) || "-",
      requestTypeLabel: getPeriodLabel(tp && tp.periodType) + " - " + getLocationLabel(tp && tp.locationScope),
      academicYearLabel: fa((tp && tp.academicYear) || "—"),
      gradeLabel: getGradeLabel(tp && tp.grade),
      branchLabel: resolveBranchLabel(tp),
      majorLabel: displayMajorLabel(tp && tp.major),
      majorFieldLabel: resolveMajorFieldDisplay(tp),
      hoursLabel: fa((tp && tp.courseHours) || (plan && plan.totalHours) || "—"),
      dateLabel: fmtDateRange(plan.startDate, plan.endDate),
      createdAtLabel: fmtDateTime((tp && tp.createdAt) || (ar && ar.submittedAt) || (ar && ar.updatedAt)),
      caseItemsCount: Array.isArray(tp && tp.items) ? tp.items.length : 1,
      actionableCount: actionability.actionableCount,
      viewOnlyCount: actionability.viewOnlyCount,
      isInbox: actionability.isInbox,
      approvalChipClass: tone.chipClass,
      approvalChipLabel: actionability.isInbox ? "نیازمند اقدام شما" : getDecisionText(ar && ar.status),
      firstDenyReason: actionability.firstDenyReason,
      activeStages: activeStages,
      flowRouteText: flowSummary.routeText,
      flowCurrentStageLabel: flowSummary.currentStageLabel,
      flowCountsText: flowSummary.countsText,
    };
  }

  function handleSelect(arId) {
    var latestUiState = (Store.get() && Store.get().uiState) || uiState || {};
    var nextUiState = Object.assign({}, latestUiState, {
      timingApprovalDetail: { requestId: arId, caseItemId: null, selectedItemIds: [] },
    });
    Store.update(function () { return { uiState: nextUiState }; });
    Store.persist("uiState", "update", nextUiState);
    Actions.navigate("timing-approvals-detail", { requestId: arId });
  }

  var userRole = currentUser && currentUser.role;
  var OrgPathScope = (typeof window !== "undefined" && window.OrgPathScope) || null;

  function inGeographicScope(ar, strict) {
    if (!OrgPathScope || !OrgPathScope.schoolOrgPathInActorScope) return true;
    var tp = (ar && ar.timingPermission) || timingPermissions.find(function (item) {
      return String(item.id) === String(ar && ar.entityId);
    }) || null;
    return OrgPathScope.schoolOrgPathInActorScope(currentUser, userRole, ar, tp, strict !== false);
  }

  function isExpertOutboxRow(ar) {
    return ar && (ar._inExpertOutbox === true || ar._inExpertOutbox === "true");
  }

  // Keep every case within the user's geographic scope. The inbox/outbox split is decided by
  // per-item actionability (getCaseActionability.isInbox) — NOT by the AR level — so cases the
  // user already acted on and forwarded (now at another level) still surface in the outbox.
  var myApprovals = React.useMemo(function () {
    return approvalRequests.filter(function (ar) {
      if (!ar || String(ar.type || "") !== "timing_permission") return false;
      if (!inGeographicScope(ar, false)) return false;
      return true;
    });
  }, [approvalRequests, timingPermissions, currentUser]);

  var inboxApprovals = React.useMemo(function () {
    return myApprovals.filter(function (ar) { return getCaseActionability(ar).isInbox; });
  }, [myApprovals, timingPermissions, currentUser]);

  var outboxApprovals = React.useMemo(function () {
    return myApprovals.filter(function (ar) {
      if (getCaseActionability(ar).isInbox) return false;
      if (!inGeographicScope(ar, true)) return false;
      if (isExpertOutboxRow(ar)) return true;
      var tp = timingPermissions.find(function (item) { return String(item.id) === String(ar.entityId); }) || (ar && ar.timingPermission) || null;
      return hasMyDecisionOnCase(ar, tp);
    });
  }, [myApprovals, timingPermissions, currentUser, approvalHistory]);
  var outboxCacheByUser = (uiState && uiState.timingOutboxByUser) || {};
  var outboxCacheFromLocalStorage = {};
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      var rawOutbox = window.localStorage.getItem("internship_timing_outbox_v1");
      if (rawOutbox) {
        var parsedOutbox = JSON.parse(rawOutbox);
        if (parsedOutbox && typeof parsedOutbox === "object") outboxCacheFromLocalStorage = parsedOutbox;
      }
    }
  } catch (_err) {}
  var actorPathKey = String((currentUser && (currentUser.path || currentUser._orgPath || currentUser.orgPath || currentUser.regionPath || currentUser.provincePath)) || "").trim();
  var actorRoleKey = String((currentUser && currentUser.role) || "").trim();
  var actorSignatureKey = "sig:" + actorRoleKey + "|" + actorPathKey;
  var cachedOutboxApprovals = React.useMemo(function () {
    var cachedOutboxMap = Object.assign(
      {},
      outboxCacheByUser[actorSignatureKey] || {},
      outboxCacheFromLocalStorage[actorSignatureKey] || {},
    );
    var outboxKnownIds = {};
    outboxApprovals.forEach(function (ar) { outboxKnownIds[String(ar.id)] = true; });
    return Object.keys(cachedOutboxMap).map(function (requestId) {
      var entry = cachedOutboxMap[requestId] || {};
      var tpSnapshot = entry.timingPermission || null;
      var schoolPath = tpSnapshot && tpSnapshot.schoolOrgPath ? String(tpSnapshot.schoolOrgPath) : "";
      return {
        id: requestId,
        type: "timing_permission",
        entityId: entry.entityId || String(requestId).replace(/^ar_/, ""),
        status: entry.action === "reject" ? "rejected" : (entry.action === "return" ? "returned" : "approved"),
        sourcePath: schoolPath || null,
        timingPermission: tpSnapshot,
        updatedAt: entry.actedAt || null,
        createdAt: entry.actedAt || null,
        _inExpertOutbox: true,
      };
    }).filter(function (ar) {
      if (outboxKnownIds[String(ar.id)]) return false;
      return inGeographicScope(ar, true);
    });
  }, [outboxApprovals, outboxCacheByUser, actorSignatureKey, currentUser, timingPermissions]);
  var mergedOutboxApprovals = React.useMemo(function () {
    return outboxApprovals.concat(cachedOutboxApprovals);
  }, [outboxApprovals, cachedOutboxApprovals]);
  var visibleApprovals = React.useMemo(function () {
    return activeTab === "inbox" ? inboxApprovals : mergedOutboxApprovals;
  }, [activeTab, inboxApprovals, mergedOutboxApprovals]);
  var displayMode = displayModeByTab[activeTab] || "default";

  var approvalMajorIdsKey = React.useMemo(function () {
    var cases = visibleApprovals.map(function (ar) {
      return timingPermissions.find(function (item) {
        return item.id === ar.entityId;
      }) || (ar && ar.timingPermission) || null;
    }).filter(Boolean);
    return collectTimingPermissionMajorIds(cases).slice().sort().join(",");
  }, [visibleApprovals, timingPermissions]);

  React.useEffect(function () {
    if (typeof fetchSidaMajorLabels !== "function") return;
    if (!approvalMajorIdsKey) return;
    var ids = approvalMajorIdsKey.split(",").filter(Boolean);
    if (!ids.length) return;
    fetchSidaMajorLabels(ids)
      .then(function () {
        bumpMajorLabelsTick(function (n) {
          return n + 1;
        });
      })
      .catch(function () {});
  }, [approvalMajorIdsKey]);

  return (
    <div className="space-y-5">
      <div className="internship-guides-embed-root w-full" />
      <LegacyModuleReadOnlyBanner route="timing-approvals" user={currentUser} />
      <section className="overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50/40 to-sky-50/60 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
        <div className="px-5 py-5 md:px-7 md:py-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white/90 px-3 py-1 text-[11px] font-semibold text-indigo-700">
            <span className="material-symbols-outlined text-sm leading-none">workspace_premium</span>
            کارتابل حرفه‌ای مجوزهای کارآموزی
          </div>
          <h1 className="mt-3 text-xl font-black text-slate-900 md:text-2xl">درخواست‌های تأیید مجوز دوره کارآموزی</h1>
          <p className="mt-1 text-sm text-slate-600">هر ردیف یک پرونده کامل است؛ صندوق ورودی برای اقدام فوری و صندوق خروجی برای رهگیری تصمیم‌های ثبت‌شده شما.</p>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          {[{ key: "inbox", label: "صندوق ورودی", count: inboxApprovals.length, icon: "move_to_inbox" }, { key: "outbox", label: "صندوق خروجی", count: mergedOutboxApprovals.length, icon: "outbox" }].map(function (tab) {
            var isActive = activeTab === tab.key;
            return (
              <button key={tab.key} type="button" onClick={function () { setActiveTab(tab.key); }} className={"inline-flex items-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold transition-all " + (isActive ? "border-indigo-300 bg-indigo-50 text-indigo-700 shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}>
                <span className="material-symbols-outlined text-base leading-none">{tab.icon}</span>
                {tab.label + " (" + fa(tab.count) + ")"}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {DISPLAY_MODES.map(function (item) {
            var isActive = displayMode === item.key;
            return (
              <button key={item.key} type="button" onClick={function () { setDisplayModeByTab(function (prev) { return Object.assign({}, prev, { [activeTab]: item.key }); }); }} className={"inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors " + (isActive ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
                <span className="material-symbols-outlined text-base leading-none">{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {visibleApprovals.length > 0 ? (
        <div className="space-y-4">
          {displayMode === "default" && (
            <div className="space-y-3">
              {visibleApprovals.map(function (ar) {
                var tp = timingPermissions.find(function (item) { return item.id === ar.entityId; }) || (ar && ar.timingPermission) || null;
                var ui = getRequestPresentation(ar, tp);
                return (
                  <div key={ar.id} className={"w-full rounded-3xl border p-4 md:p-5 text-right transition-all shadow-[0_10px_30px_rgba(15,23,42,0.04)] " + (ui.isInbox ? "border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/60" : "border-slate-200 bg-white hover:border-slate-300")}>
                    <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-slate-900">{ui.caseTitle}</span>
                          <StatusBadge status={ar.status} />
                          <span className={"table-chip " + ui.approvalChipClass}>{ui.approvalChipLabel}</span>
                        </div>
                        <p className="text-[12px] text-slate-500 mt-2">{ui.requestTypeLabel + " | " + ui.academicYearLabel + " | " + ui.gradeLabel + " | " + ui.branchLabel + " | " + ui.majorFieldLabel + " | " + ui.hoursLabel + " ساعت"}</p>
                      </div>
                      <div className="text-left">
                        <span className="inline-flex items-center rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 tabular-nums">{ui.createdAtLabel}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                      <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
                        <p className="text-[11px] text-slate-500">شاخص پرونده</p>
                        <p className="text-xs text-slate-700 mt-1">{"کل مجوزها: " + fa(ui.caseItemsCount) + " | قابل اقدام: " + fa(ui.actionableCount)}</p>
                        <p className="text-xs text-slate-600 mt-1">{ui.schoolLabel + " | " + ui.managerLabel}</p>
                      </div>
                      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 px-3 py-2.5 lg:col-span-2">
                        <p className="text-[11px] text-indigo-700 font-semibold">{"وضعیت گردش پرونده: " + ui.flowCurrentStageLabel}</p>
                        <p className="text-[11px] text-slate-600 mt-1">{ui.flowRouteText}</p>
                        <p className="text-[11px] text-slate-700 mt-1">{ui.flowCountsText}</p>
                        {ui.activeStages && ui.activeStages.length > 0 && (
                          <p className="text-[11px] text-purple-700 mt-1 font-medium">{"مراحل فعال: " + ui.activeStages.join(" | ")}</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-xs text-blue-700 font-medium">{"بازه تاریخ: " + ui.dateLabel}</p>
                        {ui.caseDescription ? <p className="text-xs text-slate-600 mt-1 line-clamp-2">{ui.caseDescription}</p> : null}
                        {!ui.isInbox && ui.firstDenyReason ? <p className="text-xs text-slate-500 mt-1">{ui.firstDenyReason}</p> : null}
                      </div>
                      {renderDetailButton(function () { handleSelect(ar.id); })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {displayMode === "table" && (
            <Table
              columns={[
                { key: "requestType", label: "عنوان پرونده", render: function (_, row) { return <span className="table-cell-title">{row.caseTitle}</span>; } },
                { key: "count", label: "تعداد مجوز", render: function (_, row) { return <span className="table-cell-muted">{fa(row.caseItemsCount)}</span>; }, sortValue: function (_, row) { return Number(row.caseItemsCount || 0); } },
                { key: "actionable", label: "قابل اقدام", render: function (_, row) { return <span className="table-chip border border-emerald-200 bg-emerald-50 text-emerald-700">{fa(row.actionableCount)}</span>; }, sortValue: function (_, row) { return Number(row.actionableCount || 0); } },
                { key: "flow", label: "گردش پرونده", render: function (_, row) { return <span className="table-chip border border-indigo-200 bg-indigo-50 text-indigo-700">{row.flowCurrentStageLabel}</span>; } },
                { key: "status", label: "وضعیت", render: function (_, row) {
                  return (
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      <StatusBadge status={row.raw.status} />
                      <span className={"table-chip " + row.approvalChipClass}>{row.approvalChipLabel}</span>
                    </div>
                  );
                } },
                { key: "detail", label: "اطلاعات", render: function (_, row) {
                  return (
                    <div className="space-y-0.5">
                      <span className="table-cell-muted block">{row.academicYearLabel + " | " + row.gradeLabel + " | " + row.branchLabel}</span>
                      <span className="table-cell-muted block">{row.majorFieldLabel}</span>
                      <span className="text-[11px] text-blue-700">{row.dateLabel}</span>
                    </div>
                  );
                } },
                { key: "createdAt", label: "تاریخ ثبت", render: function (_, row) { return <span className="text-xs text-slate-500 tabular-nums">{row.createdAtLabel}</span>; }, sortValue: function (_, row) { return row.raw.createdAt || row.raw.submittedAt || ""; } },
                { key: "open", label: "اقدامات", sortable: false, render: function (_, row) { return renderDetailButton(function () { handleSelect(row.raw.id); }); } },
              ]}
              data={visibleApprovals.map(function (ar) {
                void majorLabelsTick;
                var tp = timingPermissions.find(function (item) { return item.id === ar.entityId; }) || (ar && ar.timingPermission) || null;
                return Object.assign({ raw: ar }, getRequestPresentation(ar, tp));
              })}
              emptyMessage="درخواستی برای نمایش وجود ندارد"
            />
          )}

          {displayMode === "box" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleApprovals.map(function (ar) {
                var tp = timingPermissions.find(function (item) { return item.id === ar.entityId; }) || (ar && ar.timingPermission) || null;
                var ui = getRequestPresentation(ar, tp);
                return (
                  <div key={ar.id} className={"w-full rounded-2xl border p-4 text-right transition-all shadow-sm " + (ui.isInbox ? "border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-sky-50/60" : "border-slate-200 bg-white hover:border-slate-300")}>
                    <p className="text-sm font-bold text-slate-900">{ui.caseTitle}</p>
                    <p className="text-xs text-slate-500 mt-1">{ui.academicYearLabel + " | " + ui.gradeLabel + " | " + fa(ui.caseItemsCount) + " مجوز"}</p>
                    <p className="text-xs text-blue-700 mt-1">{ui.dateLabel}</p>
                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      <span className="table-chip border border-emerald-200 bg-emerald-50 text-emerald-700">{"قابل اقدام: " + fa(ui.actionableCount)}</span>
                      <span className="table-chip border border-indigo-200 bg-indigo-50 text-indigo-700">{ui.flowCurrentStageLabel}</span>
                      <span className={"table-chip " + ui.approvalChipClass}>{ui.approvalChipLabel}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 tabular-nums">{ui.createdAtLabel}</span>
                      {renderDetailButton(function () { handleSelect(ar.id); })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          icon="schedule"
          title={activeTab === "inbox" ? "درخواستی در صندوق ورودی وجود ندارد" : "درخواستی در صندوق خروجی وجود ندارد"}
          description={activeTab === "inbox" ? "پرونده‌ای با مجوز قابل اقدام برای شما ثبت نشده است." : "هنوز اقدامی از نوع تایید، رد یا برگشت توسط شما روی پرونده‌ها ثبت نشده است."}
        />
      )}
    </div>
  );
}
