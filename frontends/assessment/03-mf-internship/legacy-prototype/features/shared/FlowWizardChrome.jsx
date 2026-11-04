// ===================== FLOW WIZARD CHROME =====================

function FlowWizardChrome(props) {
  var steps = Array.isArray(props.steps) ? props.steps : [];
  var activeIndex = typeof props.activeIndex === 'number' ? props.activeIndex : 0;
  var onStepClick = typeof props.onStepClick === 'function' ? props.onStepClick : null;
  var allowStepClick = props.allowStepClick === true;

  if (!steps.length) return null;

  return React.createElement('nav', {
    className: 'flow-wizard-chrome rounded-2xl border border-slate-200/90 bg-white/95 p-3 sm:p-4 shadow-sm',
    'aria-label': props.ariaLabel || 'مراحل فرایند',
  },
    React.createElement('ol', {
      className: 'grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3',
    },
      steps.map(function (step, index) {
        var done = index < activeIndex;
        var active = index === activeIndex;
        var clickable = allowStepClick && onStepClick && index <= activeIndex + 1 && (done || active || index === activeIndex + 1);
        var tone = active
          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm'
          : done
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-slate-200 bg-slate-50 text-slate-500';

        return React.createElement('li', {
          key: step.key || String(index),
          className: 'min-w-0',
        },
          React.createElement(
            clickable ? 'button' : 'div',
            {
              type: clickable ? 'button' : undefined,
              className:
                'w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors text-right ' +
                tone +
                (clickable ? ' cursor-pointer hover:brightness-[0.98]' : ''),
              onClick: clickable
                ? function () { onStepClick(index); }
                : undefined,
            },
            React.createElement('span', {
              className:
                'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ' +
                (active
                  ? 'bg-[var(--primary)] text-white'
                  : done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-slate-500 border border-slate-200'),
            },
              done
                ? React.createElement('span', { className: 'material-symbols-outlined text-base' }, 'check')
                : (typeof fa === 'function' ? fa(index + 1) : String(index + 1))
            ),
            React.createElement('span', { className: 'min-w-0 flex-1' },
              React.createElement('span', { className: 'block text-[11px] font-medium opacity-70' },
                'مرحله ' + (typeof fa === 'function' ? fa(index + 1) : String(index + 1))
              ),
              React.createElement('span', { className: 'block truncate font-semibold' },
                step.title || step.label || ('مرحله ' + (index + 1))
              )
            )
          )
        );
      })
    )
  );
}
