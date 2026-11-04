/** Shared list-table chrome (pager / icon actions / status tags) — same UX as class list redesign. */

function clsfDigits(value) {
  if (value == null || value === '') return '';
  return typeof fa === 'function' ? fa(value) : String(value);
}

function ClassificationIconBtn(props) {
  var tone = props.tone || (props.danger ? 'danger' : 'neutral');
  var tip = props.title || props.label || '';
  return React.createElement('button', {
    type: 'button',
    className: 'clsf-icon-btn is-' + tone + (props.className ? (' ' + props.className) : ''),
    'data-tip': tip,
    'aria-label': tip,
    disabled: !!props.disabled,
    onClick: function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (props.onClick) props.onClick(e);
    },
  }, React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, props.icon));
}

function ClassificationStatusTag(props) {
  var tone = props.tone || 'neutral';
  return React.createElement('span', {
    className: 'clsf-tag is-' + tone,
    title: props.title || undefined,
  }, props.children);
}

/** Map legacy Badge variants → clsf-tag tones */
function clsfToneFromBadgeVariant(variant) {
  var v = String(variant || 'default').toLowerCase();
  if (v === 'success' || v === 'teal' || v === 'green') return 'success';
  if (v === 'warning' || v === 'amber') return 'warning';
  if (v === 'danger' || v === 'error' || v === 'red') return 'danger';
  if (v === 'info' || v === 'blue') return 'info';
  if (v === 'primary' || v === 'purple') return 'primary';
  return 'neutral';
}

function ClassificationPagerMeta(props) {
  var total = Number(props.total) || 0;
  var from = Number(props.from) || 0;
  var to = Number(props.to) || 0;
  var pageSize = Number(props.pageSize) || 10;
  var pageSizes = Array.isArray(props.pageSizes) && props.pageSizes.length
    ? props.pageSizes
    : [10, 20, 30, 50, 100];
  var showSize = typeof props.onPageSizeChange === 'function';

  return React.createElement('div', { className: 'clsf-pager-meta', dir: 'rtl' },
    React.createElement('div', { className: 'clsf-pager__meta' },
      total === 0
        ? 'موردی برای نمایش نیست'
        : ('نمایش ' + clsfDigits(from) + ' تا ' + clsfDigits(to) + ' از ' + clsfDigits(total))
    ),
    showSize
      ? React.createElement('label', { className: 'clsf-pager__size' },
          React.createElement('span', { className: 'clsf-pager__size-label' }, 'تعداد در صفحه'),
          React.createElement('span', { className: 'clsf-pager__size-control' },
            React.createElement('select', {
              value: String(pageSize),
              'aria-label': 'تعداد در صفحه',
              onChange: function (e) {
                props.onPageSizeChange(Number(e.target.value));
              },
            }, pageSizes.map(function (size) {
              return React.createElement('option', { key: size, value: size },
                clsfDigits(size) + ' تایی'
              );
            })),
            React.createElement('span', {
              className: 'clsf-pager__size-caret',
              'aria-hidden': 'true',
            })
          )
        )
      : null
  );
}

function clsfPagerPageList(current, totalPages) {
  var total = Math.max(1, Number(totalPages) || 1);
  var cur = Math.min(Math.max(1, Number(current) || 1), total);
  if (total <= 7) {
    var all = [];
    for (var i = 1; i <= total; i += 1) all.push(i);
    return all;
  }
  var mark = {};
  function include(n) {
    if (n >= 1 && n <= total) mark[n] = true;
  }
  include(1);
  include(total);
  include(cur);
  include(cur - 1);
  include(cur + 1);
  if (cur <= 3) {
    include(2);
    include(3);
    include(4);
  }
  if (cur >= total - 2) {
    include(total - 1);
    include(total - 2);
    include(total - 3);
  }
  var nums = Object.keys(mark).map(Number).sort(function (a, b) { return a - b; });
  var out = [];
  for (var j = 0; j < nums.length; j += 1) {
    if (j > 0 && nums[j] - nums[j - 1] > 1) out.push('…');
    out.push(nums[j]);
  }
  return out;
}

function ClassificationTablePager(props) {
  var total = Number(props.total) || 0;
  var page = Math.max(1, Number(props.page) || 1);
  var pageSize = Number(props.pageSize) || 20;
  var totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  var safePage = Math.min(page, totalPages);
  var from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  var to = Math.min(total, safePage * pageSize);
  var pages = clsfPagerPageList(safePage, totalPages);
  var showMeta = props.showMeta !== false;
  var showPages = props.showPages !== false;
  var pageSizes = Array.isArray(props.pageSizes) && props.pageSizes.length
    ? props.pageSizes
    : [10, 20, 30, 50, 100];

  if (!showMeta && !showPages) return null;

  return React.createElement('div', {
    className: 'clsf-pager',
    dir: 'rtl',
  },
    showPages
      ? React.createElement('nav', {
          className: 'clsf-pager__pages',
          'aria-label': 'صفحه‌بندی',
        },
          React.createElement('button', {
            type: 'button',
            className: 'clsf-pager__cell clsf-pager__cell--icon',
            disabled: safePage <= 1 || total === 0,
            'aria-label': 'صفحه قبل',
            onClick: function () { if (props.onPageChange) props.onPageChange(safePage - 1); },
          }, React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'chevron_right')),
          pages.map(function (item, idx) {
            if (item === '…') {
              return React.createElement('span', {
                key: 'e-' + idx,
                className: 'clsf-pager__cell clsf-pager__cell--ellipsis',
                'aria-hidden': 'true',
              }, '…');
            }
            var active = item === safePage;
            return React.createElement('button', {
              key: item,
              type: 'button',
              className: 'clsf-pager__cell' + (active ? ' is-active' : ''),
              'aria-label': 'صفحه ' + clsfDigits(item),
              'aria-current': active ? 'page' : undefined,
              onClick: function () {
                if (!active && props.onPageChange) props.onPageChange(item);
              },
            }, clsfDigits(item));
          }),
          React.createElement('button', {
            type: 'button',
            className: 'clsf-pager__cell clsf-pager__cell--icon',
            disabled: safePage >= totalPages || total === 0,
            'aria-label': 'صفحه بعد',
            onClick: function () { if (props.onPageChange) props.onPageChange(safePage + 1); },
          }, React.createElement('span', { className: 'material-symbols-outlined', 'aria-hidden': 'true' }, 'chevron_left'))
        )
      : null,
    showMeta
      ? React.createElement(ClassificationPagerMeta, {
          total: total,
          from: from,
          to: to,
          pageSize: pageSize,
          pageSizes: pageSizes,
          onPageSizeChange: props.onPageSizeChange,
        })
      : null
  );
}
