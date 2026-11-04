// ===================== WORKPLACE EXPERIENCES REVIEW QUEUE =====================

var EXPERIENCES_QUEUE_DISPLAY_MODES = [
  { key: 'table', label: 'جدولی', icon: 'table_rows' },
  { key: 'default', label: 'کارتی', icon: 'view_agenda' },
  { key: 'box', label: 'جعبه\u200cای', icon: 'dashboard' },
];

function experienceQueueWorkplaceId(item) {
  return String((item && (item.workplaceId || item.workplace_id || item.centerId)) || '').trim();
}

/** تجربهٔ محل خارجی قبل از ساخته شدن مرکز در بانک، مرکز ندارد؛ نام محل از ثبت محل می‌آید. */
function experienceQueuePlaceName(item) {
  return String(
    (item && (item.workplaceName || item.placeName || item.locationOrgName)) || '',
  ).trim();
}

function WorkplaceExperiencesQueuePage({ user }) {
  var display =
    typeof Formatters !== 'undefined' && Formatters.displayValue
      ? Formatters.displayValue.bind(Formatters)
      : function (v) {
          return v == null || v === '' ? '—' : String(v);
        };
  var fa =
    typeof Formatters !== 'undefined' && Formatters.toPersianDigits
      ? Formatters.toPersianDigits.bind(Formatters)
      : function (v) {
          return v == null ? '' : String(v);
        };

  // صف بررسی تجربیات فقط برای مدیر هنرستان است.
  React.useEffect(
    function () {
      if (!user || user.role === ROLES.MANAGER) return;
      if (typeof Actions !== 'undefined' && Actions.navigate) {
        Actions.navigate('centers');
      }
    },
    [user && user.role],
  );
  if (!user || user.role !== ROLES.MANAGER) {
    return React.createElement(
      'div',
      { className: 'fade-in p-6 text-sm text-slate-500' },
      'صف بررسی تجربیات فقط برای مدیر هنرستان در دسترس است.',
    );
  }

  var writeAccess =
    typeof resolveLegacyRouteWriteAccess === 'function'
      ? resolveLegacyRouteWriteAccess('centers-experiences-queue', user)
      : {
          canWrite:
            typeof legacyCanRenderWriteActions === 'function' &&
            (legacyCanRenderWriteActions('centers-experiences-queue', user) ||
              legacyCanRenderWriteActions('centers', user)),
          loading: false,
          readOnly: false,
          message: null,
        };
  if (
    !writeAccess.canWrite &&
    !writeAccess.loading &&
    typeof legacyCanRenderWriteActions === 'function' &&
    legacyCanRenderWriteActions('centers', user)
  ) {
    writeAccess = {
      state: 'write',
      canWrite: true,
      readOnly: false,
      loading: false,
      message: null,
    };
  }
  var canWrite = !!writeAccess.canWrite;
  var writeLoading = !!writeAccess.loading;

  var [loading, setLoading] = React.useState(true);
  var [inbox, setInbox] = React.useState([]);
  var [outbox, setOutbox] = React.useState([]);
  var [error, setError] = React.useState('');
  var [busyId, setBusyId] = React.useState('');
  var [activeTab, setActiveTab] = React.useState('inbox');
  var [advancedSearch, setAdvancedSearch] = React.useState('');
  var [advancedFilters, setAdvancedFilters] = React.useState({
    workplace: 'all',
    student: 'all',
    status: 'all',
    hasRating: 'all',
    dateFrom: '',
    dateTo: '',
  });
  var [displayMode, setDisplayMode] = React.useState('table');
  var [listPage, setListPage] = React.useState(1);
  var [listPageSize, setListPageSize] = React.useState(10);
  var [decisionPopup, setDecisionPopup] = React.useState({
    open: false,
    item: null,
    kind: '',
  });
  var [viewItem, setViewItem] = React.useState(null);

  function loadQueue() {
    if (typeof window === 'undefined' || !window.WorkplacesApi) {
      setError('سرویس بانک مراکز در دسترس نیست');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    window.WorkplacesApi.listQueue()
      .then(function (data) {
        var inboxItems = (data && data.inbox) || (data && data.items) || [];
        var outboxItems = (data && data.outbox) || [];
        setInbox(inboxItems);
        setOutbox(outboxItems);
      })
      .catch(function (err) {
        setError((err && err.message) || 'خطا در بارگذاری صف');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(function () {
    loadQueue();
  }, []);

  function resetFilters() {
    setAdvancedSearch('');
    setAdvancedFilters({
      workplace: 'all',
      student: 'all',
      status: 'all',
      hasRating: 'all',
      dateFrom: '',
      dateTo: '',
    });
    setListPage(1);
  }

  function itemHaystack(item) {
    return [
      experienceQueuePlaceName(item),
      item.studentName,
      item.body,
      item.status,
      item.workplaceProvince,
      item.workplaceRegion,
      item.workplaceActivityField,
      item.workplaceOrgTypeLabel,
      item.workplacePhone,
    ]
      .map(function (v) {
        return String(v || '')
          .trim()
          .toLowerCase();
      })
      .filter(Boolean)
      .join(' ');
  }

  function itemDateValue(item) {
    return String(
      (activeTab === 'outbox'
        ? item.reviewedAt || item.createdAt
        : item.updatedAt || item.createdAt) || '',
    ).trim();
  }

  function toJalaliDayKey(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    if (/^\d{4}\/\d{2}\/\d{2}$/.test(raw)) return raw;
    var ms = Date.parse(raw);
    if (Number.isNaN(ms)) return '';
    try {
      var parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
        timeZone: 'Asia/Tehran',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date(ms));
      var y = '';
      var m = '';
      var d = '';
      parts.forEach(function (p) {
        if (p.type === 'year') y = p.value;
        if (p.type === 'month') m = String(p.value).padStart(2, '0');
        if (p.type === 'day') d = String(p.value).padStart(2, '0');
      });
      return y && m && d ? y + '/' + m + '/' + d : '';
    } catch (_err) {
      return '';
    }
  }

  var tabbedItems = activeTab === 'inbox' ? inbox : outbox;

  var workplaceFilterOptions = React.useMemo(
    function () {
      var seen = {};
      var opts = [{ value: 'all', label: 'همه مراکز' }];
      tabbedItems.forEach(function (item) {
        var name = experienceQueuePlaceName(item);
        if (!name || seen[name]) return;
        seen[name] = true;
        opts.push({ value: name, label: name });
      });
      return opts;
    },
    [tabbedItems],
  );

  var studentFilterOptions = React.useMemo(
    function () {
      var seen = {};
      var opts = [{ value: 'all', label: 'همه هنرجویان' }];
      tabbedItems.forEach(function (item) {
        var name = String(item.studentName || '').trim();
        if (!name || seen[name]) return;
        seen[name] = true;
        opts.push({ value: name, label: name });
      });
      return opts;
    },
    [tabbedItems],
  );

  var filtered = React.useMemo(
    function () {
      var needle = String(advancedSearch || '')
        .trim()
        .toLowerCase();
      return tabbedItems.filter(function (item) {
        if (advancedFilters.workplace !== 'all') {
          if (experienceQueuePlaceName(item) !== advancedFilters.workplace) return false;
        }
        if (advancedFilters.student !== 'all') {
          if (String(item.studentName || '').trim() !== advancedFilters.student) return false;
        }
        if (advancedFilters.hasRating === 'yes' && item.rating == null) return false;
        if (advancedFilters.hasRating === 'no' && item.rating != null) return false;
        if (advancedFilters.status !== 'all') {
          var st = String(item.status || '').toLowerCase();
          if (advancedFilters.status === 'pending') {
            if (st && st !== 'pending') return false;
          } else if (st !== advancedFilters.status) {
            return false;
          }
        }
        var dateVal = toJalaliDayKey(itemDateValue(item));
        if (advancedFilters.dateFrom && dateVal && dateVal < advancedFilters.dateFrom) return false;
        if (advancedFilters.dateTo && dateVal && dateVal > advancedFilters.dateTo) return false;
        if (needle && itemHaystack(item).indexOf(needle) < 0) return false;
        return true;
      });
    },
    [tabbedItems, advancedSearch, advancedFilters, activeTab],
  );

  React.useEffect(
    function () {
      setListPage(1);
    },
    [activeTab, advancedSearch, advancedFilters, displayMode, listPageSize],
  );

  var queueTotalPages = Math.max(1, Math.ceil(filtered.length / listPageSize) || 1);
  var listSafePage = Math.min(Math.max(1, listPage), queueTotalPages);
  var listPageStart = (listSafePage - 1) * listPageSize;
  var pageRows = filtered.slice(listPageStart, listPageStart + listPageSize);

  var advancedFilterFields = [
    {
      key: 'workplace',
      label: 'مرکز',
      type: 'select',
      value: advancedFilters.workplace,
      options: workplaceFilterOptions,
    },
    {
      key: 'status',
      label: 'وضعیت انتشار',
      type: 'select',
      value: advancedFilters.status,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'pending', label: 'در انتظار' },
        { value: 'approved', label: 'منتشرشده' },
        { value: 'rejected', label: 'ردشده / حذف‌شده' },
      ],
    },
    {
      key: 'hasRating',
      label: 'امتیاز',
      type: 'select',
      value: advancedFilters.hasRating,
      options: [
        { value: 'all', label: 'همه' },
        { value: 'yes', label: 'دارای امتیاز' },
        { value: 'no', label: 'بدون امتیاز' },
      ],
    },
    {
      key: 'student',
      label: 'هنرجو',
      type: 'select',
      value: advancedFilters.student,
      options: studentFilterOptions,
    },
    {
      key: 'dateFrom',
      label: 'از تاریخ',
      type: 'date',
      value: advancedFilters.dateFrom,
    },
    {
      key: 'dateTo',
      label: 'تا تاریخ',
      type: 'date',
      value: advancedFilters.dateTo,
    },
  ];

  var tabConfigs = [
    { key: 'inbox', label: 'صندوق ورودی', count: inbox.length, icon: 'move_to_inbox' },
    { key: 'outbox', label: 'صندوق خروجی', count: outbox.length, icon: 'outbox' },
  ];

  function openCenter(item) {
    var workplaceId = experienceQueueWorkplaceId(item);
    if (!workplaceId) {
      Actions.showToast('این محل هنوز در بانک مراکز ثبت نشده است.', 'info');
      return;
    }
    Actions.navigate('centers-detail', { id: workplaceId, tab: 'experiences' });
  }

  function statusBadge(item) {
    var s = String(item.status || '').toLowerCase();
    if (s === 'approved') return React.createElement(Badge, { variant: 'success' }, 'تأییدشده');
    if (s === 'rejected') return React.createElement(Badge, { variant: 'danger' }, 'ردشده');
    return React.createElement(Badge, { variant: 'warning' }, 'در انتظار');
  }

  function fetchExperience(item) {
    if (!item || !window.WorkplacesApi || typeof window.WorkplacesApi.openExperience !== 'function') {
      return Promise.reject(new Error('باز کردن تجربه در این نسخه در دسترس نیست.'));
    }
    return window.WorkplacesApi.openExperience(item.id);
  }

  function openView(item) {
    setBusyId(item.id);
    fetchExperience(item)
      .then(function (full) {
        setViewItem(full || item);
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'بارگذاری تجربه ناموفق بود.', 'error');
        loadQueue();
      })
      .finally(function () {
        setBusyId('');
      });
  }

  function openDecision(item, kind) {
    if (writeLoading) {
      Actions.showToast('در حال بررسی دسترسی…', 'info');
      return;
    }
    if (!canWrite) {
      Actions.showToast(writeAccess.message || 'دسترسی فقط‌خواندنی است', 'warning');
      return;
    }
    setBusyId(item.id);
    fetchExperience(item)
      .then(function (full) {
        setDecisionPopup({ open: true, item: full || item, kind: kind });
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'بارگذاری تجربه ناموفق بود.', 'error');
        loadQueue();
      })
      .finally(function () {
        setBusyId('');
      });
  }

  function closeDecision() {
    if (busyId) return;
    setDecisionPopup({ open: false, item: null, kind: '' });
  }

  function submitDecision() {
    var item = decisionPopup.item;
    var decision = decisionPopup.kind;
    if (!item || !decision) return;
    if (!canWrite) {
      Actions.showToast('دسترسی فقط‌خواندنی است', 'warning');
      return;
    }
    var wasApproved = String(item.status || '').toLowerCase() === 'approved';
    setBusyId(item.id);
    window.WorkplacesApi.decideExperience(item.id, { decision: decision })
      .then(function () {
        var message =
          decision === 'APPROVE'
            ? experienceQueueWorkplaceId(item)
              ? 'تجربه تأیید و منتشر شد'
              : 'تجربه تأیید شد'
            : wasApproved
              ? 'تجربه از انتشار حذف شد'
              : 'تجربه رد شد';
        Actions.showToast(message, 'success');
        setDecisionPopup({ open: false, item: null, kind: '' });
        setActiveTab(decision === 'APPROVE' || decision === 'REJECT' ? 'outbox' : activeTab);
        loadQueue();
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || 'ثبت تصمیم ناموفق بود', 'error');
      })
      .finally(function () {
        setBusyId('');
      });
  }

  function renderActionButtons(item) {
    var disabled = writeLoading || busyId === item.id;
    var buttons = [];
    if (experienceQueueWorkplaceId(item)) {
      buttons.push(
        React.createElement(
          Btn,
          {
            key: 'view',
            size: 'sm',
            variant: 'secondary',
            icon: 'open_in_new',
            onClick: function () {
              openCenter(item);
            },
          },
          'مشاهده مرکز',
        ),
      );
    }
    buttons.push(
      React.createElement(
        Btn,
        {
          key: 'open',
          size: 'sm',
          variant: 'secondary',
          icon: 'visibility',
          disabled: busyId === item.id,
          onClick: function () {
            openView(item);
          },
        },
        busyId === item.id ? '…' : 'مشاهده تجربه',
      ),
    );
    if (activeTab === 'inbox') {
      buttons.push(
        React.createElement(
          Btn,
          {
            key: 'reject',
            size: 'sm',
            variant: 'danger',
            icon: 'close',
            disabled: disabled || (!canWrite && !writeLoading),
            title: !canWrite && !writeLoading ? writeAccess.message || 'فقط مشاهده' : null,
            onClick: function () {
              openDecision(item, 'REJECT');
            },
          },
          'رد',
        ),
        React.createElement(
          Btn,
          {
            key: 'approve',
            size: 'sm',
            icon: 'check',
            disabled: disabled || (!canWrite && !writeLoading),
            title: !canWrite && !writeLoading ? writeAccess.message || 'فقط مشاهده' : null,
            onClick: function () {
              openDecision(item, 'APPROVE');
            },
          },
          'تأیید و انتشار',
        ),
      );
    } else if (
      activeTab === 'outbox' &&
      String(item.status || '').toLowerCase() === 'approved'
    ) {
      buttons.push(
        React.createElement(
          Btn,
          {
            key: 'revoke',
            size: 'sm',
            variant: 'danger',
            icon: 'visibility_off',
            disabled: disabled || (!canWrite && !writeLoading),
            title: !canWrite && !writeLoading ? writeAccess.message || 'فقط مشاهده' : null,
            onClick: function () {
              openDecision(item, 'REJECT');
            },
          },
          'حذف از انتشار',
        ),
      );
    }
    return React.createElement('div', { className: 'flex flex-wrap justify-end gap-2' }, buttons);
  }

  function formatDateTime(value) {
    if (value == null || value === '') return '—';
    if (typeof Formatters !== 'undefined' && Formatters.displayValue) {
      return Formatters.displayValue(value, { kind: 'datetime' });
    }
    return String(value);
  }

  function itemMeta(item) {
    var locationLine =
      [item.workplaceProvince, item.workplaceRegion].filter(Boolean).join(' / ') || '—';
    var dateLabel =
      activeTab === 'outbox'
        ? formatDateTime(item.reviewedAt || item.createdAt)
        : formatDateTime(item.updatedAt || item.createdAt);
    var dateTitle = activeTab === 'outbox' ? 'تاریخ بررسی' : 'تاریخ ارسال';
    var placeName = experienceQueuePlaceName(item) || 'مرکز';
    return {
      workplaceName: display(
        experienceQueueWorkplaceId(item) ? placeName : placeName + ' (هنوز در بانک مراکز نیست)',
      ),
      activityField: display(item.workplaceActivityField || '—'),
      orgTypeLabel: display(item.workplaceOrgTypeLabel || '—'),
      locationLine: display(locationLine),
      phone: display(item.workplacePhone || '—'),
      dateLabel: dateLabel,
      dateTitle: dateTitle,
    };
  }

  function metaTile(label, value) {
    return React.createElement(
      'div',
      { className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2' },
      React.createElement('div', { className: 'text-[10px] text-slate-500' }, label),
      React.createElement(
        'div',
        { className: 'mt-0.5 truncate text-xs font-semibold text-slate-800' },
        value,
      ),
    );
  }

  function renderDefaultCard(item) {
    var isInbox = activeTab === 'inbox';
    var meta = itemMeta(item);
    return React.createElement(
      'div',
      {
        key: item.id,
        className:
          'rounded-2xl border p-4 md:p-5 shadow-sm transition-all ' +
          (isInbox
            ? 'border-blue-200 bg-gradient-to-br from-blue-50/60 via-white to-slate-50'
            : 'border-slate-200 bg-white'),
      },
      React.createElement(
        'div',
        { className: 'flex flex-wrap items-start justify-between gap-3' },
        React.createElement(
          'div',
          { className: 'min-w-0 flex-1' },
          React.createElement(
            'div',
            { className: 'flex flex-wrap items-center gap-2' },
            React.createElement(
              'span',
              { className: 'text-base font-bold text-slate-900' },
              display(item.studentName || 'هنرجو'),
            ),
            statusBadge(item),
          ),
          React.createElement(
            'p',
            { className: 'mt-1 text-sm font-semibold text-slate-700' },
            meta.workplaceName,
          ),
          React.createElement(
            'p',
            { className: 'mt-1 text-xs text-slate-500' },
            meta.orgTypeLabel + ' | ' + meta.activityField + ' | ' + meta.locationLine,
          ),
        ),
        React.createElement(
          'span',
          { className: 'whitespace-nowrap text-[11px] tabular-nums text-slate-500' },
          meta.dateLabel,
        ),
      ),
      React.createElement(
        'div',
        { className: 'mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3' },
        metaTile(meta.dateTitle, meta.dateLabel),
        metaTile('استان / منطقه', meta.locationLine),
        metaTile('تلفن مرکز', meta.phone),
      ),
      React.createElement(
        'div',
        { className: 'mt-3 rounded-xl border border-slate-200 bg-white/80 px-3 py-3' },
        React.createElement(
          'p',
          { className: 'text-sm leading-6 text-slate-600' },
          'متن تجربه در فهرست نیست؛ برای خواندن، «مشاهده تجربه» را بزنید.',
        ),
      ),
      React.createElement(
        'div',
        { className: 'mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3' },
        renderActionButtons(item),
      ),
    );
  }

  function renderBoxCard(item) {
    var isInbox = activeTab === 'inbox';
    var meta = itemMeta(item);
    return React.createElement(
      'div',
      {
        key: item.id,
        className:
          'rounded-2xl border p-4 shadow-sm transition-all ' +
          (isInbox
            ? 'border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-slate-50'
            : 'border-slate-200 bg-white'),
      },
      React.createElement(
        'div',
        { className: 'mb-2 flex items-start justify-between gap-2' },
        React.createElement(
          'div',
          { className: 'min-w-0' },
          React.createElement(
            'div',
            { className: 'truncate text-sm font-bold text-slate-900' },
            display(item.studentName || 'هنرجو'),
          ),
          React.createElement(
            'div',
            { className: 'mt-0.5 truncate text-xs font-semibold text-slate-700' },
            meta.workplaceName,
          ),
        ),
        statusBadge(item),
      ),
      React.createElement(
        'div',
        { className: 'mt-2 flex flex-wrap gap-1.5' },
        React.createElement(
          'span',
          { className: 'table-chip border border-slate-200 bg-slate-50 text-slate-700' },
          meta.orgTypeLabel,
        ),
        React.createElement(
          'span',
          { className: 'table-chip border border-slate-200 bg-slate-50 text-slate-700' },
          meta.activityField,
        ),
      ),
      React.createElement(
        'p',
        { className: 'mt-2 text-[11px] text-slate-500' },
        meta.locationLine,
      ),
      React.createElement(
        'p',
        { className: 'mt-1 text-[11px] tabular-nums text-slate-500' },
        meta.dateTitle + ': ' + meta.dateLabel,
      ),
      React.createElement(
        'p',
        { className: 'mt-2 text-xs leading-5 text-slate-500' },
        'متن در فهرست نیست؛ با «مشاهده تجربه» باز کنید.',
      ),
      React.createElement(
        'div',
        { className: 'mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3' },
        renderActionButtons(item),
      ),
    );
  }

  function renderDecisionModal() {
    if (typeof Modal !== 'function' || !decisionPopup.open || !decisionPopup.item) return null;
    var isReject = decisionPopup.kind === 'REJECT';
    var item = decisionPopup.item;
    var isRevoke = isReject && String(item.status || '').toLowerCase() === 'approved';
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: closeDecision,
        title: isRevoke ? 'حذف از انتشار' : isReject ? 'رد تجربه' : 'تأیید و انتشار تجربه',
        size: 'md',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Btn,
            { variant: 'secondary', disabled: !!busyId, onClick: closeDecision },
            'انصراف',
          ),
          React.createElement(
            Btn,
            {
              variant: isReject ? 'danger' : 'primary',
              icon: isReject ? 'close' : 'check',
              disabled: !!busyId,
              onClick: submitDecision,
            },
            busyId ? '…' : isRevoke ? 'حذف از انتشار' : isReject ? 'ثبت رد' : 'تأیید و انتشار',
          ),
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-3' },
        React.createElement(
          'div',
          { className: 'rounded-xl border border-[var(--border)] bg-slate-50/80 px-3 py-3' },
          React.createElement(
            'p',
            { className: 'text-sm font-semibold text-slate-800' },
            itemMeta(item).workplaceName,
          ),
          React.createElement(
            'p',
            { className: 'mt-0.5 text-xs text-slate-500' },
            'هنرجو: ' +
              display(item.studentName || '—') +
              ' · ' +
              display(
                [item.workplaceProvince, item.workplaceRegion].filter(Boolean).join(' / ') || '—',
              ),
          ),
          React.createElement(
            'p',
            { className: 'mt-0.5 text-[11px] tabular-nums text-slate-500' },
            'ارسال: ' + formatDateTime(item.updatedAt || item.createdAt),
          ),
          React.createElement(
            'p',
            { className: 'mt-2 text-sm leading-7 text-slate-700 whitespace-pre-wrap' },
            display(item.body || '—'),
          ),
          item.rating != null
            ? React.createElement(
                'div',
                { className: 'mt-2' },
                React.createElement(Stars, { rating: Number(item.rating), showValue: false }),
              )
            : null,
        ),
        React.createElement(
          'p',
          { className: 'text-[11px] ' + (isReject ? 'text-rose-600' : 'text-emerald-700') },
          isRevoke
            ? 'این تجربه از انتشار خارج می‌شود و دیگر در صفحهٔ مرکز دیده نمی‌شود.'
            : isReject
              ? 'با رد، تجربه منتشر نمی‌شود و به صندوق خروجی منتقل می‌شود.'
              : experienceQueueWorkplaceId(item)
                ? 'با تأیید، تجربه در صفحهٔ مرکز نمایش داده می‌شود و به صندوق خروجی منتقل می‌شود.'
                : 'این محل هنوز در بانک مراکز نیست. با تأیید، تجربه به محض افزوده شدن محل به بانک روی صفحهٔ مرکز نمایش داده می‌شود.',
        ),
      ),
    );
  }

  function renderViewModal() {
    if (typeof Modal !== 'function' || !viewItem) return null;
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: function () {
          setViewItem(null);
        },
        title: display(viewItem.studentName || 'تجربه'),
        size: 'lg',
        footer: React.createElement(
          Btn,
          {
            variant: 'secondary',
            onClick: function () {
              setViewItem(null);
            },
          },
          'بستن',
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-3' },
        React.createElement(
          'p',
          { className: 'text-xs font-bold text-slate-500' },
          viewItem.publishLabel || statusBadge(viewItem),
        ),
        React.createElement(
          'p',
          { className: 'text-sm font-semibold text-slate-800' },
          itemMeta(viewItem).workplaceName,
        ),
        viewItem.rating != null
          ? React.createElement(
              'div',
              null,
              React.createElement(Stars, { rating: Number(viewItem.rating), showValue: false }),
            )
          : null,
        React.createElement(
          'p',
          { className: 'whitespace-pre-wrap text-sm leading-7 text-slate-800' },
          display(viewItem.body || 'متنی ثبت نشده است.'),
        ),
      ),
    );
  }

  function renderListContent() {
    if (loading) {
      return React.createElement(
        'p',
        { className: 'py-8 text-center text-sm text-gray-500' },
        'در حال بارگذاری صف…',
      );
    }
    if (error) {
      return React.createElement(EmptyState, {
        icon: 'error',
        title: 'خطا در بارگذاری صف',
        description: error,
        action: React.createElement(Btn, { variant: 'secondary', onClick: loadQueue }, 'تلاش مجدد'),
      });
    }
    if (!filtered.length) {
      return React.createElement(EmptyState, {
        icon: activeTab === 'inbox' ? 'move_to_inbox' : 'outbox',
        title: tabbedItems.length
          ? 'موردی با این فیلتر نیست'
          : activeTab === 'inbox'
            ? 'درخواستی در صندوق ورودی یافت نشد'
            : 'درخواستی در صندوق خروجی یافت نشد',
        description: tabbedItems.length
          ? 'فیلترها را تغییر دهید یا جست‌وجو را پاک کنید.'
          : activeTab === 'inbox'
            ? 'هنوز تجربه‌ای برای بررسی ارسال نشده است.'
            : 'تجربه‌ای در صندوق خروجی ثبت نشده است.',
      });
    }
    function renderQueuePager() {
      return React.createElement(ClassificationTablePager, {
        total: filtered.length,
        page: listSafePage,
        pageSize: listPageSize,
        pageSizes: [10, 20, 30, 50, 100],
        onPageChange: setListPage,
        onPageSizeChange: function (size) {
          setListPageSize(size);
          setListPage(1);
        },
      });
    }

    if (displayMode === 'table') {
      return React.createElement(
        'div',
        { className: 'clsf-table-wrap clsf-table-wrap--paged' },
        React.createElement(
          'div',
          { className: 'clsf-table-scroll' },
          React.createElement(
            'table',
            { className: 'clsf-table clsf-table--compact' },
            React.createElement(
              'thead',
              null,
              React.createElement(
                'tr',
                null,
                React.createElement('th', { className: 'clsf-row-num' }, 'ردیف'),
                React.createElement('th', null, 'مرکز'),
                React.createElement('th', null, 'هنرجو'),
                React.createElement('th', null, 'استان / منطقه'),
                React.createElement('th', null, 'حوزه'),
                React.createElement('th', null, activeTab === 'outbox' ? 'بررسی' : 'ارسال'),
                React.createElement('th', null, 'متن'),
                React.createElement('th', { className: 'clsf-col-count' }, 'امتیاز'),
                React.createElement('th', { className: 'clsf-col-status' }, 'وضعیت'),
                React.createElement('th', { className: 'clsf-col-actions' }, 'عملیات'),
              ),
            ),
            React.createElement(
              'tbody',
              null,
              pageRows.map(function (item, i) {
                var meta = itemMeta(item);
                var rowNo = listPageStart + i + 1;
                var workplaceCell = !experienceQueueWorkplaceId(item)
                  ? React.createElement(
                      'span',
                      { className: 'font-semibold text-slate-700' },
                      meta.workplaceName,
                    )
                  : React.createElement(
                      'button',
                      {
                        type: 'button',
                        className: 'clsf-name-btn truncate',
                        onClick: function () {
                          openCenter(item);
                        },
                      },
                      display(experienceQueuePlaceName(item) || 'مرکز'),
                    );
                return React.createElement(
                  'tr',
                  { key: item.id || i },
                  React.createElement('td', { className: 'clsf-row-num' }, fa(rowNo)),
                  React.createElement(
                    'td',
                    {
                      className: 'clsf-cell-title',
                      title: meta.workplaceName || '',
                    },
                    workplaceCell,
                  ),
                  React.createElement(
                    'td',
                    { className: 'whitespace-nowrap' },
                    display(item.studentName || '—'),
                  ),
                  React.createElement(
                    'td',
                    {
                      className: 'clsf-cell-clip',
                      title: meta.locationLine || '',
                    },
                    React.createElement('div', { className: 'truncate' }, display(meta.locationLine || '—')),
                  ),
                  React.createElement(
                    'td',
                    { className: 'whitespace-nowrap' },
                    display(meta.activityField || '—'),
                  ),
                  React.createElement(
                    'td',
                    { className: 'whitespace-nowrap' },
                    display(meta.dateLabel || '—'),
                  ),
                  React.createElement(
                    'td',
                    { className: 'clsf-cell-clip text-slate-500' },
                    React.createElement('div', { className: 'truncate' }, 'برای خواندن باز کنید'),
                  ),
                  React.createElement(
                    'td',
                    { className: 'clsf-col-count whitespace-nowrap' },
                    item.rating != null ? fa(item.rating) : '—',
                  ),
                  React.createElement(
                    'td',
                    { className: 'clsf-col-status' },
                    statusBadge(item),
                  ),
                  React.createElement(
                    'td',
                    { className: 'clsf-col-actions' },
                    React.createElement('div', { className: 'clsf-row-actions' }, renderActionButtons(item)),
                  ),
                );
              }),
            ),
          ),
        ),
        renderQueuePager(),
      );
    }
    if (displayMode === 'box') {
      return React.createElement(
        React.Fragment,
        null,
        React.createElement(
          'div',
          { className: 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3' },
          pageRows.map(renderBoxCard),
        ),
        renderQueuePager(),
      );
    }
    return React.createElement(
      React.Fragment,
      null,
      React.createElement('div', { className: 'space-y-3' }, pageRows.map(renderDefaultCard)),
      renderQueuePager(),
    );
  }

  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'div',
      { className: 'space-y-4 fade-in' },
      React.createElement(LegacyModuleReadOnlyBanner, {
        route: 'centers-experiences-queue',
        user: user,
      }),
      React.createElement(
        'section',
        {
          className:
            'relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 shadow-sm',
        },
        React.createElement('div', {
          className:
            'pointer-events-none absolute -top-8 right-10 h-20 w-20 rounded-full bg-[var(--primary)]/8 blur-2xl',
        }),
        React.createElement('div', {
          className:
            'pointer-events-none absolute -bottom-10 left-8 h-24 w-24 rounded-full bg-cyan-400/8 blur-3xl',
        }),
        React.createElement(
          Btn,
          {
            size: 'sm',
            variant: 'ghost',
            icon: 'arrow_forward',
            onClick: function () {
              Actions.navigate('centers');
            },
          },
          'بازگشت به بانک مراکز',
        ),
        React.createElement(
          'div',
          { className: 'relative mt-3 flex flex-wrap items-start justify-between gap-4' },
          React.createElement(
            'div',
            { className: 'flex min-w-0 items-start gap-3 text-right' },
            React.createElement(
              'span',
              {
                className:
                  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-white text-[var(--primary)] shadow-sm',
              },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined text-[18px] leading-none' },
                'forum',
              ),
            ),
            React.createElement(
              'div',
              { className: 'min-w-0' },
              React.createElement(
                'h2',
                { className: 'truncate text-base font-bold text-slate-900 md:text-lg' },
                'مدیریت تجربیات',
              ),
              React.createElement(
                'p',
                { className: 'mt-0.5 truncate text-[11px] text-[var(--text-soft)]' },
                'بررسی و مدیریت تجربیات هنرجویان در مراکز کارورزی',
              ),
            ),
          ),
          React.createElement(
            'div',
            { className: 'flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-soft)]' },
            React.createElement(
              'span',
              {
                className:
                  'inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1',
              },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined text-[14px] leading-none text-[var(--primary)]' },
                'move_to_inbox',
              ),
              fa(inbox.length) + ' ورودی',
            ),
            React.createElement(
              'span',
              {
                className:
                  'inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1',
              },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined text-[14px] leading-none text-[var(--primary)]' },
                'outbox',
              ),
              fa(outbox.length) + ' خروجی',
            ),
          ),
        ),
      ),
      React.createElement(
        'section',
        { className: 'space-y-2.5' },
        React.createElement(
          'div',
          { className: 'flex flex-wrap gap-2' },
          tabConfigs.map(function (tab) {
            var isActive = activeTab === tab.key;
            return React.createElement(
              'button',
              {
                key: tab.key,
                type: 'button',
                onClick: function () {
                  setActiveTab(tab.key);
                },
                className:
                  'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-right transition-all ' +
                  (isActive
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm'
                    : 'border-[var(--border)] bg-white text-slate-700 hover:border-[var(--border-strong)] hover:bg-[var(--surface-soft)]'),
              },
              React.createElement(
                'span',
                {
                  className:
                    'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ' +
                    (isActive
                      ? 'border border-[var(--border)] bg-white text-[var(--primary)]'
                      : 'border border-transparent bg-[var(--surface-soft)] text-[var(--text-soft)]'),
                },
                React.createElement(
                  'span',
                  { className: 'material-symbols-outlined text-[15px] leading-none' },
                  tab.icon,
                ),
              ),
              React.createElement('span', { className: 'text-sm font-semibold' }, tab.label),
              React.createElement(
                'span',
                {
                  className:
                    'inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ' +
                    (isActive
                      ? 'bg-white text-[var(--primary)]'
                      : 'bg-[var(--surface-soft)] text-[var(--text-soft)]'),
                },
                fa(tab.count),
              ),
            );
          }),
        ),
      ),
      typeof AdvancedFilterPanel === 'function'
        ? React.createElement(AdvancedFilterPanel, {
            title: 'فیلتر تجربیات',
            subtitle:
              'جست‌وجو سریع؛ فیلترهای مرکز، وضعیت، امتیاز، هنرجو و تاریخ داخل «نمایش فیلترها»',
            searchValue: advancedSearch,
            onSearchChange: setAdvancedSearch,
            filters: advancedFilterFields,
            onFilterChange: function (key, value) {
              setAdvancedFilters(function (prev) {
                return Object.assign({}, prev, { [key]: value });
              });
            },
            onReset: resetFilters,
            totalCount: tabbedItems.length,
            filteredCount: filtered.length,
            defaultOpen: false,
          })
        : null,
      React.createElement(
        'div',
        {
          className:
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm',
        },
        React.createElement(
          'div',
          { className: 'text-xs text-slate-500' },
          filtered.length
            ? 'نمایش ' + fa(filtered.length) + ' مورد از ' + fa(tabbedItems.length)
            : 'موردی برای نمایش یافت نشد',
        ),
        React.createElement(
          'div',
          { className: 'flex flex-wrap items-center gap-2' },
          EXPERIENCES_QUEUE_DISPLAY_MODES.map(function (mode) {
            var isActive = displayMode === mode.key;
            return React.createElement(
              'button',
              {
                key: mode.key,
                type: 'button',
                onClick: function () {
                  setDisplayMode(mode.key);
                },
                className:
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ' +
                  (isActive
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-white text-slate-600 hover:bg-[var(--surface-soft)]'),
              },
              React.createElement(
                'span',
                { className: 'material-symbols-outlined text-base leading-none' },
                mode.icon,
              ),
              mode.label,
            );
          }),
        ),
      ),
      React.createElement(
        Card,
        { padding: false },
        React.createElement('div', { className: 'p-4' }, renderListContent()),
      ),
    ),
    renderDecisionModal(),
    renderViewModal(),
  );
}
