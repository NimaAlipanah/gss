// ===================== REQUEST MANAGEMENT PAGE =====================

// Role-to-task map kept close to the page because the page is the single
// source of truth for what each role should see in Inbox and Outbox.
const REQUEST_ROLE_TASK_MAP = {
  student: [],
  supervisor: [],
  workshop_expert: [],
  region_expert: ['timing_permissions', 'certificate_approvals'],
  province_expert: ['timing_permissions', 'certificate_approvals'],
  hq: ['timing_permissions', 'certificate_approvals'],
  manager: ['timing_permissions', 'location_reviews']
};

const REQUEST_ROLE_TASK_LABELS = {
  reports: 'گزارش‌ها',
  report_reviews: 'بررسی گزارش‌ها',
  timing_permissions: 'پرونده‌های مجوز دوره کارآموزی',
  certificate_approvals: 'تأیید گواهی‌ها',
  location_reviews: 'بررسی محل کارورزی'
};

function RequestManagementPage({ user }) {
  var currentUser = user || useStore(function (s) { return s.currentUser; });
  var storeData = useStore(function (s) {
    return {
      users: s.users || [],
      classes: s.classes || [],
      reports: s.reports || [],
      locations: s.locations || [],
      timingPermissions: s.timingPermissions || [],
      certificates: s.certificates || [],
      approvalRequests: s.approvalRequests || []
    };
  });

  var _useTab = React.useState('inbox');
  var activeTab = _useTab[0];
  var setActiveTab = _useTab[1];
  var _useKindTab = React.useState('all');
  var activeKindTab = _useKindTab[0];
  var setActiveKindTab = _useKindTab[1];
  var _useDisplayMode = React.useState('list');
  var displayMode = _useDisplayMode[0];
  var setDisplayMode = _useDisplayMode[1];
  var _useAdvancedSearch = React.useState('');
  var advancedSearch = _useAdvancedSearch[0];
  var setAdvancedSearch = _useAdvancedSearch[1];
  var _useAdvancedFilters = React.useState({ status: 'all', type: 'all', from: '', to: '' });
  var advancedFilters = _useAdvancedFilters[0];
  var setAdvancedFilters = _useAdvancedFilters[1];
  var AdvancedFilterPanelComponent = typeof AdvancedFilterPanel === 'function' ? AdvancedFilterPanel : function EmptyAdvancedFilter() { return null; };

  if (!currentUser || !currentUser.id) return null;

  function normalizeText(value) {
    if (value == null) return '';
    return String(value).trim();
  }

  function toSortableTime(value) {
    if (value == null) return 0;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value);
    var parsed = Date.parse(String(value || ''));
    if (!Number.isNaN(parsed)) return parsed;
    return 0;
  }

  function formatWhen(value) {
    if (!value) return '-';
    if (typeof value === 'number' && Number.isFinite(value)) {
      return DateUtils.formatDisplayDateTime(value);
    }
    return String(value);
  }

  function getReportStatusLabel(status) {
    if (status === 'draft') return 'پیش‌نویس';
    if (status === 'submitted') return 'در انتظار بررسی';
    if (status === 'approved') return 'تأیید شده';
    if (status === 'rejected') return 'رد شده';
    if (status === 'returned') return 'برگشت داده شده';
    return status || '-';
  }

  function getRequestStatusLabel(status) {
    if (status === 'in_progress') return 'در حال بررسی';
    if (status === 'partially_approved') return 'تأیید جزئی';
    if (status === 'closed_mixed') return 'مختومه ترکیبی';
    if (status === 'approved') return 'تأیید نهایی';
    if (status === 'rejected') return 'رد شده';
    if (status === 'returned') return 'برگشت برای اصلاح';
    if (status === 'registered') return 'ثبت شده';
    if (status === 'submitted') return 'ارسال شده';
    if (status === 'draft') return 'پیش‌نویس';
    return status || '-';
  }

  function getPeriodTypeLabel(value) {
    if (value === 'during_year') return 'حین سال تحصیلی';
    if (value === 'summer') return 'تابستان';
    return value || '-';
  }

  function getBadgeTone(status, isInbox) {
    if (isInbox) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (status === 'approved' || status === 'registered') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'rejected') return 'bg-red-50 text-red-700 border-red-200';
    if (status === 'returned') return 'bg-orange-50 text-orange-700 border-orange-200';
    return 'bg-slate-50 text-slate-700 border-slate-200';
  }

  function routeForTask(task) {
    if (task.kind === 'student_report') return 'reports';
    if (task.kind === 'report_review') return 'reports-review';
    if (task.kind === 'timing_permission') {
      if (currentUser.role === ROLES.MANAGER) return 'timing-permission';
      return 'timing-approvals';
    }
    if (task.kind === 'certificate_approval') return 'certificate-approve';
    if (task.kind === 'location_review') return 'location-review';
    return 'dashboard';
  }

  function openTask(task) {
    if (task.kind === 'timing_permission' || task.kind === 'certificate_approval') {
      if (task.requestId && task.isInboxTask) {
        Actions.markApprovalViewed(task.requestId, currentUser.id);
      }
    }
    Actions.navigate(routeForTask(task));
  }

  // Updating the source entity is enough; Inbox/Outbox is derived from status,
  // so the item moves automatically on the next render without manual array juggling.
  function runPrimaryAction(task) {
    if (task.isInboxTask && !legacyCanWriteRequestTask(task, currentUser)) {
      Actions.showToast(MODULE_ACCESS_READ_ONLY_FA, 'warning');
      return;
    }
    if (task.kind === 'report_review' && task.entityId) {
      Actions.updateReportStatus(task.entityId, 'approved');
      return;
    }
    if ((task.kind === 'timing_permission' || task.kind === 'certificate_approval') && task.requestId) {
      Actions.approveAtLevel(task.requestId, currentUser.id, '');
      return;
    }
    if (task.kind === 'location_review' && task.entityId) {
      Actions.updateLocationStatus(task.entityId, 'approved', { actorId: currentUser.id });
      return;
    }
    openTask(task);
  }

  var userMap = React.useMemo(function () {
    var map = {};
    (storeData.users || []).forEach(function (item) { map[String(item.id)] = item; });
    return map;
  }, [storeData.users]);

  var supervisorStudentIds = React.useMemo(function () {
    if (![ROLES.SUPERVISOR, ROLES.WORKSHOP_EXPERT].includes(currentUser.role)) return new Set();
    return new Set(
      (storeData.classes || [])
        .filter(function (cls) { return String(cls.supervisorId || '') === String(currentUser.id); })
        .reduce(function (acc, cls) {
          return acc.concat(Array.isArray(cls.studentIds) ? cls.studentIds : []);
        }, [])
        .map(function (id) { return String(id); })
    );
  }, [storeData.classes, currentUser]);

  var managerStudentIds = React.useMemo(function () {
    if (currentUser.role !== ROLES.MANAGER) return new Set();
    return new Set(
      (storeData.users || [])
        .filter(function (item) {
          if (item.role !== ROLES.STUDENT) return false;
          var isOwnSchool = normalizeText(item.school) === normalizeText(currentUser.school);
          var isHostedGuest = !!item.internshipGuestActive && normalizeText(item.internshipHostSchool) === normalizeText(currentUser.school);
          return isOwnSchool || isHostedGuest;
        })
        .map(function (item) { return String(item.id); })
    );
  }, [storeData.users, currentUser]);

  function buildStudentReportTasks() {
    return (storeData.reports || [])
      .filter(function (report) { return String(report.studentId) === String(currentUser.id); })
      .map(function (report) {
        var isInbox = report.status === 'draft' || report.status === 'returned';
        return {
          id: 'student_report_' + report.id,
          entityId: report.id,
          requestId: null,
          kind: 'student_report',
          typeLabel: 'گزارش',
          title: report.title || 'گزارش روزانه',
          subtitle: 'تاریخ گزارش: ' + (report.reportDate || report.createdAt || '-'),
          description: report.description || 'برای این گزارش توضیحی ثبت نشده است.',
          status: report.status,
          statusLabel: getReportStatusLabel(report.status),
          createdAt: report.createdAt || report.reportDate,
          meta: [
            { label: 'نوع کار', value: 'ثبت گزارش هنرجو' }
          ],
          isInboxTask: isInbox,
          actionLabel: isInbox ? 'ادامه و ارسال' : 'مشاهده گزارش'
        };
      });
  }

  function buildReviewReportTasks() {
    return (storeData.reports || [])
      .filter(function (report) {
        if (!supervisorStudentIds.has(String(report.studentId))) return false;
        return report.status !== 'draft';
      })
      .map(function (report) {
        var student = userMap[String(report.studentId)] || {};
        var isInbox = report.status === 'submitted';
        return {
          id: 'report_review_' + report.id,
          entityId: report.id,
          requestId: null,
          kind: 'report_review',
          typeLabel: 'بررسی گزارش',
          title: report.title || 'گزارش روزانه هنرجو',
          subtitle: 'هنرجو: ' + (student.name || report.studentName || '-'),
          description: report.description || 'برای این گزارش توضیحی ثبت نشده است.',
          status: report.status,
          statusLabel: getReportStatusLabel(report.status),
          createdAt: report.createdAt || report.reportDate,
          meta: [
            { label: 'تاریخ گزارش', value: report.reportDate || '-' },
            { label: 'نقش', value: currentUser.role === ROLES.WORKSHOP_EXPERT ? 'سرپرست کارگاه' : 'مربی / معلم' }
          ],
          isInboxTask: isInbox,
          actionLabel: isInbox ? 'تأیید سریع' : 'مشاهده بررسی'
        };
      });
  }

  function buildManagerLocationTasks() {
    return (storeData.locations || [])
      .filter(function (location) {
        return managerStudentIds.has(String(location.studentId));
      })
      .map(function (location) {
        var student = userMap[String(location.studentId)] || {};
        var isInbox = location.status === 'submitted';
        return {
          id: 'location_review_' + location.id,
          entityId: location.id,
          requestId: null,
          kind: 'location_review',
          typeLabel: 'بررسی محل کارورزی',
          title: location.orgName || 'درخواست محل کارورزی',
          subtitle: 'هنرجو: ' + (student.name || location.studentName || '-'),
          description: location.orgAddress || 'آدرس محل کارورزی ثبت نشده است.',
          status: location.status || 'draft',
          statusLabel: getRequestStatusLabel(location.status || 'draft'),
          createdAt: location.updatedAt || location.createdAt,
          meta: [
            { label: 'استان / منطقه', value: (location.province || '-') + ' / ' + (location.region || '-') },
            { label: 'وضعیت', value: getRequestStatusLabel(location.status || 'draft') }
          ],
          isInboxTask: isInbox,
          actionLabel: isInbox ? 'تأیید سریع' : 'مشاهده جزئیات'
        };
      });
  }

  function buildManagerTimingTasks() {
    return (storeData.timingPermissions || [])
      .filter(function (item) { return String(item.managerId) === String(currentUser.id); })
      .map(function (item) {
        var approvalRequest = (storeData.approvalRequests || []).find(function (request) {
          return String(request.entityId) === String(item.id) && request.type === 'timing_permission';
        });
        var isInbox = !!approvalRequest && approvalRequest.status === 'returned';
        return {
          id: 'manager_timing_' + item.id,
          entityId: item.id,
          requestId: approvalRequest ? approvalRequest.id : null,
          kind: 'timing_permission',
          typeLabel: 'پرونده مجوز دوره کارآموزی',
          title: item.caseTitle || (typeof resolveTimingPermissionSchoolDisplay === 'function' ? resolveTimingPermissionSchoolDisplay(item) : item.school) || 'پرونده مجوز',
          subtitle: 'مدیر: ' + (item.managerName || '-') + ' | شیوه اجرای دوره: ' + getPeriodTypeLabel(item.periodType || '-'),
          description: item.caseDescription || (item.operationalPlan && item.operationalPlan.description) || 'برای این پرونده توضیحی ثبت نشده است.',
          status: approvalRequest ? approvalRequest.status : (item.status || 'draft'),
          statusLabel: approvalRequest ? getRequestStatusLabel(approvalRequest.status) : getRequestStatusLabel(item.status || 'draft'),
          createdAt: item.updatedAt || item.createdAt,
          meta: [
            { label: 'استان / منطقه', value: (item.province || '-') + ' / ' + (item.region || '-') },
            { label: 'فرآیند', value: approvalRequest ? 'نیازمند تأیید چندمرحله‌ای' : 'ثبت مستقیم' },
            { label: 'آیتم‌های پرونده', value: String((Array.isArray(item.items) ? item.items.length : 0)) }
          ],
          isInboxTask: isInbox,
          actionLabel: isInbox ? 'اصلاح و ارسال مجدد پرونده' : 'مشاهده پرونده'
        };
      });
  }

  function buildApprovalTasks(type) {
    return (storeData.approvalRequests || [])
      .filter(function (request) {
        if (request.type !== type) return false;
        return (request.levels || []).some(function (level, index) {
          if (String(level.userId || '') !== String(currentUser.id)) return false;
          if (index === request.currentLevel && (request.status === 'in_progress' || request.status === 'returned')) return true;
          return ['approved', 'rejected', 'returned'].includes(level.status);
        });
      })
      .map(function (request) {
        var currentLevel = request.levels && request.levels[request.currentLevel];
        var isInbox = false;
        if (type === 'timing_permission') {
          var tp = (storeData.timingPermissions || []).find(function (item) {
            return String(item.id) === String(request.entityId);
          });
          var tpItems = Array.isArray(tp && tp.items) ? tp.items : [];
          isInbox = tpItems.some(function (item) {
            var access = Actions.canActOnTimingPermissionItem(request.id, item && item.id, currentUser.id);
            return !!(access && access.canAct);
          });
        } else {
          isInbox = !!currentLevel &&
            String(currentLevel.userId || '') === String(currentUser.id) &&
            (request.status === 'in_progress' || request.status === 'returned');
        }
        var entity = null;
        if (type === 'timing_permission') {
          entity = (storeData.timingPermissions || []).find(function (item) {
            return String(item.id) === String(request.entityId);
          });
        } else {
          entity = (storeData.certificates || []).find(function (item) {
            return String(item.id) === String(request.entityId);
          });
        }
        return {
          id: type + '_' + request.id,
          entityId: request.entityId,
          requestId: request.id,
          kind: type === 'timing_permission' ? 'timing_permission' : 'certificate_approval',
          typeLabel: type === 'timing_permission' ? 'پرونده مجوز دوره کارآموزی' : 'تأیید گواهی',
          title: type === 'timing_permission'
            ? ((entity && entity.caseTitle) || (entity && (typeof resolveTimingPermissionSchoolDisplay === 'function' ? resolveTimingPermissionSchoolDisplay(entity) : entity.school)) || 'پرونده مجوز دوره کارآموزی')
            : ((entity && entity.studentName) || 'گواهی پایان دوره'),
          subtitle: type === 'timing_permission'
            ? ('مدیر: ' + ((entity && entity.managerName) || '-') + ' | ' + ((entity && (typeof resolveTimingPermissionSchoolDisplay === 'function' ? resolveTimingPermissionSchoolDisplay(entity) : entity.school)) || '-'))
            : ('هنرجو: ' + ((entity && entity.studentName) || '-')),
          description: type === 'timing_permission'
            ? (((entity && entity.caseDescription) || (entity && entity.operationalPlan && entity.operationalPlan.description) || 'برای این درخواست توضیحی ثبت نشده است.'))
            : ('کد رهگیری: ' + ((entity && entity.trackingCode) || '-')),
          status: request.status,
          statusLabel: getRequestStatusLabel(request.status),
          createdAt: request.updatedAt || request.createdAt,
          meta: [
            { label: 'سطح فعلی', value: currentLevel ? currentLevel.label : '-' },
            { label: 'نوع', value: type === 'timing_permission' ? 'پرونده مجوز دوره کارآموزی' : 'گواهی' }
          ],
          isInboxTask: isInbox,
          actionLabel: isInbox ? 'تأیید سریع' : 'مشاهده گردش کار'
        };
      });
  }

  var allTasks = React.useMemo(function () {
    var tasks = [];
    var allowed = REQUEST_ROLE_TASK_MAP[currentUser.role] || [];

    if (allowed.includes('reports') && currentUser.role === ROLES.STUDENT) {
      tasks = tasks.concat(buildStudentReportTasks());
    }
    if (allowed.includes('report_reviews')) {
      tasks = tasks.concat(buildReviewReportTasks());
    }
    if (allowed.includes('reports') && currentUser.role === ROLES.WORKSHOP_EXPERT) {
      tasks = tasks.concat(buildReviewReportTasks());
    }
    if (allowed.includes('timing_permissions') && currentUser.role === ROLES.MANAGER) {
      tasks = tasks.concat(buildManagerTimingTasks());
    }
    if (allowed.includes('location_reviews')) {
      tasks = tasks.concat(buildManagerLocationTasks());
    }
    if (allowed.includes('timing_permissions') && [ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ].includes(currentUser.role)) {
      tasks = tasks.concat(buildApprovalTasks('timing_permission'));
    }
    if (allowed.includes('certificate_approvals')) {
      tasks = tasks.concat(buildApprovalTasks('certificate'));
    }

    return tasks.sort(function (a, b) {
      return toSortableTime(b.createdAt) - toSortableTime(a.createdAt);
    });
  }, [
    currentUser,
    storeData.reports,
    storeData.locations,
    storeData.timingPermissions,
    storeData.certificates,
    storeData.approvalRequests,
    buildStudentReportTasks,
    buildReviewReportTasks,
    buildManagerTimingTasks,
    buildManagerLocationTasks,
    buildApprovalTasks
  ]);

  var inboxTasks = allTasks.filter(function (task) { return !!task.isInboxTask; });
  var outboxTasks = allTasks.filter(function (task) { return !task.isInboxTask; });
  var visibleTasks = activeTab === 'inbox' ? inboxTasks : outboxTasks;
  var kindTabs = React.useMemo(function () {
    var kindLabelMap = {
      student_report: 'کارورزی / گزارش',
      report_review: 'بررسی گزارش',
      timing_permission: 'مجوز',
      certificate_approval: 'گواهی',
      location_review: 'محل کارورزی'
    };
    var kinds = Array.from(new Set((visibleTasks || []).map(function (task) {
      return String(task.kind || '');
    }).filter(Boolean)));
    return [{ key: 'all', label: 'همه' }].concat(
      kinds.map(function (kind) {
        return { key: kind, label: kindLabelMap[kind] || kind };
      })
    );
  }, [visibleTasks]);
  var filteredTasks = React.useMemo(function () {
    if (activeKindTab === 'all') return visibleTasks;
    return visibleTasks.filter(function (task) {
      return String(task.kind || '') === String(activeKindTab);
    });
  }, [visibleTasks, activeKindTab]);
  var advancedFilterFields = React.useMemo(function () {
    var typeOptions = [{ value: 'all', label: 'همه نوع‌ها' }].concat(
      kindTabs.filter(function (tab) { return tab.key !== 'all'; }).map(function (tab) {
        return { value: tab.key, label: tab.label };
      })
    );
    return [
      {
        key: 'status',
        label: 'وضعیت',
        type: 'select',
        value: advancedFilters.status,
        options: [
          { value: 'all', label: 'همه وضعیت‌ها' },
          { value: 'draft', label: 'پیش‌نویس' },
          { value: 'submitted', label: 'ارسال‌شده' },
          { value: 'in_progress', label: 'در حال بررسی' },
          { value: 'returned', label: 'برگشت‌خورده' },
          { value: 'approved', label: 'تاییدشده' },
          { value: 'rejected', label: 'ردشده' },
          { value: 'registered', label: 'ثبت‌شده' }
        ]
      },
      {
        key: 'type',
        label: 'نوع درخواست',
        type: 'select',
        value: advancedFilters.type,
        options: typeOptions
      },
      { key: 'from', label: 'از تاریخ', type: 'date', value: advancedFilters.from },
      { key: 'to', label: 'تا تاریخ', type: 'date', value: advancedFilters.to }
    ];
  }, [advancedFilters, kindTabs]);
  var advancedFilteredTasks = React.useMemo(function () {
    var searchNeedle = String(advancedSearch || '').trim().toLowerCase();
    var fromDate = String(advancedFilters.from || '').trim();
    var toDate = String(advancedFilters.to || '').trim();
    return (filteredTasks || []).filter(function (task) {
      if (advancedFilters.status !== 'all' && String(task.status || '') !== String(advancedFilters.status || '')) return false;
      if (advancedFilters.type !== 'all' && String(task.kind || '') !== String(advancedFilters.type || '')) return false;
      if (fromDate || toDate) {
        var taskTime = toSortableTime(task.createdAt);
        if (fromDate && taskTime < toSortableTime(fromDate)) return false;
        if (toDate && taskTime > toSortableTime(toDate + 'T23:59:59')) return false;
      }
      if (!searchNeedle) return true;
      var metaText = (task.meta || []).map(function (item) {
        return String(item.label || '') + ' ' + String(item.value || '');
      }).join(' ');
      var haystack = [
        task.title,
        task.subtitle,
        task.description,
        task.typeLabel,
        task.statusLabel,
        task.status,
        metaText
      ].join(' ').toLowerCase();
      return haystack.indexOf(searchNeedle) >= 0;
    });
  }, [filteredTasks, advancedSearch, advancedFilters]);

  function renderTabButton(tabKey, label, count) {
    var isActive = activeTab === tabKey;
    return React.createElement('button', {
      key: tabKey,
      onClick: function () { setActiveTab(tabKey); },
      className: 'flex-1 inline-flex items-center justify-between gap-3 px-5 py-4 min-h-[92px] rounded-2xl border text-base font-bold transition-all ' +
        (isActive
          ? 'bg-blue-600 text-white border-blue-600 shadow-[0_12px_30px_rgba(37,99,235,0.22)]'
          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-blue-700')
    },
      React.createElement('span', { className: 'text-right' }, label),
      React.createElement('span', {
        className: 'inline-flex min-w-[2.1rem] h-8 items-center justify-center rounded-full px-2.5 py-0.5 text-sm ' +
          (isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600')
      }, String(count))
    );
  }

  function renderKindTab(tab) {
    var isActive = activeKindTab === tab.key;
    return React.createElement('button', {
      key: tab.key,
      onClick: function () { setActiveKindTab(tab.key); },
      className: 'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all ' +
        (isActive
          ? 'border-cyan-300 bg-cyan-50 text-cyan-700'
          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')
    }, tab.label);
  }

  function renderTaskCard(task) {
    return React.createElement('div', {
      key: task.id,
      className: 'rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'
    },
      React.createElement('div', { className: 'flex items-start justify-between gap-3 flex-wrap' },
        React.createElement('div', { className: 'min-w-0 flex-1' },
          React.createElement('div', { className: 'flex items-center gap-2 flex-wrap mb-2' },
            React.createElement('span', { className: 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600' }, task.typeLabel),
            React.createElement('span', {
              className: 'inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ' + getBadgeTone(task.status, task.isInboxTask)
            }, task.isInboxTask ? 'صندوق ورودی' : 'صندوق خروجی')
          ),
          React.createElement('h3', { className: 'text-base font-bold text-slate-900 truncate' }, task.title),
          React.createElement('p', { className: 'mt-1 text-sm text-slate-500' }, task.subtitle),
          React.createElement('p', { className: 'mt-3 text-sm leading-6 text-slate-700' }, task.description)
        ),
        React.createElement('div', { className: 'text-left' },
          React.createElement('div', { className: 'text-xs text-slate-400' }, 'آخرین بروزرسانی'),
          React.createElement('div', { className: 'text-sm font-semibold text-slate-700 mt-1 whitespace-nowrap' }, formatWhen(task.createdAt))
        )
      ),
      React.createElement('div', { className: 'mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5' },
        (task.meta || []).map(function (item) {
          return React.createElement('div', {
            key: task.id + '_' + item.label,
            className: 'rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5'
          },
            React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, item.label),
            React.createElement('div', { className: 'text-sm font-semibold text-slate-800' }, item.value)
          );
        })
      ),
      React.createElement('div', { className: 'mt-4 flex items-center justify-between gap-3 flex-wrap border-t border-slate-100 pt-4' },
        React.createElement('div', null,
          React.createElement('div', { className: 'text-xs text-slate-500' }, 'وضعیت جاری'),
          React.createElement('div', { className: 'text-sm font-semibold text-slate-800 mt-1' }, task.statusLabel)
        ),
        React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' },
          (task.isInboxTask ? legacyCanWriteRequestTask(task, currentUser) : true)
            ? React.createElement(Btn, {
            size: 'sm',
            variant: task.isInboxTask ? 'success' : 'secondary',
            icon: task.isInboxTask ? 'task_alt' : 'visibility',
            onClick: function () { runPrimaryAction(task); }
          }, task.actionLabel)
            : null,
          React.createElement(Btn, {
            size: 'sm',
            variant: 'outline',
            icon: 'open_in_new',
            onClick: function () { openTask(task); }
          }, 'باز کردن صفحه مرتبط')
        )
      )
    );
  }

  function renderTaskBox(task) {
    return React.createElement('div', {
      key: task.id,
      className: 'rounded-2xl border border-slate-200 bg-white p-4'
    },
      React.createElement('div', { className: 'flex items-start justify-between gap-2' },
        React.createElement('div', { className: 'min-w-0' },
          React.createElement('span', { className: 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 mb-2' }, task.typeLabel),
          React.createElement('p', { className: 'text-sm font-semibold text-slate-800 truncate' }, task.title),
          React.createElement('p', { className: 'text-xs text-slate-500 mt-1 truncate' }, task.subtitle)
        ),
        React.createElement('span', {
          className: 'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ' + getBadgeTone(task.status, task.isInboxTask)
        }, task.statusLabel)
      ),
      React.createElement('p', { className: 'mt-3 text-xs text-slate-600 line-clamp-2' }, task.description),
      React.createElement('div', { className: 'mt-3 flex items-center justify-between gap-2' },
        React.createElement('span', { className: 'text-xs text-slate-500' }, formatWhen(task.createdAt)),
        React.createElement(Btn, {
          size: 'sm',
          variant: 'outline',
          icon: 'open_in_new',
          onClick: function () { openTask(task); }
        }, 'مشاهده')
      )
    );
  }

  return React.createElement('div', { className: 'space-y-6 fade-in' },
    LegacyModuleReadOnlyBanner({ route: 'requests', user: currentUser }),
    React.createElement('div', { className: 'page-header' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'text-2xl font-bold text-slate-900' }, 'مدیریت درخواست‌ها'),
        React.createElement('p', { className: 'mt-1 text-sm text-slate-500' },
          'درخواست‌های ورودی و خروجی شما بر اساس نقش کاربری، بدون رفرش صفحه و در یک نمای تب‌بندی‌شده مدیریت می‌شوند.'
        )
      )
    ),

    React.createElement(Card, { padding: false },
      React.createElement('div', { className: 'p-4 sm:p-5 border-b border-slate-100 space-y-4' },
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-2 gap-3' },
          renderTabButton('inbox', 'صندوق ورودی', inboxTasks.length),
          renderTabButton('outbox', 'صندوق خروجی', outboxTasks.length)
        ),
        React.createElement('div', { className: 'flex items-center justify-between gap-3 flex-wrap' },
          React.createElement('div', { className: 'flex items-center gap-2 flex-wrap' }, kindTabs.map(renderKindTab)),
          React.createElement('div', { className: 'flex items-center gap-2' },
            React.createElement('button', {
              type: 'button',
              onClick: function () { setDisplayMode('list'); },
              className: 'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                (displayMode === 'list'
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600')
            },
              React.createElement('span', { className: 'material-symbols-outlined text-base leading-none' }, 'view_agenda'),
              'نمای لیستی'
            ),
            React.createElement('button', {
              type: 'button',
              onClick: function () { setDisplayMode('table'); },
              className: 'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                (displayMode === 'table'
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600')
            },
              React.createElement('span', { className: 'material-symbols-outlined text-base leading-none' }, 'table_rows'),
              'نمای جدولی'
            ),
            React.createElement('button', {
              type: 'button',
              onClick: function () { setDisplayMode('box'); },
              className: 'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                (displayMode === 'box'
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600')
            },
              React.createElement('span', { className: 'material-symbols-outlined text-base leading-none' }, 'grid_view'),
              'نمای باکسی'
            )
          )
        ),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-3' },
          React.createElement('div', { className: 'rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3' },
            React.createElement('div', { className: 'text-xs text-blue-600' }, 'قابل اقدام'),
            React.createElement('div', { className: 'mt-1 text-lg font-bold text-blue-800' }, String(inboxTasks.length))
          ),
          React.createElement('div', { className: 'rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3' },
            React.createElement('div', { className: 'text-xs text-emerald-600' }, 'انجام‌شده'),
            React.createElement('div', { className: 'mt-1 text-lg font-bold text-emerald-800' }, String(outboxTasks.length))
          ),
          React.createElement('div', { className: 'rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3' },
            React.createElement('div', { className: 'text-xs text-slate-500' }, 'نوع درخواست‌های نقش شما'),
            React.createElement('div', { className: 'mt-1 text-sm font-semibold text-slate-800' },
              (REQUEST_ROLE_TASK_MAP[currentUser.role] || []).map(function (key) {
                return REQUEST_ROLE_TASK_LABELS[key] || key;
              }).join(' / ') || '-'
            )
          )
        ),
        React.createElement(AdvancedFilterPanelComponent, {
          title: 'فیلتر پیشرفته درخواست‌ها',
          subtitle: 'جست‌وجو و پالایش بر اساس وضعیت، نوع و بازه زمانی',
          searchValue: advancedSearch,
          onSearchChange: setAdvancedSearch,
          filters: advancedFilterFields,
          onFilterChange: function (key, value) {
            setAdvancedFilters(function (prev) {
              return Object.assign({}, prev, { [key]: value });
            });
          },
          onReset: function () {
            setAdvancedSearch('');
            setAdvancedFilters({ status: 'all', type: 'all', from: '', to: '' });
          },
          totalCount: filteredTasks.length,
          filteredCount: advancedFilteredTasks.length,
          defaultOpen: false
        })
      ),

      React.createElement('div', { className: 'p-4 sm:p-5' },
        advancedFilteredTasks.length === 0
          ? React.createElement(EmptyState, {
            icon: activeTab === 'inbox' ? 'inbox' : 'outbox',
            title: visibleTasks.length === 0
              ? (activeTab === 'inbox' ? 'درخواستی در صندوق ورودی ندارید' : 'درخواستی در صندوق خروجی ندارید')
              : 'در این دسته‌بندی موردی پیدا نشد',
            description: visibleTasks.length === 0
              ? (activeTab === 'inbox'
                ? 'هر درخواست جدید تا زمانی که اقدام لازم روی آن انجام شود، در این بخش باقی می‌ماند.'
                : 'درخواست‌های اقدام‌شده و تکمیل‌شده شما در این بخش نمایش داده می‌شود.')
              : 'تب «همه» یا یک دسته دیگر را انتخاب کنید.'
          })
          : displayMode === 'table'
            ? React.createElement(Table, {
              columns: [
                {
                  key: 'typeLabel',
                  label: 'نوع',
                  render: function (_, row) {
                    return React.createElement('span', {
                      className: 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600'
                    }, row.typeLabel || '-');
                  }
                },
                { key: 'title', label: 'عنوان' },
                { key: 'subtitle', label: 'جزئیات اولیه' },
                {
                  key: 'description',
                  label: 'توضیحات',
                  render: function (_, row) {
                    return React.createElement('span', { className: 'text-xs text-slate-600 line-clamp-2' }, row.description || '-');
                  }
                },
                { key: 'statusLabel', label: 'وضعیت' },
                {
                  key: 'meta',
                  label: 'فیلدهای تکمیلی',
                  render: function (_, row) {
                    var first = (row.meta && row.meta[0]) ? row.meta[0] : null;
                    var second = (row.meta && row.meta[1]) ? row.meta[1] : null;
                    return React.createElement('div', { className: 'text-xs text-slate-600 leading-6' },
                      (first ? (first.label + ': ' + first.value) : '-'),
                      React.createElement('br', null),
                      (second ? (second.label + ': ' + second.value) : '-')
                    );
                  }
                },
                { key: 'createdAt', label: 'بروزرسانی', render: function (_, row) { return formatWhen(row.createdAt); } },
                {
                  key: 'actions',
                  label: 'اقدامات',
                  sortable: false,
                  render: function (_, row) {
                    return React.createElement(Btn, {
                      size: 'sm',
                      variant: 'outline',
                      icon: 'open_in_new',
                      onClick: function () { openTask(row); }
                    }, 'باز کردن');
                  }
                }
              ],
              data: advancedFilteredTasks,
              emptyMessage: 'درخواستی برای نمایش وجود ندارد'
            })
            : displayMode === 'box'
              ? React.createElement('div', { className: 'grid grid-cols-1 lg:grid-cols-2 gap-3' }, advancedFilteredTasks.map(renderTaskBox))
              : React.createElement('div', { className: 'space-y-4' }, advancedFilteredTasks.map(renderTaskCard))
      )
    )
  );
}
