/** Shared presentation for internship class classification. Logic stays in the pages. */
/* Do not redeclare listTableChrome.jsx helpers here (clsfDigits, ClassificationIconBtn, pager, …):
   the legacy bundle concatenates all files into one module scope. */

function ClassificationStepper(props) {
  var steps = Array.isArray(props.steps) ? props.steps : [];
  var active = typeof props.activeIndex === 'number' ? props.activeIndex : 0;
  var maxReached = typeof props.maxReached === 'number' ? props.maxReached : active;
  var flexible = !!props.flexible;
  var onStepClick = props.onStepClick;
  var ordinals = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];

  return React.createElement('nav', { className: 'clsf-stepper-wrap', 'aria-label': 'مراحل کلاس‌بندی' },
    React.createElement('ol', { className: 'clsf-stepper' },
      steps.map(function (title, index) {
        var current = index === active;
        var done = index < active;
        var clickable = typeof onStepClick === 'function' && !current && (flexible || index <= maxReached);
        var state = current ? 'current' : (done ? 'done' : 'upcoming');
        var statusText = current ? 'در حال انجام' : (done ? 'تکمیل شده' : 'در انتظار اقدام');
        var ordinal = ordinals[index] || clsfDigits(index + 1);
        var marker = done
          ? React.createElement('span', {
              className: 'material-symbols-outlined clsf-step__check',
              'aria-hidden': 'true',
            }, 'check')
          : clsfDigits(index + 1);

        return React.createElement('li', {
          key: title + '-' + index,
          className: 'clsf-stepper__item is-' + state,
        },
          React.createElement(clickable ? 'button' : 'div', {
            type: clickable ? 'button' : undefined,
            className: 'clsf-step is-' + state,
            'aria-current': current ? 'step' : undefined,
            onClick: clickable ? function () { onStepClick(index); } : undefined,
          },
            React.createElement('span', { className: 'clsf-step__index', 'aria-hidden': 'true' }, marker),
            React.createElement('span', { className: 'clsf-step__copy' },
              React.createElement('span', { className: 'clsf-step__n' }, 'مرحله ' + ordinal),
              React.createElement('span', { className: 'clsf-step__label' }, title),
              React.createElement('span', { className: 'clsf-step__status' }, statusText)
            )
          ),
          index < steps.length - 1
            ? React.createElement('span', {
                className: 'clsf-step__line' + (index < active ? ' is-passed' : ''),
                'aria-hidden': 'true',
              })
            : null
        );
      })
    )
  );
}

function ClassificationAlert(props) {
  var tone = props.tone || 'warning';
  var icon = props.icon || (tone === 'danger' ? 'block' : (tone === 'info' ? 'info' : 'warning'));
  return React.createElement('div', {
    className: 'clsf-alert is-' + tone + (props.className ? (' ' + props.className) : ''),
    role: props.role || 'status',
  },
    React.createElement('span', {
      className: 'material-symbols-outlined',
      'aria-hidden': 'true',
    }, icon),
    React.createElement('p', { className: 'clsf-alert__text' }, props.children || props.text || '')
  );
}

function ClassificationKvGrid(props) {
  var items = (props.items || []).filter(Boolean);
  return React.createElement('dl', { className: 'clsf-kv' + (props.compact ? ' is-compact' : '') },
    items.map(function (item) {
      return React.createElement('div', { key: item.label, className: 'clsf-kv__item' },
        React.createElement('dt', null, item.label),
        React.createElement('dd', { title: String(item.value || '') }, item.value || '—')
      );
    })
  );
}

function ClassificationContextBar(props) {
  if (!props || !props.title) return null;
  return React.createElement('div', { className: 'clsf-context' },
    React.createElement('div', { className: 'min-w-0' },
      props.kicker
        ? React.createElement('div', { className: 'clsf-context__kicker' }, props.kicker)
        : null,
      React.createElement('div', { className: 'clsf-context__title' }, props.title),
      props.meta
        ? React.createElement('div', { className: 'clsf-context__meta' }, props.meta)
        : null
    ),
    props.onDetails
      ? React.createElement('button', { type: 'button', className: 'clsf-link', onClick: props.onDetails }, props.detailsLabel || 'مشاهده جزئیات')
      : null
  );
}

function ClassificationStickyBar(props) {
  var showBack = typeof props.onBack === 'function';
  var showDraft = typeof props.onDraft === 'function';
  return React.createElement('div', {
    className: 'clsf-sticky' + (!showDraft ? ' clsf-sticky--no-draft' : ''),
    role: 'region',
    'aria-label': 'اقدامات مرحله',
    dir: 'rtl',
  },
    showDraft
      ? React.createElement('button', {
          type: 'button',
          className: 'clsf-btn clsf-btn--draft',
          onClick: props.onDraft,
          disabled: !!props.draftDisabled,
        }, props.draftLabel || 'ذخیره پیش‌نویس')
      : React.createElement('span', { className: 'clsf-sticky__spacer', 'aria-hidden': 'true' }),
    React.createElement('div', { className: 'clsf-sticky__nav' },
      props.reason
        ? React.createElement('span', { className: 'clsf-sticky__reason' }, props.reason)
        : null,
      showBack
        ? React.createElement('button', {
            type: 'button',
            className: 'clsf-btn clsf-btn--nav-outline',
            onClick: props.onBack,
          },
            React.createElement('span', {
              className: 'material-symbols-outlined',
              'aria-hidden': 'true',
            }, 'chevron_right'),
            props.backLabel || 'مرحله قبلی'
          )
        : null,
      React.createElement('button', {
        type: 'button',
        className: 'clsf-btn clsf-btn--nav-primary',
        onClick: props.onPrimary,
        disabled: !!props.primaryDisabled,
      },
        props.primaryLabel,
        React.createElement('span', {
          className: 'material-symbols-outlined',
          'aria-hidden': 'true',
        }, 'chevron_left')
      )
    )
  );
}

function ClassificationSegment(props) {
  var options = props.options || [];
  return React.createElement('div', { className: 'clsf-segment', role: 'tablist' },
    options.map(function (opt) {
      var active = opt.key === props.value;
      return React.createElement('button', {
        key: opt.key,
        type: 'button',
        role: 'tab',
        'aria-selected': active,
        className: active ? 'is-active' : '',
        onClick: function () { if (props.onChange) props.onChange(opt.key); },
      },
        opt.label,
        opt.count != null
          ? React.createElement('span', { className: 'clsf-segment__count' }, clsfDigits(opt.count))
          : null
      );
    })
  );
}

function ClassificationSearch(props) {
  return React.createElement('label', { className: 'clsf-search' },
    React.createElement('span', { className: 'sr-only' }, props.label || 'جستجو'),
    React.createElement('span', { className: 'material-symbols-outlined clsf-search__icon', 'aria-hidden': 'true' }, 'search'),
    React.createElement('input', {
      type: 'search',
      value: props.value || '',
      placeholder: props.placeholder || '',
      disabled: !!props.disabled,
      onChange: function (e) { if (props.onChange) props.onChange(e.target.value); },
    })
  );
}

function ClassificationMoreMenu(props) {
  var _open = React.useState(false);
  var open = _open[0];
  var setOpen = _open[1];
  var ref = React.useRef(null);
  React.useEffect(function () {
    if (!open) return undefined;
    function onDoc(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return function () {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  var items = (props.items || []).filter(Boolean);
  if (!items.length) return null;
  return React.createElement('div', { className: 'clsf-menu', ref: ref },
    React.createElement('button', {
      type: 'button',
      className: 'clsf-menu__trigger',
      'aria-haspopup': 'menu',
      'aria-expanded': open,
      'aria-label': props.label || 'عملیات بیشتر',
      onClick: function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        setOpen(function (v) { return !v; });
      },
    }, React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'more_horiz')),
    open
      ? React.createElement('div', { className: 'clsf-menu__pop', role: 'menu' },
          items.map(function (item) {
            return React.createElement('button', {
              key: item.label,
              type: 'button',
              role: 'menuitem',
              className: 'clsf-menu__item' + (item.danger ? ' is-danger' : ''),
              onClick: function (e) {
                if (e && e.stopPropagation) e.stopPropagation();
                setOpen(false);
                if (item.onClick) item.onClick();
              },
            }, item.label);
          })
        )
      : null
  );
}

function ClassificationConfirmDialog(props) {
  if (!props.open || typeof Modal !== 'function') return null;
  return React.createElement(Modal, {
    open: true,
    onClose: props.onClose,
    title: props.title,
    size: 'sm',
    footer: React.createElement(React.Fragment, null,
      React.createElement('button', { type: 'button', className: 'clsf-btn clsf-btn--quiet', onClick: props.onCancel || props.onClose }, props.cancelLabel || 'انصراف'),
      React.createElement('button', {
        type: 'button',
        className: 'clsf-btn ' + (props.danger ? 'clsf-btn--danger' : 'clsf-btn--primary'),
        onClick: props.onConfirm,
      }, props.confirmLabel || 'تأیید')
    ),
  }, React.createElement('p', { className: 'clsf-dialog__text' }, props.text));
}

function ClassificationTableSkeleton() {
  return React.createElement('div', { className: 'clsf-skel-list', 'aria-hidden': 'true' },
    [0, 1, 2, 3, 4].map(function (n) {
      return React.createElement('div', { key: n, className: 'clsf-skel' });
    })
  );
}
