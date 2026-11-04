// ===================== LOCATION REGISTRATION DETAIL VIEW (SHARED) =====================

function lrdvNormalizeText(value) {
  if (value == null) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function lrdvSplitFullName(fullName) {
  var parts = lrdvNormalizeText(fullName).split(/\s+/).filter(Boolean);
  return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') };
}

function lrdvOrgTypeLabel(orgType) {
  if (orgType === 'private') return 'خصوصی';
  if (orgType === 'public' || orgType === 'governmental') return 'دولتی';
  return orgType || '-';
}

function lrdvLocationStatusFa(status) {
  if (status === 'submitted') return 'در انتظار بررسی';
  if (status === 'approved') return 'تایید شده';
  if (status === 'returned') return 'بازگشت جهت اصلاح';
  if (status === 'rejected') return 'رد شده';
  if (status === 'draft') return 'پیش\u200cنویس';
  return status || '-';
}

function lrdvValueToPrintText(value) {
  if (value == null || value === '') return '-';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'بله' : 'خیر';
  return '-';
}

function lrdvDisplay(value, opts) {
  if (typeof Formatters !== 'undefined' && Formatters.displayValue) {
    return Formatters.displayValue(value, opts);
  }
  if (value == null || value === '') return '-';
  return String(value);
}

function lrdvFa(value) {
  if (typeof Formatters !== 'undefined' && Formatters.toPersianDigits) {
    return Formatters.toPersianDigits(value);
  }
  return value;
}

function lrdvPickFirstNonEmpty() {
  for (var i = 0; i < arguments.length; i++) {
    var v = arguments[i];
    if (v != null && String(v).trim() !== '') return v;
  }
  return null;
}

function lrdvGuardianRelationFa(relation) {
  if (!relation) return null;
  if (relation === 'father') return 'پدر';
  if (relation === 'mother') return 'مادر';
  return String(relation);
}

function lrdvResolveMajorLabel(source) {
  source = source || {};
  var majorCode = String(source.majorCode || source.major || '').trim();
  var majorTitle = String(source.majorTitle || source.majorLabel || '').trim();
  if (!majorTitle && majorCode && /^\d+$/.test(majorCode) && typeof getSidaMajorLabel === 'function') {
    var fromCatalog = getSidaMajorLabel(majorCode);
    if (fromCatalog && fromCatalog !== ('رشته ' + majorCode)) majorTitle = fromCatalog;
  }
  if (majorTitle && majorCode && majorTitle !== majorCode) {
    return majorTitle + ' / ' + lrdvFa(majorCode);
  }
  if (majorTitle) return majorTitle;
  if (majorCode) return lrdvFa(majorCode);
  return '-';
}

function lrdvResolveStudentMajorLabel(student, record) {
  var fromStudent = student && student.majorLabel && student.majorLabel !== '-' ? student.majorLabel : '';
  if (fromStudent) return fromStudent;
  return lrdvResolveMajorLabel(Object.assign({}, student || {}, {
    major: (record && record.major) || (student && student.major),
    majorCode: (record && (record.majorCode || record.major)) || (student && (student.majorCode || student.major))
  }));
}

function lrdvResolveSchoolLabel(student, record) {
  if (student && student.schoolLabel && student.schoolLabel !== '-') {
    return student.schoolLabel;
  }
  var schoolName = lrdvPickFirstNonEmpty(student && student.school, record && record.school) || '';
  var schoolCode = lrdvPickFirstNonEmpty(
    student && student.schoolLocalId,
    student && student.schoolCode,
    record && record.schoolLocalId,
    record && record.schoolCode
  ) || '';
  if (schoolName && schoolCode) {
    return schoolName + ' / ' + lrdvDisplay(schoolCode);
  }
  if (schoolName) return schoolName;
  if (schoolCode) return lrdvDisplay(schoolCode);
  return '-';
}

function lrdvResolveCourseHoursLabel(student, record) {
  var hours = lrdvPickFirstNonEmpty(student && student.courseHours, record && record.courseHours);
  return hours != null && String(hours).trim() !== ''
    ? lrdvDisplay(hours) + ' ساعت'
    : '-';
}

function lrdvSanitizeAddress(value) {
  var text = lrdvNormalizeText(value);
  return text || '-';
}

function lrdvConfirmBadge(confirmed, yesText, noText) {
  return React.createElement('span', {
    className: 'inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ' +
      (confirmed
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : 'bg-amber-50 text-amber-800 border border-amber-200')
  },
    React.createElement('span', { className: 'material-symbols-outlined text-[14px] leading-none' }, confirmed ? 'check_circle' : 'error'),
    confirmed ? yesText : noText
  );
}

function lrdvGuestTerritoryBadge() {
  return React.createElement('span', {
    className: 'inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 ml-2'
  }, 'مهمان');
}

function lrdvTerritoryFieldValue(value, showGuestBadge, forPrintMode) {
  var text = value == null || value === '' ? '-' : value;
  if (!showGuestBadge || forPrintMode) return text;
  return React.createElement('span', { className: 'inline-flex items-center flex-wrap gap-1' },
    text,
    lrdvGuestTerritoryBadge()
  );
}

function lrdvIsTerritoryGuest(currentValue, homeValue, currentPath, homePath) {
  var homeName = lrdvNormalizeText(homeValue);
  var currName = lrdvNormalizeText(currentValue);
  var homeP = lrdvNormalizeText(homePath);
  var currP = lrdvNormalizeText(currentPath);
  if (homeP && currP && currP !== homeP) return true;
  if (homeName && currName && currName !== homeName) return true;
  return false;
}

function lrdvFieldCell(label, value, key) {
  return React.createElement('div', { key: key || label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2' },
    React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, label),
    React.createElement('div', { className: 'font-semibold text-slate-800 break-words text-sm' },
      value == null || value === '' ? '-' : value
    )
  );
}

function lrdvFieldWide(label, value, key) {
  return React.createElement('div', { key: key || label, className: 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 sm:col-span-2' },
    React.createElement('div', { className: 'text-xs text-slate-500 mb-1' }, label),
    React.createElement('div', { className: 'font-medium text-slate-800 text-sm leading-relaxed break-words' },
      value == null || value === '' ? '-' : value
    )
  );
}

function lrdvCompactKv(label, value, opts) {
  opts = opts || {};
  return React.createElement('div', {
    key: opts.key || label,
    className: 'lrdv-kv' + (opts.wide ? ' lrdv-kv--wide' : '')
  },
    React.createElement('div', { className: 'lrdv-kv__label' }, label),
    React.createElement('div', { className: 'lrdv-kv__value' },
      value == null || value === '' ? '-' : value
    )
  );
}

function lrdvConsentStatusBadge(consentPresent) {
  return React.createElement('span', {
    className: 'lrdv-status-badge ' + (consentPresent ? 'lrdv-status-badge--ok' : 'lrdv-status-badge--warn')
  },
    React.createElement('span', { className: 'material-symbols-outlined' }, consentPresent ? 'check_circle' : 'upload_file'),
    consentPresent ? 'بارگذاری شده' : 'بارگذاری نشده'
  );
}

function lrdvRequestStatusBadge(status) {
  var tone = 'neutral';
  if (status === 'submitted') tone = 'info';
  else if (status === 'approved') tone = 'ok';
  else if (status === 'returned') tone = 'warn';
  else if (status === 'rejected') tone = 'danger';
  return React.createElement('span', {
    className: 'lrdv-status-badge lrdv-status-badge--' + tone
  }, lrdvLocationStatusFa(status));
}

function lrdvSectionBlock(section) {
  return React.createElement('div', {
    key: section.key,
    className: 'rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm'
  },
    React.createElement('div', { className: 'flex items-start gap-3 px-4 py-3 border-b border-slate-100 bg-slate-50/80' },
      React.createElement('span', {
        className: 'inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white text-blue-700 border border-slate-200 shadow-sm flex-shrink-0'
      },
        React.createElement('span', { className: 'material-symbols-outlined text-[20px] leading-none' }, section.icon)
      ),
      React.createElement('div', { className: 'min-w-0 flex-1' },
        React.createElement('h4', { className: 'text-sm font-bold text-slate-900' }, section.title),
        section.subtitle && React.createElement('p', { className: 'text-xs text-slate-500 mt-0.5 leading-6' }, section.subtitle)
      )
    ),
    React.createElement('div', { className: 'p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm' },
      section.fields.map(function (field) {
        if (field.wide) return lrdvFieldWide(field.label, field.value, field.key || field.label);
        return lrdvFieldCell(field.label, field.value, field.key || field.label);
      })
    ),
    section.footer
  );
}

function lrdvSectionTableBlock(section) {
  return React.createElement('div', {
    key: section.key,
    className: 'rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm'
  },
    React.createElement('div', { className: 'px-4 py-3 border-b border-slate-100 bg-slate-50/80' },
      React.createElement('h4', { className: 'text-sm font-bold text-slate-900' }, section.title),
      section.subtitle && React.createElement('p', { className: 'text-xs text-slate-500 mt-0.5 leading-6' }, section.subtitle)
    ),
    React.createElement('div', { className: 'p-0 overflow-x-auto' },
      React.createElement('table', { className: 'w-full text-sm border-collapse' },
        React.createElement('tbody', null,
          section.fields.map(function (field) {
            return React.createElement('tr', {
              key: field.key || field.label,
              className: 'border-b border-slate-100 last:border-b-0'
            },
              React.createElement('th', {
                className: 'text-right align-top px-4 py-2.5 text-xs font-semibold text-slate-500 bg-slate-50/80 whitespace-nowrap w-[34%] min-w-[120px] border-l border-slate-100'
              }, field.label),
              React.createElement('td', {
                className: 'text-right align-top px-4 py-2.5 font-semibold text-slate-800 break-words'
              }, field.value == null || field.value === '' ? '-' : field.value)
            );
          })
        )
      )
    ),
    section.footer
  );
}

function buildLocationRegistrationDetailSections(options) {
  options = options || {};
  var forPrint = !!options.forPrint;
  var record = options.record || {};
  var student = options.student || {};
  var guardian = options.guardian || {};
  var consentEntity = options.consentEntity != null ? options.consentEntity : record;
  var consentHandlers = options.consentHandlers || {};
  var onMapView = options.onMapView;
  var showConfirmBadges = options.showConfirmBadges !== false;
  var requestMeta = options.requestMeta || null;

  var guardianFirst = lrdvNormalizeText(guardian.firstName || record.parentFirstName);
  var guardianLast = lrdvNormalizeText(guardian.lastName || record.parentLastName);
  if (!guardianFirst && !guardianLast) {
    var fromName = lrdvSplitFullName(guardian.fullName || record.guardianName || '');
    guardianFirst = fromName.firstName;
    guardianLast = fromName.lastName;
  }
  var guardianPhone = guardian.phone || record.parentPhone || record.guardianPhone || '';
  var guardianRelationRaw = guardian.relation || record.guardianRelation || record.parentRelation;
  var guardianRelation = lrdvGuardianRelationFa(guardianRelationRaw) || null;
  var guardianManualEntry = !!(
    record.guardianManualEntry ||
    guardian.manualEntry ||
    record.guardianDataSource === 'student_manual'
  );
  var detailAudience = options.detailAudience === 'student' ? 'student' : 'staff';
  var guardianManualEntryLabel = detailAudience === 'student' ? 'ثبت دستی توسط شما' : 'ثبت دستی توسط هنرجو';
  var guardianManualEntrySubtitle = detailAudience === 'student'
    ? 'اطلاعات ولی را خودتان ثبت کرده‌اید'
    : 'ثبت دستی توسط هنرجو — نیاز به بررسی مدیر';

  var internshipProvince = record.province || student.studyProvince || '-';
  var internshipRegion = record.region || student.studyRegion || '-';
  var homeProvince = lrdvPickFirstNonEmpty(record.homeProvince, student.homeProvince, student.studyProvince) || '';
  var homeRegion = lrdvPickFirstNonEmpty(record.homeRegion, student.homeRegion, student.studyRegion) || '';
  var provinceGuest = lrdvIsTerritoryGuest(
    record.province,
    homeProvince,
    record.provinceOrgPath,
    record.homeProvinceOrgPath || student.homeProvinceOrgPath
  );
  var regionGuest = lrdvIsTerritoryGuest(
    record.region,
    homeRegion,
    record.regionOrgPath,
    record.homeRegionOrgPath || student.homeRegionOrgPath
  );
  var hasMap = typeof hasViewableMapLocation === 'function'
    && hasViewableMapLocation(record.mapLink, record.mapLat, record.mapLng);

  var studentGrade = lrdvPickFirstNonEmpty(student.grade, record.grade);
  var studentMajorLabel = lrdvResolveStudentMajorLabel(student, record);

  var studentFields = [
    { label: 'نام و نام خانوادگی', value: student.name || record.studentName || '-' },
    { label: 'کد ملی', value: lrdvDisplay(student.natCode || student.nationalId || record.natCode || record.nationalId) },
    { label: 'هنرستان / کد هنرستان', value: lrdvResolveSchoolLabel(student, record) },
    { label: 'پایه تحصیلی', value: lrdvDisplay(studentGrade) },
    { label: 'استان تحصیل', value: student.studyProvince || record.province || '-' },
    { label: 'منطقه تحصیل', value: student.studyRegion || record.region || '-' },
    { label: 'رشته / کد رشته', value: studentMajorLabel },
    { label: 'ساعت دوره', value: lrdvResolveCourseHoursLabel(student, record) }
  ];

  if (requestMeta) {
    studentFields.unshift(
      { label: 'تاریخ ثبت', value: lrdvDisplay(requestMeta.createdAt, { kind: 'datetime' }) },
      { label: 'تاریخ بروزرسانی', value: requestMeta.updatedAt
        ? lrdvDisplay(requestMeta.updatedAt, { kind: 'datetime' })
        : '-'
      }
    );
  }

  if (showConfirmBadges) {
    studentFields.push({
      label: 'تأیید اطلاعات هنرجو',
      value: forPrint
        ? (student.studentConfirmed ? 'تأیید شده' : 'تأیید نشده')
        : lrdvConfirmBadge(!!student.studentConfirmed, 'تأیید شده', 'تأیید نشده')
    });
  }

  var guardianFields = [
    { label: 'نام', value: guardianFirst || '-' },
    { label: 'نام خانوادگی', value: guardianLast || '-' },
    { label: 'شماره تماس', value: lrdvDisplay(guardianPhone) },
    { label: 'نسبت', value: guardianRelation || '-' }
  ];
  if (guardianManualEntry) {
    guardianFields.push({
      label: 'منبع اطلاعات',
      value: forPrint
        ? guardianManualEntryLabel
        : React.createElement('span', {
            className: 'inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900'
          },
            React.createElement('span', { className: 'material-symbols-outlined text-sm' }, 'edit_note'),
            guardianManualEntryLabel
          )
    });
  }
  if (showConfirmBadges) {
    guardianFields.push({
      label: 'تأیید اطلاعات ولی',
      value: forPrint
        ? (guardian.parentInfoConfirmed ? 'تأیید شده' : 'تأیید نشده')
        : lrdvConfirmBadge(!!guardian.parentInfoConfirmed, 'تأیید شده', 'تأیید نشده')
    });
  }

  var mapFieldValue = hasMap
    ? (forPrint ? 'ثبت شده' : React.createElement(Btn, {
        size: 'sm',
        variant: 'outline',
        icon: 'visibility',
        onClick: onMapView || function () {}
      }, 'مشاهده موقعیت روی نقشه'))
    : (forPrint ? 'ثبت نشده (اختیاری)' : 'ثبت نشده (اختیاری)');

  var consentPresent = typeof consentFileIsPresent === 'function' && consentFileIsPresent(consentEntity);
  var consentActions = forPrint
    ? (consentPresent
      ? (consentEntity.consentLetterName || 'بارگذاری شده')
      : 'بارگذاری نشده')
    : (typeof renderConsentFileActions === 'function'
      ? renderConsentFileActions(consentEntity, consentHandlers)
      : (consentPresent ? 'بارگذاری شده' : 'بارگذاری نشده'));

  return [
    {
      key: 'student',
      icon: 'person',
      title: 'اطلاعات هنرجو و مدرسه',
      subtitle: showConfirmBadges ? 'مشخصات شخصی، محل تحصیل و تأیید هنرجو' : 'مشخصات شخصی و محل تحصیل',
      fields: studentFields,
      footer: student.isGuest ? React.createElement('div', { className: 'mx-4 mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3' },
        React.createElement('div', { className: 'text-xs font-semibold text-amber-900 mb-2' }, 'محل تحصیل مبدا (مهمان)'),
        React.createElement('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-amber-900' },
          React.createElement('div', null, React.createElement('span', { className: 'text-amber-800/80' }, 'هنرستان: '), student.guestOriginSchool || '-'),
          React.createElement('div', null, React.createElement('span', { className: 'text-amber-800/80' }, 'استان: '), student.guestOriginProvince || '-'),
          React.createElement('div', null, React.createElement('span', { className: 'text-amber-800/80' }, 'منطقه: '), student.guestOriginRegion || '-')
        )
      ) : null
    },
    {
      key: 'guardian',
      icon: 'family_restroom',
      title: 'اطلاعات ولی',
      subtitle: guardianManualEntry
        ? guardianManualEntrySubtitle
        : (showConfirmBadges ? 'از پایگاه اشخاص — قابل ویرایش در این فرم نیست' : 'اطلاعات ثبت‌شده ولی'),
      fields: guardianFields
    },
    {
      key: 'center',
      icon: 'domain',
      title: 'مشخصات مرکز کارورزی',
      subtitle: 'ارگان یا محل گذراندن دوره کارورزی',
      fields: [
        { label: 'نوع مرکز', value: lrdvOrgTypeLabel(record.orgType) },
        { label: 'نام مرکز / محل کارورزی', value: record.orgName || '-' },
        { label: 'زمینه کاری', value: record.activityField || '-' },
        { label: 'شماره تماس مرکز', value: lrdvDisplay(record.orgPhone) },
        { label: 'کد شناسایی مرکز', value: lrdvDisplay(record.orgIdentifier) || '-' }
      ]
    },
    {
      key: 'address',
      icon: 'location_on',
      title: 'نشانی و موقعیت',
      subtitle: 'محل دقیق گذراندن کارورزی',
      fields: [
        {
          label: 'استان گذراندن کارورزی',
          value: lrdvTerritoryFieldValue(internshipProvince, provinceGuest, forPrint)
        },
        {
          label: 'منطقه گذراندن کارورزی',
          value: lrdvTerritoryFieldValue(internshipRegion, regionGuest, forPrint)
        },
        {
          label: 'آدرس کامل مرکز',
          value: lrdvSanitizeAddress(record.orgAddress),
          wide: true,
          key: 'orgAddress'
        },
        { label: 'موقعیت مکانی', value: mapFieldValue }
      ]
    },
    {
      key: 'supervisor',
      icon: 'engineering',
      title: 'مسئول محل / سرپرست کارگاه',
      subtitle: 'فرد مسئول در محل کارورزی',
      fields: [
        { label: 'نام', value: record.supervisorFirstName || '-' },
        { label: 'نام خانوادگی', value: record.supervisorLastName || '-' },
        { label: 'سمت / عنوان شغلی', value: record.supervisorRole || '-' },
        { label: 'کد ملی', value: lrdvDisplay(record.supervisorNationalId || record.supervisorNatCode) || '-' },
        { label: 'شماره تماس', value: lrdvDisplay(record.supervisorPhone) }
      ]
    },
    {
      key: 'consent',
      icon: 'description',
      title: 'رضایت‌نامه',
      subtitle: 'فرم امضاشده ولی برای ثبت محل کارورزی',
      fields: [
        { label: 'فایل رضایت‌نامه', value: consentActions },
        { label: 'نام فایل', value: consentEntity.consentLetterName || '-' },
        { label: 'حجم فایل', value: consentEntity.consentFileSize ? lrdvDisplay(consentEntity.consentFileSize) : '-' }
      ]
    }
  ];
}

function isOutsideSchoolApprovedLocation(record) {
  if (!record || String(record.status || '') !== 'approved') return false;
  if (String(record.workplaceLocationScope || '') === 'inside_school') return false;
  if (String(record.placementMode || '') === 'inside_school_classify') return false;
  if (String(record.workplaceLocationScope || '') === 'outside_school') return true;
  if (String(record.placementMode || '') === 'standard') return true;
  return true;
}

function buildLocationRegistrationDetailPrintPayload(options) {
  options = options || {};
  var sections = buildLocationRegistrationDetailSections(Object.assign({}, options, { forPrint: true }));
  var record = options.record || {};
  var student = options.student || {};
  return {
    title: 'فرم ثبت محل کارورزی / کارآموزی',
    subtitle: record.orgName || '',
    studentName: student.name || record.studentName || '-',
    statusFa: lrdvLocationStatusFa(record.status),
    school: student.school || '-',
    province: record.province || student.studyProvince || '-',
    region: record.region || student.studyRegion || '-',
    sections: sections.map(function (section) {
      return {
        title: section.title,
        rows: section.fields.map(function (field) {
          return {
            label: field.label,
            value: lrdvValueToPrintText(field.value)
          };
        })
      };
    })
  };
}

function lrdvFindSection(sections, key) {
  for (var i = 0; i < sections.length; i++) {
    if (sections[i] && sections[i].key === key) return sections[i];
  }
  return null;
}

function lrdvReviewFieldsGrid(fields) {
  fields = fields || [];
  return React.createElement('div', { className: 'lrdv-kv-grid' },
    fields.map(function (field) {
      var key = field.key || field.label;
      var value = field.value == null || field.value === '' ? '-' : field.value;
      return React.createElement('div', {
        key: key,
        className: 'lrdv-field' + (field.wide ? ' lrdv-field--wide' : '')
      },
        React.createElement('div', { className: 'lrdv-field__label' }, field.label),
        React.createElement('div', { className: 'lrdv-field__value' }, value)
      );
    })
  );
}

function lrdvReviewSectionCard(section, opts) {
  opts = opts || {};
  if (!section) return null;
  var tone = opts.tone || 'primary';
  return React.createElement('section', {
    key: section.key,
    className: 'lrdv-section-card lrdv-section-card--' + tone,
    'aria-labelledby': 'lrdv-block-' + section.key
  },
    React.createElement('div', { className: 'lrdv-section-card__head' },
      React.createElement('div', { className: 'lrdv-section-card__titles' },
        React.createElement('h3', {
          id: 'lrdv-block-' + section.key,
          className: 'lrdv-section-card__title'
        }, section.title),
        section.subtitle && React.createElement('p', { className: 'lrdv-section-card__subtitle' }, section.subtitle)
      )
    ),
    React.createElement('div', { className: 'lrdv-section-card__body' },
      lrdvReviewFieldsGrid(section.fields)
    ),
    section.footer ? React.createElement('div', { className: 'lrdv-section-card__footer' }, section.footer) : null
  );
}

function lrdvBuildReviewSummaryItems(props) {
  var record = props.record || {};
  var consentEntity = props.consentEntity != null ? props.consentEntity : record;
  var consentPresent = typeof consentFileIsPresent === 'function' && consentFileIsPresent(consentEntity);
  var supervisorName = lrdvNormalizeText(
    [record.supervisorFirstName, record.supervisorLastName].filter(Boolean).join(' ')
  ) || '-';
  var province = record.province || '-';
  var region = record.region || '-';
  var territory = (province !== '-' || region !== '-')
    ? (province + (region && region !== '-' ? ' / ' + region : ''))
    : '-';

  return [
    { label: 'نام مرکز کارورزی', value: record.orgName || '-', wide: true },
    { label: 'نوع مرکز', value: lrdvOrgTypeLabel(record.orgType) },
    { label: 'استان / منطقه', value: territory },
    { label: 'آدرس', value: lrdvSanitizeAddress(record.orgAddress), wide: true },
    { label: 'مسئول / سرپرست', value: supervisorName },
    { label: 'شماره تماس', value: lrdvDisplay(record.supervisorPhone || record.orgPhone) },
    { label: 'رضایت‌نامه', value: lrdvConsentStatusBadge(consentPresent) },
    { label: 'وضعیت درخواست', value: lrdvRequestStatusBadge(record.status) }
  ];
}

function lrdvBuildStudentContext(props) {
  var record = props.record || {};
  var student = props.student || {};
  return {
    name: student.name || record.studentName || '-',
    school: lrdvResolveSchoolLabel(student, record),
    grade: lrdvDisplay(lrdvPickFirstNonEmpty(student.grade, record.grade)),
    major: lrdvResolveStudentMajorLabel(student, record),
    region: student.studyRegion || record.homeRegion || record.region || '-'
  };
}

function lrdvStudentContextMetaItem(label, value) {
  return React.createElement('div', { className: 'lrdv-student-context__item' },
    React.createElement('span', { className: 'lrdv-student-context__item-label' }, label),
    React.createElement('span', { className: 'lrdv-student-context__item-value' }, value)
  );
}

function LocationRegistrationDetailView(props) {
  var variant = props.variant || 'default';
  var layout = props.layout || 'cards';
  var sections = props.sections || buildLocationRegistrationDetailSections(props);
  var intro = props.intro;

  if (variant === 'review') {
    var summaryItems = lrdvBuildReviewSummaryItems(props);
    var studentCtx = lrdvBuildStudentContext(props);

    return React.createElement('div', { className: 'lrdv-review space-y-3' },
      React.createElement('div', { className: 'lrdv-student-context', role: 'group', 'aria-label': 'اطلاعات هنرجو' },
        React.createElement('div', { className: 'lrdv-student-context__eyebrow' }, 'هنرجو'),
        React.createElement('div', { className: 'lrdv-student-context__name' }, studentCtx.name),
        React.createElement('div', { className: 'lrdv-student-context__meta' },
          lrdvStudentContextMetaItem('مدرسه', studentCtx.school),
          lrdvStudentContextMetaItem('پایه', studentCtx.grade),
          lrdvStudentContextMetaItem('رشته', studentCtx.major),
          lrdvStudentContextMetaItem('منطقه تحصیل', studentCtx.region)
        )
      ),

      React.createElement('section', {
        className: 'lrdv-review-summary',
        'aria-labelledby': 'lrdv-review-summary-title'
      },
        React.createElement('div', { className: 'lrdv-review-summary__head' },
          React.createElement('div', null,
            React.createElement('h2', {
              id: 'lrdv-review-summary-title',
              className: 'lrdv-review-summary__title'
            }, 'خلاصه بررسی'),
            React.createElement('p', { className: 'lrdv-review-summary__hint' },
              'مهم‌ترین اطلاعات برای تصمیم‌گیری سریع'
            )
          )
        ),
        React.createElement('div', { className: 'lrdv-review-summary__grid' },
          summaryItems.map(function (item) {
            return lrdvCompactKv(item.label, item.value, {
              key: item.label,
              wide: !!item.wide
            });
          })
        )
      ),

      React.createElement('div', { className: 'lrdv-review-group' },
        React.createElement('div', { className: 'lrdv-review-group__label' }, 'جزئیات محل کارورزی'),
        React.createElement('div', { className: 'lrdv-review-sections lrdv-review-sections--primary' },
          ['center', 'supervisor', 'address', 'consent'].map(function (key) {
            return lrdvReviewSectionCard(lrdvFindSection(sections, key), { tone: 'primary' });
          })
        )
      ),

      React.createElement('div', { className: 'lrdv-review-group' },
        React.createElement('div', { className: 'lrdv-review-group__label' }, 'اطلاعات تکمیلی'),
        React.createElement('div', { className: 'lrdv-review-sections lrdv-review-sections--secondary' },
          ['student', 'guardian'].map(function (key) {
            return lrdvReviewSectionCard(lrdvFindSection(sections, key), { tone: 'secondary' });
          })
        )
      )
    );
  }

  var renderSection = layout === 'table' ? lrdvSectionTableBlock : lrdvSectionBlock;

  return React.createElement('div', { className: 'space-y-4' },
    intro && React.createElement('div', { className: 'rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-start gap-3' },
      React.createElement('span', { className: 'material-symbols-outlined text-blue-600 text-xl flex-shrink-0' }, intro.icon || 'fact_check'),
      React.createElement('div', null,
        intro.title && React.createElement('div', { className: 'text-sm font-bold text-slate-900' }, intro.title),
        intro.text && React.createElement('p', { className: 'text-xs text-slate-500 mt-1 leading-6' }, intro.text)
      )
    ),
    sections.map(renderSection)
  );
}
