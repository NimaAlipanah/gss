var STUDENT_EXPERIENCES_VISIBLE_STEP = 5;

function studentExperienceFa(value) {
  if (typeof Formatters !== 'undefined' && Formatters.toPersianDigits) {
    return Formatters.toPersianDigits(value);
  }
  return String(value == null ? '' : value);
}

function studentExperienceDisplay(value) {
  if (typeof Formatters !== 'undefined' && Formatters.displayValue) {
    return Formatters.displayValue(value);
  }
  return value == null || value === '' ? '—' : String(value);
}

function studentExperienceSubject(item) {
  if (!item) return '';
  return item.placeName || item.workplaceName || item.locationOrgName || 'دورهٔ کارورزی';
}

function studentExperienceIsPublishFlow(mode) {
  return mode === 'workplace';
}

function studentExperienceCanEdit(item) {
  return !!(item && item.status === 'draft');
}

function studentExperienceCanWithdraw(item) {
  return !!(item && item.canWithdraw === true);
}

function studentExperienceIsVisible(item) {
  return !!(item && String(item.status || '').toLowerCase() !== 'withdrawn');
}

function StudentExperiencesPage({ user }) {
  var [loading, setLoading] = React.useState(true);
  var [error, setError] = React.useState('');
  var [items, setItems] = React.useState([]);
  var [entry, setEntry] = React.useState(null);
  var [formOpen, setFormOpen] = React.useState(false);
  var [formBody, setFormBody] = React.useState('');
  var [formRating, setFormRating] = React.useState(null);
  var [editingId, setEditingId] = React.useState('');
  var [formError, setFormError] = React.useState('');
  var [submitting, setSubmitting] = React.useState(false);
  var [viewItem, setViewItem] = React.useState(null);
  var [visibleCount, setVisibleCount] = React.useState(STUDENT_EXPERIENCES_VISIBLE_STEP);
  var [withdrawItem, setWithdrawItem] = React.useState(null);
  var [withdrawing, setWithdrawing] = React.useState(false);

  function load() {
    if (!window.WorkplacesApi || typeof window.WorkplacesApi.listMine !== 'function') {
      setError('سرویس تجربیات در دسترس نیست');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    Promise.all([
      window.WorkplacesApi.listMine(),
      window.WorkplacesApi.getStudentExperienceEntry().catch(function () {
        return null;
      }),
    ])
      .then(function (pair) {
        var mine = pair[0] || {};
        setItems((mine.items || []).filter(studentExperienceIsVisible));
        setEntry(pair[1] || null);
        setVisibleCount(STUDENT_EXPERIENCES_VISIBLE_STEP);
      })
      .catch(function (err) {
        setError((err && err.message) || 'خطا در دریافت تجربه‌ها');
      })
      .finally(function () {
        setLoading(false);
      });
  }

  React.useEffect(function () {
    load();
  }, []);

  var draftItem = items.find(function (item) {
    return studentExperienceCanEdit(item);
  });
  var submittedCount = items.filter(function (item) {
    var s = item && item.status ? String(item.status).toLowerCase() : '';
    return s && s !== 'draft' && s !== 'withdrawn';
  }).length;
  var draftCount = items.length - submittedCount;
  var editingItem = items.find(function (item) {
    return item.id === editingId;
  });
  var formMode = editingItem
    ? editingItem.ratingSubject === 'workplace'
      ? 'workplace'
      : 'course'
    : entry && entry.mode;
  var formIsPublishFlow = studentExperienceIsPublishFlow(formMode);

  function openCreate() {
    if (draftItem) {
      openEdit(draftItem);
      return;
    }
    if (!entry || !entry.show) {
      if (typeof Actions !== 'undefined' && Actions.showToast) {
        Actions.showToast(
          (entry && entry.blockedMessage) || 'الان امکان ثبت تجربهٔ جدید نیست.',
          'warning',
        );
      }
      return;
    }
    setEditingId('');
    setFormBody('');
    setFormRating(null);
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(item) {
    if (!studentExperienceCanEdit(item)) {
      if (typeof Actions !== 'undefined' && Actions.showToast) {
        Actions.showToast('بعد از ارسال، تجربه قابل ویرایش نیست.', 'warning');
      }
      return;
    }
    setEditingId(item.id);
    setFormBody(item.body || '');
    setFormRating(item.rating != null ? Number(item.rating) : null);
    setFormError('');
    setFormOpen(true);
  }

  function closeForm() {
    if (submitting) return;
    setFormOpen(false);
    setFormError('');
  }

  function save(action) {
    var text = String(formBody || '').trim();
    if (action === 'SUBMIT' && !text) {
      setFormError('متن تجربه الزامی است.');
      return;
    }
    if (text.length > 2000) {
      setFormError('حداکثر ۲۰۰۰ کاراکتر.');
      return;
    }
    if (!editingId && (!entry || !entry.show)) {
      setFormError((entry && entry.blockedMessage) || 'امکان ثبت تجربه نیست.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    var payload = {
      action: action,
      body: text,
      rating: formRating != null ? Number(formRating) : undefined,
    };
    var request = editingId
      ? window.WorkplacesApi.updateExperience(editingId, payload)
      : window.WorkplacesApi.createMyExperience(payload);
    request
      .then(function () {
        setFormOpen(false);
        if (typeof Actions !== 'undefined' && Actions.showToast) {
          Actions.showToast(
            action !== 'SUBMIT'
              ? 'پیش‌نویس ذخیره شد.'
              : formIsPublishFlow
                ? 'تجربه برای بررسی مدیر هنرستان ارسال شد.'
                : 'تجربه ثبت شد.',
            'success',
          );
        }
        load();
      })
      .catch(function (err) {
        setFormError((err && err.message) || 'ثبت تجربه ناموفق بود.');
      })
      .finally(function () {
        setSubmitting(false);
      });
  }

  function requestWithdraw(item) {
    if (!studentExperienceCanWithdraw(item)) {
      if (typeof Actions !== 'undefined' && Actions.showToast) {
        Actions.showToast('این تجربه دیگر قابل حذف نیست.', 'warning');
      }
      return;
    }
    setWithdrawItem(item);
  }

  function closeWithdraw() {
    if (withdrawing) return;
    setWithdrawItem(null);
  }

  function confirmWithdraw() {
    if (!withdrawItem || !window.WorkplacesApi || typeof window.WorkplacesApi.withdrawExperience !== 'function') {
      setWithdrawItem(null);
      return;
    }
    setWithdrawing(true);
    window.WorkplacesApi.withdrawExperience(withdrawItem.id)
      .then(function () {
        setWithdrawItem(null);
        if (typeof Actions !== 'undefined' && Actions.showToast) {
          Actions.showToast('تجربه حذف شد.', 'success');
        }
        load();
      })
      .catch(function (err) {
        if (typeof Actions !== 'undefined' && Actions.showToast) {
          Actions.showToast((err && err.message) || 'حذف تجربه ناموفق بود.', 'error');
        }
        load();
      })
      .finally(function () {
        setWithdrawing(false);
      });
  }

  function renderFormModal() {
    if (typeof Modal !== 'function') return null;
    var placeName =
      (entry && (entry.locationOrgName || entry.workplaceName)) ||
      (editingId ? studentExperienceSubject(
        items.find(function (item) {
          return item.id === editingId;
        }),
      ) : '');
    return React.createElement(
      Modal,
      {
        open: formOpen,
        onClose: closeForm,
        title: editingId ? 'ویرایش تجربه' : 'ثبت تجربهٔ دوره و محل کارورزی',
        size: 'lg',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(Btn, { variant: 'secondary', disabled: submitting, onClick: closeForm }, 'انصراف'),
          React.createElement(
            Btn,
            {
              variant: 'secondary',
              icon: 'save',
              disabled: submitting,
              onClick: function () {
                save('SAVE_DRAFT');
              },
            },
            'ذخیره پیش‌نویس',
          ),
          React.createElement(
            Btn,
            {
              icon: 'send',
              disabled: submitting,
              onClick: function () {
                save('SUBMIT');
              },
            },
            submitting ? 'در حال ارسال…' : 'ثبت تجربه',
          ),
        ),
      },
      React.createElement(
        'div',
        { className: 'space-y-4' },
        React.createElement(
          'div',
          { className: 'rounded-xl border border-[var(--border)] bg-slate-50 px-4 py-3' },
          React.createElement('p', { className: 'text-xs font-semibold text-slate-500' }, 'محل کارورزی'),
          React.createElement('p', { className: 'mt-1 text-sm font-bold text-slate-800' }, studentExperienceDisplay(placeName)),
          React.createElement(
            'p',
            { className: 'mt-1 text-[11px] leading-6 text-slate-500' },
            formIsPublishFlow
              ? 'پس از ارسال به کارتابل مدیر هنرستان می‌رود و با تأیید او روی صفحهٔ مرکز منتشر می‌شود.'
              : 'پس از ارسال برای مدیر هنرستان و کارشناسان منطقه، استان و ستاد قابل مشاهده است.',
          ),
        ),
        React.createElement(Textarea, {
          label: 'متن تجربه',
          name: 'experienceBody',
          value: formBody,
          required: true,
          rows: 5,
          maxLength: 2000,
          error: formError,
          placeholder: 'دوره‌ای که در این محل گذراندید چطور بود؟ چه یاد گرفتید و چه پیشنهادی دارید؟',
          onChange: function (value) {
            setFormBody(value);
            if (formError) setFormError('');
          },
        }),
        React.createElement(
          'div',
          { className: 'space-y-2' },
          React.createElement(
            'p',
            { className: 'text-sm font-semibold text-slate-700' },
            'امتیاز دوره و محل کارورزی (اختیاری)',
          ),
          React.createElement(
            'div',
            { className: 'rounded-xl border border-[var(--border)] bg-slate-50/70 px-4 py-3' },
            React.createElement(Stars, {
              rating: formRating,
              onRate: function (value) {
                setFormRating(value);
              },
            }),
          ),
          React.createElement(
            'p',
            { className: 'text-[11px] leading-6 text-slate-400' },
            formIsPublishFlow
              ? 'از ۱ تا ۵؛ پس از تأیید مدیر در میانگین امتیاز مرکز هم حساب می‌شود.'
              : 'از ۱ تا ۵؛ برای دورهٔ کارورزی ثبت می‌شود و در میانگین مراکز بانک حساب نمی‌شود.',
          ),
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
        title: studentExperienceSubject(viewItem) || 'تجربه',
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
          viewItem.publishLabel || 'ثبت‌شده',
        ),
        viewItem.rating != null
          ? React.createElement(
              'p',
              { className: 'text-sm font-semibold text-slate-700' },
              (viewItem.ratingSubjectLabel || 'امتیاز') + ': ' + studentExperienceFa(viewItem.rating) + ' از ۵',
            )
          : null,
        React.createElement(
          'p',
          { className: 'whitespace-pre-wrap text-sm leading-7 text-slate-800' },
          viewItem.body || 'متنی ثبت نشده است.',
        ),
      ),
    );
  }

  function renderWithdrawModal() {
    if (typeof Modal !== 'function' || !withdrawItem) return null;
    return React.createElement(
      Modal,
      {
        open: true,
        onClose: closeWithdraw,
        title: 'حذف تجربه',
        size: 'md',
        footer: React.createElement(
          React.Fragment,
          null,
          React.createElement(Btn, { variant: 'secondary', disabled: withdrawing, onClick: closeWithdraw }, 'انصراف'),
          React.createElement(
            Btn,
            {
              variant: 'danger',
              icon: 'delete',
              disabled: withdrawing,
              onClick: confirmWithdraw,
            },
            withdrawing ? 'در حال حذف…' : 'حذف تجربه',
          ),
        ),
      },
      React.createElement(
        'p',
        { className: 'text-sm leading-7 text-slate-700' },
        'پس از حذف، این تجربه برای شما و مدیر هنرستان نمایش داده نمی‌شود. اگر هنوز اقدام مدیر انجام نشده باشد می‌توانید دوباره تجربه ثبت کنید.',
      ),
    );
  }

  function renderCard(item, index) {
    var editable = studentExperienceCanEdit(item);
    var rating = item.rating != null ? Number(item.rating) : null;
    var tone = item.status === 'draft' || item.status === 'pending_review' ? 'warn' : item.status === 'rejected' ? 'muted' : 'good';
    return React.createElement(
      'article',
      {
        key: item.id,
        className: 'student-rank-card student-rank-card--actions-fixed' + (index < 3 ? ' is-top' : ''),
      },
      React.createElement(
        'div',
        { className: 'student-rank-card__lead' },
        React.createElement(
          'div',
          { className: 'student-rank-card__rank', 'aria-label': 'ردیف ' + (index + 1) },
          studentExperienceFa(index + 1),
        ),
        React.createElement(
          'div',
          { className: 'student-rank-card__identity' },
          React.createElement(
            'h3',
            { className: 'student-rank-card__name' },
            studentExperienceDisplay(studentExperienceSubject(item)),
          ),
          React.createElement(
            'p',
            { className: 'mt-2 text-sm leading-6 text-slate-600 line-clamp-3 whitespace-pre-wrap' },
            item.body || 'متنی ثبت نشده است.',
          ),
        ),
      ),
      React.createElement(
        'div',
        { className: 'student-rank-card__score', dir: 'rtl' },
        React.createElement(
          'div',
          { className: 'student-rank-card__score-num' },
          rating != null
            ? React.createElement(
                React.Fragment,
                null,
                React.createElement('strong', null, studentExperienceFa(rating)),
                React.createElement('span', { className: 'student-rank-card__score-sep' }, '/'),
                React.createElement('em', null, studentExperienceFa(5)),
              )
            : React.createElement('strong', null, '—'),
        ),
        React.createElement(
          'div',
          { className: 'student-rank-card__status is-' + tone },
          item.publishLabel || 'ثبت‌شده',
        ),
      ),
      React.createElement(
        'div',
        { className: 'student-rank-card__actions' },
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'student-rank-card__cta',
            'aria-label': 'مشاهده',
            'data-tooltip': 'مشاهده',
            onClick: function () {
              setViewItem(item);
            },
          },
          React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'visibility'),
        ),
        editable
          ? React.createElement(
              'button',
              {
                type: 'button',
                className: 'student-rank-card__cta',
                'aria-label': 'ویرایش',
                'data-tooltip': 'ویرایش',
                onClick: function () {
                  openEdit(item);
                },
              },
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'edit'),
            )
          : null,
        studentExperienceCanWithdraw(item)
          ? React.createElement(
              'button',
              {
                type: 'button',
                className: 'student-rank-card__cta',
                'aria-label': 'حذف',
                'data-tooltip': 'حذف',
                onClick: function () {
                  requestWithdraw(item);
                },
              },
              React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'delete'),
            )
          : null,
      ),
    );
  }

  if (!user || user.role !== ROLES.STUDENT) {
    return React.createElement(
      'div',
      { className: 'fade-in p-6 text-sm text-slate-500' },
      'ثبت تجربه فقط برای هنرجو است.',
    );
  }

  var visibleItems = items.slice(0, visibleCount);
  var hiddenCount = Math.max(0, items.length - visibleCount);

  return React.createElement(
    'div',
    { className: 'fade-in space-y-4' },
    React.createElement(
      'div',
      { className: 'flex flex-wrap items-start justify-between gap-3' },
      React.createElement(
        'div',
        { className: 'min-w-0 flex-1' },
        React.createElement('h1', { className: 'text-2xl font-bold text-gray-900' }, 'ثبت تجربه'),
        React.createElement(
          'p',
          { className: 'mt-1 text-sm text-gray-500' },
          'بعد از تأیید محل کارورزی، تجربهٔ خود از دوره‌ای که در آن محل گذراندید را بنویسید. تجربهٔ محل داخل هنرستان مستقیم ثبت می‌شود و تجربهٔ محل خارج از هنرستان به کارتابل مدیر هنرستان می‌رود تا روی صفحهٔ مرکز منتشر شود.',
        ),
      ),
      React.createElement(
        'div',
        { className: 'shrink-0' },
        React.createElement(Btn, { icon: 'add', onClick: openCreate }, 'ثبت تجربه جدید'),
      ),
    ),
    React.createElement(
      'div',
      { className: 'grid grid-cols-1 gap-3 sm:grid-cols-3' },
      React.createElement(StatCard, { label: 'کل تجربه‌ها', value: items.length, icon: 'auto_stories', color: 'blue' }),
      React.createElement(StatCard, { label: 'ثبت‌شده', value: submittedCount, icon: 'task_alt', color: 'teal' }),
      React.createElement(StatCard, { label: 'پیش‌نویس', value: draftCount, icon: 'edit_note', color: 'amber' }),
    ),
    renderFormModal(),
    renderViewModal(),
    renderWithdrawModal(),
    React.createElement(
      'div',
      { className: 'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm' },
      React.createElement(
        'div',
        { className: 'border-b border-slate-200 px-4 py-3 md:px-5' },
        React.createElement('h2', { className: 'text-sm font-bold text-slate-900 md:text-[0.95rem]' }, 'فهرست تجربه‌ها'),
      ),
      React.createElement(
        'div',
        { className: 'p-4 md:p-5' },
        loading
          ? React.createElement('div', { className: 'py-10 text-center text-sm text-slate-500' }, 'در حال بارگذاری…')
          : error
            ? React.createElement(EmptyState, {
                icon: 'error',
                title: 'فهرست تجربه‌ها بارگذاری نشد',
                description: error,
                action: React.createElement(Btn, { icon: 'refresh', onClick: load }, 'تلاش مجدد'),
              })
            : items.length === 0
              ? React.createElement(EmptyState, {
                  icon: 'auto_stories',
                  title: 'هنوز تجربه‌ای ثبت نکرده‌اید',
                  description:
                    (entry && entry.blockedMessage) || 'تجربهٔ خود را از دکمهٔ بالا ثبت کنید.',
                  action: React.createElement(Btn, { icon: 'add', onClick: openCreate }, 'ثبت تجربه جدید'),
                })
              : React.createElement(
                  React.Fragment,
                  null,
                  React.createElement(
                    'div',
                    { className: 'student-top-list' },
                    visibleItems.map(renderCard),
                  ),
                  hiddenCount > 0
                    ? React.createElement(
                        'div',
                        { className: 'mt-4 flex justify-center' },
                        React.createElement(
                          Btn,
                          {
                            variant: 'secondary',
                            icon: 'expand_more',
                            onClick: function () {
                              setVisibleCount(function (current) {
                                return current + STUDENT_EXPERIENCES_VISIBLE_STEP;
                              });
                            },
                          },
                          'نمایش بیشتر (' + studentExperienceFa(hiddenCount) + ' مورد دیگر)',
                        ),
                      )
                    : null,
                ),
      ),
    ),
  );
}
