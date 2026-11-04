// ===================== TIMING PERMISSION APPROVAL DETAIL PAGE =====================

function TimingPermissionApprovalDetailPage() {
  var currentUser = useStore(function (s) { return s.currentUser; });
  var timingPermissions = useStore(function (s) { return s.timingPermissions || []; }) || [];
  var approvalRequests = useStore(function (s) { return s.approvalRequests || []; }) || [];
  var uiState = useStore(function (s) { return s.uiState || {}; }) || {};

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
  function renderRowActionButton(label, icon, className, onClick, disabled) {
    return (
      <button
        type="button"
        disabled={!!disabled}
        onClick={onClick}
        className={"inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 " + className}
      >
        <span className="material-symbols-outlined text-sm leading-none">{icon}</span>
        {label}
      </button>
    );
  }
  function fmtDisplayText(value) {
    if (value == null || value === "") return "—";
    return fa(String(value));
  }
  function renderDetailField(icon, label, value, className) {
    return (
      <div className={"rounded-xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/90 p-3 shadow-sm " + (className || "")}>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="material-symbols-outlined text-base text-indigo-500 leading-none">{icon}</span>
          <p className="text-[11px] font-semibold text-slate-500">{label}</p>
        </div>
        <p className="text-sm font-semibold text-slate-800 leading-snug tabular-nums">{value}</p>
      </div>
    );
  }
  function openPermitPrint(caseId, itemId) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("internship:open-permit-print", {
      detail: { caseId: String(caseId || ""), itemId: String(itemId || "") },
    }));
  }
  function isIssuedItem(item) {
    var state = String((item && item.workflow && item.workflow.state) || (item && item.state) || "");
    return state === "approved_final" || state === "registered";
  }
  function renderPermitFlowTimeline(flowInstanceId, fallbackRequest, fallbackEntries) {
    var instanceId = String(flowInstanceId || "").trim();
    if (instanceId) {
      return (
        <div
          className="internship-permit-flow-timeline-embed w-full min-h-[120px]"
          data-flow-instance-id={instanceId}
        />
      );
    }
    return <ApprovalTimeline request={fallbackRequest} entries={fallbackEntries || []} />;
  }
  function buildItemApprovalRequest(it, workflow) {
    var state = String(workflow.state || "");
    var currentStage = Number(workflow.currentStage || 1);
    var stageDecisions = workflow.stageDecisions || {};
    var reqStatus = "in_progress";
    if (state === "approved_final" || state === "registered") reqStatus = "approved";
    else if (state === "rejected_at_any_stage") reqStatus = "rejected";
    else if (state === "needs_manager_correction" || state.indexOf("needs_correction") === 0) reqStatus = "returned";
    var stageDefs = [
      { key: "1", role: "region_expert", label: "کارشناس منطقه" },
      { key: "2", role: "province_expert", label: "کارشناس استان" },
      { key: "3", role: "hq", label: "کارشناس ستاد" },
    ];
    var levels = stageDefs.map(function (def) {
      var stageNum = Number(def.key);
      var dec = stageDecisions[def.key] || { status: "waiting" };
      var levelStatus = "waiting";
      if (dec.status && dec.status !== "waiting") {
        levelStatus = dec.status;
      } else if (state === "approved_final" || state === "registered") {
        levelStatus = "approved";
      } else if (stageNum < currentStage) {
        levelStatus = "approved";
      } else if (stageNum === currentStage) {
        if (state === "rejected_at_any_stage") levelStatus = "rejected";
        else if (state === "needs_manager_correction" || state.indexOf("needs_correction") === 0) levelStatus = "returned";
        else levelStatus = "pending";
      }
      return {
        role: def.role,
        label: def.label,
        status: levelStatus,
        comment: dec.comment || "",
        decidedAt: dec.decidedAt || "",
        assignedAt: dec.assignedAt || "",
      };
    });
    return { levels: levels, currentLevel: currentStage - 1, status: reqStatus };
  }

  var _modelsLoadedState = React.useState(false);
  var modelsLoaded = _modelsLoadedState[0];
  var setModelsLoaded = _modelsLoadedState[1];

  React.useEffect(function () {
    refreshTimingPermissionModels({ force: true })
      .catch(function () {})
      .finally(function () {
        setModelsLoaded(true);
      });
  }, []);

  React.useEffect(function () {
    function syncRequestIdFromHash() {
      var params = getHashQueryParams();
      var rid = params.requestId || params.rid || '';
      if (!rid) return;
      var current = ((Store.get() && Store.get().uiState) || {}).timingApprovalDetail || {};
      if (String(current.requestId || '') === String(rid)) return;
      updateDetailState({ requestId: rid, caseItemId: null, selectedItemIds: [] });
    }
    syncRequestIdFromHash();
    window.addEventListener('hashchange', syncRequestIdFromHash);
    return function () {
      window.removeEventListener('hashchange', syncRequestIdFromHash);
    };
  }, []);

  React.useEffect(function () {
    function onReviewDone() {
      refreshTimingPermissionModels({ force: true }).catch(function () {});
    }
    window.addEventListener('internship:review-decision-done', onReviewDone);
    return function () {
      window.removeEventListener('internship:review-decision-done', onReviewDone);
    };
  }, []);

  function reviewStageFromItem(item) {
    var wf = getItemWorkflow(item);
    var stage = Number(wf.currentStage || 1);
    if (stage === 2) return "province";
    if (stage === 3) return "hq";
    return "region";
  }

  function openReviewDecision(caseId, itemId, action, itemIds, reviewStage) {
    var ids = Array.isArray(itemIds) && itemIds.length
      ? itemIds.map(function (id) { return String(id || ""); }).filter(Boolean)
      : (itemId ? [String(itemId)] : []);
    window.dispatchEvent(
      new CustomEvent('internship:open-review-decision', {
        detail: {
          caseId: String(caseId || ''),
          itemId: String(itemId || ids[0] || ''),
          itemIds: ids,
          reviewStage: reviewStage || undefined,
          action: action,
        },
      }),
    );
  }

  var hashParams = getHashQueryParams();
  var detailState = (uiState && uiState.timingApprovalDetail) || {};
  var requestId = detailState.requestId || hashParams.requestId || hashParams.rid || "";

  var _useSelectedItemIds = React.useState(Array.isArray(detailState.selectedItemIds) ? detailState.selectedItemIds : []);
  var selectedItemIds = _useSelectedItemIds[0];
  var setSelectedItemIds = _useSelectedItemIds[1];
  // Detail modal state
  var _useDetailModal = React.useState({ open: false, item: null });
  var detailModal = _useDetailModal[0];
  var setDetailModal = _useDetailModal[1];

  var request = approvalRequests.find(function (ar) {
    return String(ar && ar.id) === String(requestId || "");
  }) || null;

  var permission = request
    ? (timingPermissions.find(function (item) {
      return String(item && item.id) === String(request.entityId || "");
    }) || request.timingPermission || null)
    : null;

  var displayItems = Array.isArray(permission && permission.items) ? permission.items : [];
  // Number of items the current user can actually act on. Drives whether the batch
  // action bar (approve/return/reject) is shown — a case with no actionable item is view-only.
  var actionableItemCount = displayItems.filter(function (item) { return getItemAccess(item).canAct; }).length;

  function updateDetailState(next) {
    var latestUiState = (Store.get() && Store.get().uiState) || uiState || {};
    var latestDetailState = (latestUiState && latestUiState.timingApprovalDetail) || detailState || {};
    var nextUiState = Object.assign({}, latestUiState, {
      timingApprovalDetail: Object.assign({}, latestDetailState, next || {}),
    });
    Store.update(function () { return { uiState: nextUiState }; });
    Store.persist("uiState", "update", nextUiState);
  }

  function clearDetailStateAndBack() {
    var latestUiState = (Store.get() && Store.get().uiState) || uiState || {};
    var nextUiState = Object.assign({}, latestUiState);
    delete nextUiState.timingApprovalDetail;
    Store.update(function () { return { uiState: nextUiState }; });
    Store.persist("uiState", "update", nextUiState);
    Actions.navigate("timing-approvals");
  }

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

  function getItemWorkflow(item) {
    if (item && item.workflow && typeof item.workflow === "object") return item.workflow;
    var stage = Number((item && item.currentStage) || 1);
    if (!Number.isFinite(stage) || stage < 1) stage = 1;
    if (stage > 3) stage = 3;
    return {
      currentStage: stage,
      state: (item && item.state) || ("pending_stage_" + String(stage)),
      stageDecisions: {
        "1": { status: "waiting", viewedAt: null, decidedAt: null, comment: "" },
        "2": { status: "waiting", viewedAt: null, decidedAt: null, comment: "" },
        "3": { status: "waiting", viewedAt: null, decidedAt: null, comment: "" },
      },
    };
  }

  function getItemStatusMeta(item) {
    var state = String((getItemWorkflow(item).state || ""));
    if (state === "approved_final") return { label: "تأیید نهایی", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
    if (state === "rejected_at_any_stage" || /^rejected_at_stage_[1-3]$/.test(state)) return { label: "رد شده", className: "border-rose-200 bg-rose-50 text-rose-700" };
    if (state.indexOf("needs_correction_stage_") === 0) return { label: "نیازمند اصلاح", className: "border-amber-200 bg-amber-50 text-amber-700" };
    if (state.indexOf("pending_stage_") === 0) return { label: "در انتظار بررسی", className: "border-blue-200 bg-blue-50 text-blue-700" };
    if (state.indexOf("approved_stage_") === 0) return { label: "تأیید مرحله‌ای", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
    if (state === "cancelled_by_manager") return { label: "لغو شده", className: "border-slate-200 bg-slate-100 text-slate-600" };
    if (state === "draft_stage_1") return { label: "پیش‌نویس", className: "border-slate-200 bg-slate-100 text-slate-600" };
    return { label: state || "نامشخص", className: "border-slate-200 bg-slate-50 text-slate-600" };
  }

  function getMergedPermission(basePermission, item) {
    if (!item || !item.permissionData) return basePermission;
    var data = item.permissionData;
    return Object.assign({}, basePermission || {}, data, {
      operationalPlan: Object.assign({}, (basePermission && basePermission.operationalPlan) || {}, (data && data.operationalPlan) || {}),
    });
  }

  function getItemAccess(item) {
    if (!request || !item) return { canAct: false, reason: "اطلاعات کافی نیست." };
    return Actions.canActOnTimingPermissionItem(request.id, item.id, currentUser && currentUser.id);
  }

  function toggleMultiSelect(itemId, enabled) {
    if (!enabled) return;
    var key = String(itemId || "");
    var exists = selectedItemIds.some(function (id) { return String(id) === key; });
    var next = exists
      ? selectedItemIds.filter(function (id) { return String(id) !== key; })
      : selectedItemIds.concat([key]);
    setSelectedItemIds(next);
    updateDetailState({ selectedItemIds: next });
  }

  function runBulkAction(action) {
    if (!selectedItemIds.length) {
      Actions.showToast("حداقل یک مجوز قابل اقدام انتخاب کنید.", "error");
      return;
    }
    var actionableIds = selectedItemIds.filter(function (id) {
      var item = displayItems.find(function (entry) { return String(entry.id) === String(id); });
      return item && getItemAccess(item).canAct;
    });
    if (!actionableIds.length) {
      Actions.showToast("مجوز انتخاب‌شده قابل اقدام نیست.", "error");
      return;
    }
    var firstItem = displayItems.find(function (entry) { return String(entry.id) === String(actionableIds[0]); });
    openReviewDecision(
      request.entityId || permission.id,
      actionableIds[0],
      action,
      actionableIds,
      firstItem ? reviewStageFromItem(firstItem) : undefined,
    );
    setSelectedItemIds([]);
    updateDetailState({ selectedItemIds: [] });
  }

  function getStageMeta(item) {
    var wf = getItemWorkflow(item);
    var state = String(wf.state || "");
    var stage = Number(wf.currentStage || 1);
    if (state === "approved_final") return { label: "نهایی ✓", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
    if (state === "rejected_at_any_stage") return { label: "رد شده ✗", className: "border-rose-200 bg-rose-50 text-rose-700" };
    if (stage === 1) return { label: "منطقه", className: "border-amber-200 bg-amber-50 text-amber-700" };
    if (stage === 2) return { label: "استان", className: "border-blue-200 bg-blue-50 text-blue-700" };
    return { label: "ستاد", className: "border-purple-200 bg-purple-50 text-purple-700" };
  }

  function handleRowApprove(item) {
    openReviewDecision(request.entityId || permission.id, item.id, "approve", null, reviewStageFromItem(item));
    setSelectedItemIds([]);
  }

  function handleRowRejectOrReturn(item, action) {
    openReviewDecision(request.entityId || permission.id, item.id, action, null, reviewStageFromItem(item));
    setSelectedItemIds([]);
  }

  if (!request || !permission) {
    if (requestId && !modelsLoaded) {
      return (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-900">جزئیات پرونده مجوز</h2>
            <p className="mt-1 text-sm text-slate-600">در حال بارگذاری پرونده...</p>
          </section>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">جزئیات پرونده مجوز</h2>
          <p className="mt-1 text-sm text-slate-600">پرونده‌ای برای نمایش انتخاب نشده است.</p>
          <button type="button" onClick={clearDetailStateAndBack} className="mt-4 rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
            بازگشت به کارتابل
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="internship-guides-embed-root w-full" />
      <LegacyModuleReadOnlyBanner route="timing-approvals" user={currentUser} />
      <button type="button" onClick={clearDetailStateAndBack} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700">
        <MIcon icon="arrow_forward" className="text-base" />
        بازگشت به فهرست
      </button>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-black text-slate-900">جزئیات پرونده مجوز دوره کارآموزی</h2>
        <p className="mt-1 text-sm font-semibold text-slate-800">{permission.caseTitle || "-"}</p>
        <p className="mt-1 text-sm text-slate-600">{permission.caseDescription || "اقدام در سطح هر مجوز انجام می‌شود و آیتم خارج از دسترسی فقط قابل مشاهده است."}</p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">مدیر درخواست‌کننده</p>
          <p className="text-sm font-semibold text-slate-800 mt-1">{permission.managerName || "-"}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">مدرسه</p>
          <p className="text-sm font-semibold text-slate-800 mt-1">
            {typeof resolveTimingPermissionSchoolDisplay === "function"
              ? resolveTimingPermissionSchoolDisplay(permission)
              : permission.school || "-"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">استان / منطقه</p>
          <p className="text-sm font-semibold text-slate-800 mt-1">{[permission.province, permission.region].filter(Boolean).join(" - ") || "-"}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="text-sm font-bold text-slate-800">{"تعداد مجوزهای پرونده: " + fa(displayItems.length)}</div>
          <span className="text-xs text-slate-500">{"تعداد انتخاب: " + fa(selectedItemIds.length)}</span>
        </div>

        <Table
          columns={[
            {
              key: "pick", label: "انتخاب", sortable: false, render: function (_, row) {
                return (
                  <input
                    type="checkbox"
                    disabled={!row.canAct}
                    title={row.canAct ? "قابل اقدام" : row.denyReason}
                    checked={selectedItemIds.some(function (id) { return String(id) === String(row.raw.id); })}
                    onChange={function () { toggleMultiSelect(row.raw.id, row.canAct); }}
                  />
                );
              }
            },
            { key: "index", label: "ردیف", render: function (_, row) { return <span className="table-cell-muted tabular-nums">{fa(row.index)}</span>; }, sortValue: function (_, row) { return Number(row.index || 0); } },
            { key: "title", label: "عنوان", render: function (_, row) { return <span className="table-cell-title">{row.title}</span>; } },
            { key: "period", label: "نوع / محل", render: function (_, row) { return <span className="table-cell-muted">{row.period + " / " + row.location}</span>; } },
            { key: "major", label: "رشته / پایه", render: function (_, row) { return <span className="table-cell-muted">{row.major + " / " + row.grade}</span>; } },
            { key: "range", label: "بازه", render: function (_, row) { return <span className="text-xs text-blue-700 tabular-nums">{row.range}</span>; } },
            { key: "stage", label: "مرحله فعلی", render: function (_, row) { return <span className={"table-chip " + row.stageMeta.className}>{row.stageMeta.label}</span>; } },
            { key: "itemStatus", label: "وضعیت", render: function (_, row) { return <span className={"table-chip " + row.itemStatusClass}>{row.itemStatusLabel}</span>; } },
            {
              key: "actions", label: "عملیات", sortable: false, render: function (_, row) {
                var item = row.raw;
                return (
                  <div className="flex flex-col gap-1.5">
                    <div className="table-cell-actions flex-wrap">
                      {renderRowActionButton("جزئیات", "visibility", "border-slate-200 bg-white text-slate-700 hover:bg-slate-50", function () { setDetailModal({ open: true, item: item }); })}
                      {row.canAct && (
                        <>
                          {renderRowActionButton("تأیید", "task_alt", "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100", function () { handleRowApprove(item); })}
                          {renderRowActionButton("رد", "cancel", "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100", function () { handleRowRejectOrReturn(item, "reject"); })}
                          {renderRowActionButton(
                            Number(getItemWorkflow(item).currentStage || 1) <= 1 ? "بازگشت به مدیر" : "بازگردانی",
                            "undo",
                            "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
                            function () { handleRowRejectOrReturn(item, "return"); },
                          )}
                        </>
                      )}
                      {!row.canAct && <span className="table-chip border border-slate-200 bg-slate-50 text-slate-500">فقط نمایش</span>}
                    </div>
                  </div>
                );
              }
            },
          ]}
          data={displayItems.map(function (item, index) {
            var merged = getMergedPermission(permission, item);
            var itemPlan = merged.operationalPlan || {};
            var title = item.title || itemPlan.title || "بدون عنوان";
            var range = fmtDateRange(itemPlan.startDate, itemPlan.endDate);
            var access = getItemAccess(item);
            var statusMeta = getItemStatusMeta(item);
            var stageMeta = getStageMeta(item);
            return {
              raw: item,
              index: index + 1,
              title: title,
              period: getPeriodLabel(merged.periodType),
              location: getLocationLabel(merged.locationScope),
              major: displayMajorLabel(merged.major),
              grade: getGradeLabel(merged.grade),
              range: range,
              stageMeta: stageMeta,
              itemStatusLabel: statusMeta.label,
              itemStatusClass: statusMeta.className,
              canAct: !!access.canAct,
              denyReason: access.reason || "",
            };
          })}
          emptyMessage="مجوزی برای نمایش در پرونده وجود ندارد"
        />

        {actionableItemCount > 0 && legacyCanRenderWriteActions("timing-approvals", currentUser) ? (
          <div className="mt-4 mb-3 flex items-center gap-2 flex-wrap">
            <button type="button" onClick={function () { runBulkAction("approve"); }} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700">
              <span className="material-symbols-outlined text-sm leading-none">done_all</span>
              تأیید دسته‌ای
            </button>
            <button type="button" onClick={function () { runBulkAction("return"); }} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-600">
              <span className="material-symbols-outlined text-sm leading-none">undo</span>
              بازگردانی دسته‌ای
            </button>
            <button type="button" onClick={function () { runBulkAction("reject"); }} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700">
              <span className="material-symbols-outlined text-sm leading-none">block</span>
              رد دسته‌ای
            </button>
          </div>
        ) : (
          <div className="mt-4 mb-1 text-xs text-slate-500">این پرونده برای شما فقط قابل مشاهده است و مجوز قابل اقدامی ندارد.</div>
        )}
      </section>

      {detailModal.open && detailModal.item && (function () {
        var it = detailModal.item;
        var merged = getMergedPermission(permission, it);
        var pd = it.permissionData || {};
        var plan = merged.operationalPlan || pd.operationalPlan || {};
        var ctx = merged.managerContext || pd.managerContext || {};
        var wf = getItemWorkflow(it);
        var stageMeta = getStageMeta(it);
        var itemStatusMeta = getItemStatusMeta(it);
        var modalTitle = it.title || plan.title || "بدون عنوان";
        var approvalRequest = buildItemApprovalRequest(it, wf);
        return (
          <Modal
            open={true}
            onClose={function () { setDetailModal({ open: false, item: null }); }}
            title="جزئیات مجوز دوره کارآموزی"
            size="xl"
          >
            <div className="space-y-5 text-right">
              <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 p-4 md:p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-indigo-600 mb-1">برنامه عملیاتی مجوز</p>
                    <h3 className="text-base md:text-lg font-black text-slate-900 leading-snug">{modalTitle}</h3>
                    <p className="text-sm text-slate-500 mt-1.5">
                      {displayMajorLabel(merged.major) + " — " + getGradeLabel(merged.grade)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className={"table-chip " + stageMeta.className}>{stageMeta.label}</span>
                    <span className={"table-chip " + itemStatusMeta.className}>{itemStatusMeta.label}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {renderDetailField("calendar_month", "شیوه اجرای دوره", getPeriodLabel(merged.periodType))}
                {renderDetailField("place", "محل اجرا", getLocationLabel(merged.locationScope))}
                {renderDetailField(
                  "school",
                  "مدرسه",
                  fmtDisplayText(
                    typeof resolveTimingPermissionSchoolDisplay === "function"
                      ? resolveTimingPermissionSchoolDisplay(permission)
                      : ctx.school || permission.school,
                  ),
                )}
                {renderDetailField("category", "نوع هنرستان", fmtDisplayText(permission.schoolStageTypeLabel))}
                {renderDetailField("menu_book", "رشته / پایه", displayMajorLabel(merged.major) + " / " + getGradeLabel(merged.grade))}
                {renderDetailField("schedule", "ساعت دوره", merged.courseHours ? fa(merged.courseHours) + " ساعت" : "—")}
                {renderDetailField("date_range", "سال تحصیلی", fmtDisplayText(merged.academicYear))}
                {(plan.startDate || plan.endDate) && (
                  <div className="col-span-2 md:col-span-3 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50/80 to-indigo-50/50 p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="material-symbols-outlined text-base text-blue-600 leading-none">event</span>
                      <p className="text-[11px] font-semibold text-blue-700">بازه زمانی برنامه</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm font-bold text-slate-800">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 border border-blue-100 px-3 py-1.5 tabular-nums">
                        <span className="text-[11px] font-medium text-slate-500">از</span>
                        {fmtDateOnly(plan.startDate)}
                      </span>
                      <span className="material-symbols-outlined text-slate-300 text-base leading-none">arrow_back</span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 border border-blue-100 px-3 py-1.5 tabular-nums">
                        <span className="text-[11px] font-medium text-slate-500">تا</span>
                        {fmtDateOnly(plan.endDate)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {plan.title && plan.title !== modalTitle && (
                <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-base text-slate-500 leading-none">title</span>
                    <p className="text-xs font-semibold text-slate-500">عنوان برنامه عملیاتی</p>
                  </div>
                  <p className="text-sm font-semibold text-slate-800 leading-relaxed">{plan.title}</p>
                </div>
              )}

              {plan.description && (
                <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-base text-slate-500 leading-none">description</span>
                    <p className="text-xs font-semibold text-slate-500">توضیحات برنامه عملیاتی</p>
                  </div>
                  <p className="text-sm text-slate-700 leading-7 whitespace-pre-wrap">{plan.description}</p>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <span className="material-symbols-outlined text-base text-indigo-600 leading-none">account_tree</span>
                  <p className="text-sm font-bold text-slate-800">مراحل تأیید و گردش کار</p>
                </div>
                {renderPermitFlowTimeline(it.flowInstanceId, approvalRequest, [])}
              </div>

              {isIssuedItem(it) ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-emerald-900">مجوز صادرشده</p>
                    <p className="text-xs text-emerald-800 mt-1">چاپ رسمی مجوز با QR اعتبارسنجی</p>
                  </div>
                  <button
                    type="button"
                    onClick={function () {
                      openPermitPrint(request.entityId || permission.id, it.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
                  >
                    <span className="material-symbols-outlined text-base leading-none">print</span>
                    مشاهده و چاپ مجوز
                  </button>
                </div>
              ) : null}
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
