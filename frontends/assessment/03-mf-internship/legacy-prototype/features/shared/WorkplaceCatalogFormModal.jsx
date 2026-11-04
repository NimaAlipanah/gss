// ===================== WORKPLACE CATALOG FORM MODAL =====================
// فرم افزودن/ویرایش مرکز در بانک مراکز — استایل، دراپ‌داون استان و منطقه و اعتبارسنجی محدودیت کاراکتر

function WorkplaceCatalogFormModal(props) {
  var open = !!props.open;
  var mode = props.mode === 'edit' ? 'edit' : 'create';
  var initial = props.initial || {};
  var user = props.user || props.currentUser || null;
  var busy = !!props.busy;
  var onClose = typeof props.onClose === 'function' ? props.onClose : function () {};
  var onSubmit = typeof props.onSubmit === 'function' ? props.onSubmit : function () {};

  function isHqActor() {
    if (!user) return false;
    var notations = [];
    if (user.activeRole) notations.push(String(user.activeRole));
    if (Array.isArray(user.roles)) {
      for (var i = 0; i < user.roles.length; i++) notations.push(String(user.roles[i]));
    }
    return notations.some(function (n) {
      var lower = String(n || '').toLowerCase();
      return (
        lower.indexOf('roles.hq') >= 0 ||
        lower.indexOf('apps.internship.roles.hq') >= 0 ||
        lower.indexOf('app-manager') >= 0
      );
    });
  }

  // محدودیت‌های کاراکتری طبق استانداردهای سامانه
  var LIMITS = {
    name: 120,
    nameMin: 3,
    orgAddress: 300,
    addressMin: 12,
    phone: 11,
    capacityMin: 1,
    capacityMax: 9999,
    supervisorName: 40,
    supervisorNameMin: 2,
    supervisorRole: 60,
    supervisorPhone: 11,
    text: 120,
  };

  var LATIN_LETTER_RE = /[a-zA-Z]/;

  var FALLBACK_PROVINCES = [
    'آذربایجان شرقی',
    'آذربایجان غربی',
    'اردبیل',
    'اصفهان',
    'البرز',
    'ایلام',
    'بوشهر',
    'تهران',
    'چهارمحال و بختیاری',
    'خراسان جنوبی',
    'خراسان رضوی',
    'خراسان شمالی',
    'خوزستان',
    'زنجان',
    'سمنان',
    'سیستان و بلوچستان',
    'فارس',
    'قزوین',
    'قم',
    'کردستان',
    'کرمان',
    'کرمانشاه',
    'کهگیلویه و بویراحمد',
    'گلستان',
    'گیلان',
    'لرستان',
    'مازندران',
    'مرکزی',
    'هرمزگان',
    'همدان',
    'یزد',
  ];

  var ORG_TYPE_OPTIONS =
    typeof ORG_TYPES !== 'undefined' && Array.isArray(ORG_TYPES) && ORG_TYPES.length
      ? ORG_TYPES.map(function (opt) {
          var value = String(opt.value || opt);
          if (value === 'governmental' || value === 'government') value = 'public';
          return { value: value, label: opt.label || opt };
        })
      : [
          { value: 'private', label: 'خصوصی' },
          { value: 'public', label: 'دولتی' },
        ];

  var ACTIVITY_OPTIONS = (
    typeof ACTIVITY_FIELDS !== 'undefined' && Array.isArray(ACTIVITY_FIELDS)
      ? ACTIVITY_FIELDS
      : [
          'فناوری اطلاعات',
          'مهندسی',
          'هنر',
          'صنعت',
          'خدمات',
          'بهداشت',
          'کشاورزی',
          'مالی',
        ]
  ).map(function (item) {
    return typeof item === 'string'
      ? { value: item, label: item }
      : { value: item.value || item, label: item.label || item.value || item };
  });

  var [form, setForm] = React.useState({
    name: '',
    orgType: 'private',
    activityField: '',
    provinceOrgPath: '',
    province: '',
    regionOrgPath: '',
    region: '',
    schoolOrgPath: '',
    school: '',
    address: '',
    phone: '',
    supervisorFirstName: '',
    supervisorLastName: '',
    supervisorRole: '',
    supervisorPhone: '',
    capacityTotal: '1',
  });
  var [errors, setErrors] = React.useState({});

  var [provinceOptions, setProvinceOptions] = React.useState([]);
  var [regionOptions, setRegionOptions] = React.useState([]);
  var [schoolOptions, setSchoolOptions] = React.useState([]);
  var [provinceLoading, setProvinceLoading] = React.useState(false);
  var [regionLoading, setRegionLoading] = React.useState(false);
  var [schoolLoading, setSchoolLoading] = React.useState(false);
  var requireSchoolOnCreate = mode === 'create' && !isHqActor();
  var preferSchoolOnCreate = requireSchoolOnCreate;

  function faDigits(value) {
    if (typeof Formatters !== 'undefined' && Formatters.toPersianDigits) {
      return Formatters.toPersianDigits(String(value));
    }
    return String(value);
  }

  function toEnglishDigits(value) {
    if (typeof Formatters !== 'undefined' && Formatters.toEnglishDigits) {
      return Formatters.toEnglishDigits(String(value == null ? '' : value));
    }
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, function (d) {
        return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
      })
      .replace(/[٠-٩]/g, function (d) {
        return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      });
  }

  function containsLatinLetters(value) {
    return LATIN_LETTER_RE.test(String(value || ''));
  }

  function stripLatinLetters(value) {
    return String(value == null ? '' : value).replace(/[a-zA-Z]/g, '');
  }

  function sanitizePersianTextInput(value, maxLength) {
    var cleaned = stripLatinLetters(value).replace(/[<>]/g, '');
    if (typeof maxLength === 'number') return cleaned.slice(0, maxLength);
    return cleaned;
  }

  function sanitizePersonNameInput(value, maxLength) {
    var cleaned = stripLatinLetters(toEnglishDigits(String(value == null ? '' : value)));
    cleaned = cleaned.replace(/[0-9]/g, '');
    cleaned = cleaned.replace(/[<>]/g, '');
    cleaned = cleaned.replace(/[^\u0600-\u06FF\u200c\s\u0640\-']/g, '');
    if (typeof maxLength === 'number') return cleaned.slice(0, maxLength);
    return cleaned;
  }

  function normalizePhoneInput(value) {
    return toEnglishDigits(value).replace(/\D/g, '').slice(0, LIMITS.phone);
  }

  function normalizeOrgType(raw) {
    var v = String(raw || '').trim().toLowerCase();
    if (v === 'public' || v === 'governmental' || v === 'government' || v === 'دولتی') return 'public';
    return 'private';
  }

  function cleanTerritoryName(raw) {
    return String(raw || '')
      .replace(/^استان\s+/, '')
      .replace(/^اداره\s+کل\s+آموزش\s+و\s+پرورش\s+(استان\s+)?/, '')
      .trim();
  }

  function matchTerritory(list, needleName, needlePath) {
    var items = Array.isArray(list) ? list : [];
    if (!items.length) return null;
    var pathKey = String(needlePath || '').trim();
    if (pathKey) {
      for (var i = 0; i < items.length; i++) {
        if (items[i].path === pathKey || items[i].value === pathKey) return items[i];
      }
    }
    var nameKey = cleanTerritoryName(needleName).toLowerCase();
    if (nameKey) {
      for (var j = 0; j < items.length; j++) {
        var optClean = cleanTerritoryName(items[j].name || items[j].label).toLowerCase();
        if (optClean === nameKey || optClean.indexOf(nameKey) >= 0 || nameKey.indexOf(optClean) >= 0) {
          return items[j];
        }
      }
    }
    return null;
  }

  // بارگذاری اولیه استان‌ها
  React.useEffect(
    function () {
      if (!open) return;
      var cancelled = false;
      setProvinceLoading(true);

      var fallbackList = FALLBACK_PROVINCES.map(function (p) {
        return { value: p, path: p, name: p, label: p };
      });

      if (typeof OrganTerritoryApi !== 'undefined' && typeof OrganTerritoryApi.loadProvinces === 'function') {
        OrganTerritoryApi.loadProvinces()
          .then(function (provinces) {
            if (cancelled) return;
            var mapped =
              Array.isArray(provinces) && provinces.length
                ? provinces.map(function (p) {
                    var n = cleanTerritoryName(p.name || p.label);
                    return {
                      value: p.path || n,
                      path: p.path || n,
                      name: n,
                      label: n,
                    };
                  })
                : fallbackList;
            setProvinceOptions(mapped);
          })
          .catch(function () {
            if (!cancelled) setProvinceOptions(fallbackList);
          })
          .finally(function () {
            if (!cancelled) setProvinceLoading(false);
          });
      } else {
        setProvinceOptions(fallbackList);
        setProvinceLoading(false);
      }

      return function () {
        cancelled = true;
      };
    },
    [open],
  );

  // تنظیم فرم اولیه و تطبیق استان و منطقه
  React.useEffect(
    function () {
      if (!open) return;
      setErrors({});

      var initProvince = String(
        initial.province || (mode === 'create' && user && user.province ? user.province : ''),
      ).trim();
      var initProvincePath = String(
        initial.provinceOrgPath || (mode === 'create' && user && user.provincePath ? user.provincePath : ''),
      ).trim();
      var initRegion = String(
        initial.region || (mode === 'create' && user && user.region ? user.region : ''),
      ).trim();
      var initRegionPath = String(
        initial.regionOrgPath || (mode === 'create' && user && user.regionPath ? user.regionPath : ''),
      ).trim();
      var initSchool = String(initial.school || initial.schoolName || '').trim();
      var initSchoolPath = String(
        initial.schoolOrgPath || initial.school_org_path || '',
      ).trim();

      var matchedProv = matchTerritory(provinceOptions, initProvince, initProvincePath);
      var effectiveProvPath = matchedProv ? matchedProv.path || matchedProv.value : initProvincePath;
      var effectiveProvName = matchedProv ? matchedProv.name : initProvince;

      setForm({
        name: String(initial.name || ''),
        orgType: normalizeOrgType(initial.orgType),
        activityField: String(initial.activityField || ''),
        provinceOrgPath: effectiveProvPath || '',
        province: effectiveProvName || '',
        regionOrgPath: initRegionPath || '',
        region: initRegion || '',
        schoolOrgPath: initSchoolPath || '',
        school: initSchool || '',
        address: String(initial.address || ''),
        phone: normalizePhoneInput(initial.phone || ''),
        supervisorFirstName: String(initial.supervisorFirstName || ''),
        supervisorLastName: String(initial.supervisorLastName || ''),
        supervisorRole: String(initial.supervisorRole || ''),
        supervisorPhone: normalizePhoneInput(initial.supervisorPhone || ''),
        capacityTotal: String(initial.capacityTotal != null ? initial.capacityTotal : '1'),
      });

      // اگر استان مشخص است، مناطق آن را بارگذاری کن
      if (effectiveProvPath) {
        loadRegionsForProvince(effectiveProvPath, initRegion, initRegionPath, initSchool, initSchoolPath);
      } else {
        setRegionOptions([]);
        setSchoolOptions([]);
      }
    },
    [open, mode, initial && initial.id, provinceOptions.length],
  );

  function loadSchoolsForRegion(regPath, initSchoolName, initSchoolPath) {
    if (!regPath) {
      setSchoolOptions([]);
      return;
    }
    if (typeof OrganTerritoryApi === 'undefined' || typeof OrganTerritoryApi.loadSchools !== 'function') {
      setSchoolOptions([]);
      return;
    }
    setSchoolLoading(true);
    OrganTerritoryApi.loadSchools(regPath)
      .then(function (schools) {
        var mapped = (Array.isArray(schools) ? schools : []).map(function (s) {
          var n = String(s.name || s.label || '').trim();
          return {
            value: s.path || n,
            path: s.path || n,
            name: n,
            label: n,
          };
        });
        setSchoolOptions(mapped);
        if (mapped.length === 1 && !String(initSchoolPath || '').trim()) {
          setForm(function (prev) {
            if (prev.schoolOrgPath) return prev;
            return Object.assign({}, prev, {
              schoolOrgPath: mapped[0].path || mapped[0].value,
              school: mapped[0].name,
            });
          });
        } else if (initSchoolName || initSchoolPath) {
          var matchedSchool = matchTerritory(mapped, initSchoolName, initSchoolPath);
          if (matchedSchool) {
            setForm(function (prev) {
              return Object.assign({}, prev, {
                schoolOrgPath: matchedSchool.path || matchedSchool.value,
                school: matchedSchool.name,
              });
            });
          }
        }
      })
      .catch(function () {
        setSchoolOptions([]);
      })
      .finally(function () {
        setSchoolLoading(false);
      });
  }

  function loadRegionsForProvince(provPath, initRegionName, initRegionPath, initSchoolName, initSchoolPath) {
    if (!provPath) {
      setRegionOptions([]);
      setSchoolOptions([]);
      return;
    }
    if (typeof OrganTerritoryApi === 'undefined' || typeof OrganTerritoryApi.loadRegions !== 'function') {
      setRegionOptions([]);
      setSchoolOptions([]);
      return;
    }
    setRegionLoading(true);
    OrganTerritoryApi.loadRegions(provPath)
      .then(function (regions) {
        var mapped = (Array.isArray(regions) ? regions : []).map(function (r) {
          var n = String(r.name || r.label || '').trim();
          return {
            value: r.path || n,
            path: r.path || n,
            name: n,
            label: n,
          };
        });
        setRegionOptions(mapped);

        // تطبیق منطقه در صورت مقدار اولیه
        var matchedReg = null;
        if (initRegionName || initRegionPath) {
          matchedReg = matchTerritory(mapped, initRegionName, initRegionPath);
          if (matchedReg) {
            setForm(function (prev) {
              return Object.assign({}, prev, {
                regionOrgPath: matchedReg.path || matchedReg.value,
                region: matchedReg.name,
              });
            });
          }
        }
        var effectiveRegPath = matchedReg
          ? matchedReg.path || matchedReg.value
          : String(initRegionPath || '').trim();
        if (effectiveRegPath) {
          loadSchoolsForRegion(effectiveRegPath, initSchoolName, initSchoolPath);
        } else {
          setSchoolOptions([]);
        }
      })
      .catch(function () {
        setRegionOptions([]);
        setSchoolOptions([]);
      })
      .finally(function () {
        setRegionLoading(false);
      });
  }

  function handleProvinceChange(value, opt) {
    var selected = opt || matchTerritory(provinceOptions, '', value) || { path: value, name: value, label: value };
    var provPath = selected.path || selected.value || value;
    var provName = selected.name || selected.label || value;

    setForm(function (prev) {
      return Object.assign({}, prev, {
        provinceOrgPath: provPath,
        province: provName,
        regionOrgPath: '',
        region: '',
        schoolOrgPath: '',
        school: '',
      });
    });

    setErrors(function (prev) {
      var next = Object.assign({}, prev);
      delete next.province;
      delete next.region;
      delete next.schoolOrgPath;
      return next;
    });

    loadRegionsForProvince(provPath, '', '', '', '');
  }

  function handleRegionChange(value, opt) {
    var selected = opt || matchTerritory(regionOptions, '', value) || { path: value, name: value, label: value };
    var regPath = selected.path || selected.value || value;
    var regName = selected.name || selected.label || value;

    setForm(function (prev) {
      return Object.assign({}, prev, {
        regionOrgPath: regPath,
        region: regName,
        schoolOrgPath: '',
        school: '',
      });
    });

    setErrors(function (prev) {
      var next = Object.assign({}, prev);
      delete next.region;
      delete next.schoolOrgPath;
      return next;
    });

    loadSchoolsForRegion(regPath, '', '');
  }

  function handleSchoolChange(value, opt) {
    var selected = opt || matchTerritory(schoolOptions, '', value) || { path: value, name: value, label: value };
    var schoolPath = selected.path || selected.value || value;
    var schoolName = selected.name || selected.label || value;

    setForm(function (prev) {
      return Object.assign({}, prev, {
        schoolOrgPath: schoolPath,
        school: schoolName,
      });
    });

    setErrors(function (prev) {
      var next = Object.assign({}, prev);
      delete next.schoolOrgPath;
      return next;
    });
  }

  function setField(key, value) {
    setForm(function (prev) {
      var next = Object.assign({}, prev);
      next[key] = value;
      return next;
    });
    setErrors(function (prev) {
      if (!prev[key]) return prev;
      var next = Object.assign({}, prev);
      delete next[key];
      return next;
    });
  }

  function collectValidationErrors() {
    var next = {};
    var name = sanitizePersianTextInput(form.name, LIMITS.name).trim();
    var province = String(form.province || '').trim();
    var region = String(form.region || '').trim();
    var regionPath = String(form.regionOrgPath || '').trim();
    var schoolPath = String(form.schoolOrgPath || '').trim();
    var address = sanitizePersianTextInput(form.address, LIMITS.orgAddress).trim();
    var phone = normalizePhoneInput(form.phone);
    var supervisorFirstName = sanitizePersonNameInput(form.supervisorFirstName, LIMITS.supervisorName).trim();
    var supervisorLastName = sanitizePersonNameInput(form.supervisorLastName, LIMITS.supervisorName).trim();
    var supervisorRole = sanitizePersianTextInput(form.supervisorRole, LIMITS.supervisorRole).trim();
    var supervisorPhone = normalizePhoneInput(form.supervisorPhone);
    var capacityRaw = toEnglishDigits(form.capacityTotal).replace(/\D/g, '');
    var capacity = Number(capacityRaw);

    if (!form.orgType) {
      next.orgType = 'نوع مرکز الزامی است.';
    }

    if (!name) {
      next.name = 'نام مرکز الزامی است.';
    } else if (containsLatinLetters(name)) {
      next.name = 'نام مرکز نباید شامل حروف انگلیسی باشد.';
    } else if (name.length < LIMITS.nameMin) {
      next.name = 'نام مرکز باید حداقل ' + faDigits(LIMITS.nameMin) + ' کاراکتر باشد.';
    } else if (name.length > LIMITS.name) {
      next.name = 'نام مرکز حداکثر می‌تواند ' + faDigits(LIMITS.name) + ' کاراکتر باشد.';
    }

    if (!String(form.activityField || '').trim()) {
      next.activityField = 'زمینه کاری مرکز الزامی است.';
    }

    if (!phone) {
      next.phone = 'شماره تماس مرکز الزامی است.';
    } else if (!/^0\d{10}$/.test(phone)) {
      next.phone = 'شماره تماس باید ۱۱ رقم و با ۰ شروع شود (مانند ۰۲۱... یا ۰۹...).';
    }

    if (!province) {
      next.province = 'انتخاب استان الزامی است.';
    }

    if (!region) {
      next.region = 'انتخاب منطقه الزامی است.';
    }

    if (requireSchoolOnCreate) {
      if (!regionPath) {
        next.region =
          next.region || 'منطقه را از فهرست انتخاب کنید تا مدارس همان منطقه بارگذاری شوند.';
        next.schoolOrgPath = 'ابتدا منطقه را از فهرست انتخاب کنید، سپس مدرسه را مشخص کنید.';
      } else if (!schoolPath) {
        if (schoolLoading) {
          next.schoolOrgPath = 'لطفاً صبر کنید تا فهرست مدارس بارگذاری شود.';
        } else if (!schoolOptions.length) {
          next.schoolOrgPath =
            'برای این منطقه مدرسه‌ای یافت نشد؛ منطقه دیگری را امتحان کنید.';
        } else {
          next.schoolOrgPath = 'انتخاب مدرسه برای ثبت مرکز الزامی است.';
        }
      }
    }

    if (!address) {
      next.address = 'آدرس کامل مرکز الزامی است.';
    } else if (containsLatinLetters(address)) {
      next.address = 'آدرس نباید شامل حروف انگلیسی باشد.';
    } else if (address.length < LIMITS.addressMin) {
      next.address =
        'آدرس باید حداقل ' +
        faDigits(LIMITS.addressMin) +
        ' کاراکتر باشد (شامل خیابان، پلاک یا مشخصات دقیق محل).';
    } else if (address.length > LIMITS.orgAddress) {
      next.address = 'آدرس حداکثر می‌تواند ' + faDigits(LIMITS.orgAddress) + ' کاراکتر باشد.';
    }

    if (!capacityRaw || !Number.isFinite(capacity) || capacity < LIMITS.capacityMin) {
      next.capacityTotal = 'ظرفیت باید حداقل ' + faDigits(LIMITS.capacityMin) + ' نفر باشد.';
    } else if (capacity > LIMITS.capacityMax) {
      next.capacityTotal = 'ظرفیت نمی‌تواند بیش از ' + faDigits(LIMITS.capacityMax) + ' نفر باشد.';
    }

    if (!supervisorFirstName) {
      next.supervisorFirstName = 'نام مسئول محل الزامی است.';
    } else if (containsLatinLetters(form.supervisorFirstName)) {
      next.supervisorFirstName = 'نام مسئول محل نباید شامل حروف انگلیسی باشد.';
    } else if (/[0-9۰-۹٠-٩]/.test(String(form.supervisorFirstName || ''))) {
      next.supervisorFirstName = 'نام مسئول محل فقط باید شامل حروف فارسی باشد.';
    } else if (supervisorFirstName.length < LIMITS.supervisorNameMin) {
      next.supervisorFirstName =
        'نام مسئول محل باید حداقل ' + faDigits(LIMITS.supervisorNameMin) + ' کاراکتر باشد.';
    } else if (supervisorFirstName.length > LIMITS.supervisorName) {
      next.supervisorFirstName =
        'نام مسئول محل حداکثر می‌تواند ' + faDigits(LIMITS.supervisorName) + ' کاراکتر باشد.';
    }

    if (!supervisorLastName) {
      next.supervisorLastName = 'نام خانوادگی مسئول محل الزامی است.';
    } else if (containsLatinLetters(form.supervisorLastName)) {
      next.supervisorLastName = 'نام خانوادگی مسئول محل نباید شامل حروف انگلیسی باشد.';
    } else if (/[0-9۰-۹٠-٩]/.test(String(form.supervisorLastName || ''))) {
      next.supervisorLastName = 'نام خانوادگی مسئول محل فقط باید شامل حروف فارسی باشد.';
    } else if (supervisorLastName.length < LIMITS.supervisorNameMin) {
      next.supervisorLastName =
        'نام خانوادگی مسئول محل باید حداقل ' + faDigits(LIMITS.supervisorNameMin) + ' کاراکتر باشد.';
    } else if (supervisorLastName.length > LIMITS.supervisorName) {
      next.supervisorLastName =
        'نام خانوادگی مسئول محل حداکثر می‌تواند ' + faDigits(LIMITS.supervisorName) + ' کاراکتر باشد.';
    }

    if (supervisorRole && containsLatinLetters(supervisorRole)) {
      next.supervisorRole = 'سمت مسئول نباید شامل حروف انگلیسی باشد.';
    } else if (supervisorRole && supervisorRole.length > LIMITS.supervisorRole) {
      next.supervisorRole =
        'سمت مسئول حداکثر می‌تواند ' + faDigits(LIMITS.supervisorRole) + ' کاراکتر باشد.';
    }

    if (!supervisorPhone) {
      next.supervisorPhone = 'شماره تماس مسئول محل الزامی است.';
    } else if (!/^0\d{10}$/.test(supervisorPhone)) {
      next.supervisorPhone = 'شماره تماس مسئول محل باید ۱۱ رقم و با ۰ شروع شود (مانند ۰۹...).';
    }

    return next;
  }

  function handleSubmit() {
    var next = collectValidationErrors();
    setErrors(next);
    if (Object.keys(next).length) {
      var firstMsg =
        next.schoolOrgPath ||
        next.region ||
        next.province ||
        next.name ||
        next.address ||
        next.phone ||
        next.supervisorFirstName ||
        next.supervisorLastName ||
        next.supervisorPhone ||
        'لطفاً فیلدهای الزامی فرم را کامل و اصلاح کنید.';
      if (typeof Toast !== 'undefined' && Toast.error) {
        Toast.error(firstMsg);
      } else if (typeof Actions !== 'undefined' && Actions.showToast) {
        Actions.showToast(firstMsg, 'error');
      }
      try {
        var errEl = document.querySelector('.text-red-600');
        if (errEl && typeof errEl.scrollIntoView === 'function') {
          errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch (e) {}
      return;
    }

    var capacityVal = Math.trunc(Number(toEnglishDigits(form.capacityTotal).replace(/\D/g, '')) || 1);
    if (capacityVal < LIMITS.capacityMin) capacityVal = LIMITS.capacityMin;
    if (capacityVal > LIMITS.capacityMax) capacityVal = LIMITS.capacityMax;

    var schoolPath = String(form.schoolOrgPath || '').trim();
    if (!schoolPath && schoolOptions.length === 1) {
      schoolPath = String(schoolOptions[0].path || schoolOptions[0].value || '').trim();
    }
    if (requireSchoolOnCreate && !schoolPath) {
      var missingSchoolMsg = 'انتخاب مدرسه برای ثبت مرکز الزامی است.';
      setErrors({ schoolOrgPath: missingSchoolMsg });
      if (typeof Toast !== 'undefined' && Toast.error) Toast.error(missingSchoolMsg);
      return;
    }

    onSubmit({
      name: sanitizePersianTextInput(form.name, LIMITS.name).trim(),
      orgType: normalizeOrgType(form.orgType),
      activityField: String(form.activityField || '').trim(),
      province: sanitizePersianTextInput(form.province, LIMITS.text).trim(),
      region: sanitizePersianTextInput(form.region, LIMITS.text).trim(),
      schoolOrgPath: schoolPath,
      address: sanitizePersianTextInput(form.address, LIMITS.orgAddress).trim(),
      phone: normalizePhoneInput(form.phone),
      supervisorFirstName: sanitizePersonNameInput(form.supervisorFirstName, LIMITS.supervisorName).trim(),
      supervisorLastName: sanitizePersonNameInput(form.supervisorLastName, LIMITS.supervisorName).trim(),
      supervisorRole: sanitizePersianTextInput(form.supervisorRole, LIMITS.supervisorRole).trim(),
      supervisorPhone: normalizePhoneInput(form.supervisorPhone),
      capacityTotal: capacityVal,
    });
  }

  if (!open || typeof Modal !== 'function') return null;

  function renderSection(title, subtitle, children) {
    return React.createElement(
      'section',
      {
        className:
          'space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 shadow-sm',
      },
      React.createElement(
        'div',
        { className: 'space-y-1' },
        React.createElement('h3', { className: 'text-sm font-bold text-slate-900' }, title),
        subtitle
          ? React.createElement(
              'p',
              { className: 'text-xs leading-6 text-slate-500' },
              subtitle,
            )
          : null,
      ),
      children,
    );
  }

  return React.createElement(
    Modal,
    {
      open: true,
      onClose: busy ? function () {} : onClose,
      title: mode === 'edit' ? 'ویرایش مرکز' : 'افزودن مرکز به بانک',
      size: 'lg',
      footer: React.createElement(
        React.Fragment,
        null,
        React.createElement(
          Btn,
          { variant: 'secondary', disabled: busy, onClick: onClose },
          'انصراف',
        ),
        React.createElement(
          Btn,
          { icon: mode === 'edit' ? 'save' : 'add', disabled: busy, onClick: handleSubmit },
          busy ? '…' : mode === 'edit' ? 'ذخیره تغییرات' : 'ثبت مرکز',
        ),
      ),
    },
    React.createElement(
      'div',
      { className: 'space-y-5' },
      React.createElement(
        'p',
        { className: 'text-sm leading-7 text-slate-600' },
        mode === 'edit'
          ? 'مشخصات مرکز را اصلاح کنید. فیلدهای ستاره‌دار الزامی هستند.'
          : requireSchoolOnCreate
            ? 'مشخصات مرکز را وارد کنید. انتخاب استان، منطقه و مدرسه الزامی است؛ بدون مدرسه ثبت انجام نمی‌شود.'
            : 'مشخصات مرکز، نشانی و مسئول محل را وارد کنید؛ پس از ثبت، مرکز در بانک مدارس قلمرو شما نمایش داده می‌شود.',
      ),
      requireSchoolOnCreate && errors.schoolOrgPath
        ? React.createElement(
            'div',
            {
              className:
                'rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900',
            },
            errors.schoolOrgPath,
          )
        : null,

      renderSection(
        'مشخصات مرکز',
        'نام، نوع ارگان، زمینه کاری، تماس و ظرفیت پذیرش مرکز را تکمیل کنید.',
        React.createElement(
          React.Fragment,
          null,
          React.createElement(Select, {
            label: 'نوع مرکز / ارگان',
            name: 'orgType',
            value: form.orgType,
            onChange: function (v) {
              setField('orgType', normalizeOrgType(v));
            },
            options: ORG_TYPE_OPTIONS,
            required: true,
            disabled: busy,
            error: errors.orgType,
          }),
          React.createElement(
            'div',
            { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' },
            React.createElement(
              'div',
              { className: 'space-y-1' },
              React.createElement(Input, {
                label: 'نام مرکز / محل کارورزی',
                name: 'name',
                value: form.name,
                onChange: function (v) {
                  setField('name', sanitizePersianTextInput(v, LIMITS.name));
                },
                placeholder: 'مثال: شرکت آتیه‌پردازان نوین',
                required: true,
                disabled: busy,
                error: errors.name,
                maxLength: LIMITS.name,
              }),
              !errors.name
                ? React.createElement(
                    'div',
                    { className: 'flex justify-between items-center text-[11px] text-slate-400 px-1' },
                    React.createElement('span', null, 'حداقل ' + faDigits(LIMITS.nameMin) + ' کاراکتر'),
                    React.createElement(
                      'span',
                      { className: 'tabular-nums' },
                      faDigits(form.name.length) + '/' + faDigits(LIMITS.name),
                    ),
                  )
                : null,
            ),
            React.createElement(Select, {
              label: 'زمینه کاری',
              name: 'activityField',
              value: form.activityField,
              onChange: function (v) {
                setField('activityField', v);
              },
              options: ACTIVITY_OPTIONS,
              placeholder: 'زمینه کاری را انتخاب کنید',
              required: true,
              disabled: busy,
              error: errors.activityField,
            }),
          ),
          React.createElement(
            'div',
            { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' },
            React.createElement(
              'div',
              { className: 'space-y-1' },
              React.createElement(Input, {
                label: 'شماره تماس مرکز',
                name: 'phone',
                type: 'tel',
                value: form.phone,
                onChange: function (v) {
                  setField('phone', normalizePhoneInput(v));
                },
                placeholder: '۰۲۱… یا ۰۹…',
                required: true,
                disabled: busy,
                error: errors.phone,
                maxLength: LIMITS.phone,
                persianDigits: true,
              }),
              !errors.phone
                ? React.createElement(
                    'p',
                    { className: 'text-[11px] text-slate-400 px-1' },
                    '۱۱ رقم با صفر (مثال: ۰۲۱۸۸۸۸۸۸۸۸ یا ۰۹۱۲۳۴۵۶۷۸۹)',
                  )
                : null,
            ),
            React.createElement(
              'div',
              { className: 'space-y-1' },
              React.createElement(Input, {
                label: 'ظرفیت پذیرش (نفر)',
                name: 'capacityTotal',
                type: 'text',
                inputMode: 'numeric',
                value: form.capacityTotal,
                onChange: function (v) {
                  var clean = toEnglishDigits(v).replace(/\D/g, '').slice(0, 4);
                  setField('capacityTotal', clean);
                },
                placeholder: '۱',
                required: true,
                disabled: busy,
                error: errors.capacityTotal,
                maxLength: 4,
                persianDigits: true,
              }),
              !errors.capacityTotal
                ? React.createElement(
                    'p',
                    { className: 'text-[11px] text-slate-400 px-1' },
                    'بین ' + faDigits(LIMITS.capacityMin) + ' تا ' + faDigits(LIMITS.capacityMax) + ' نفر',
                  )
                : null,
            ),
          ),
        ),
      ),

      renderSection(
        'نشانی مرکز',
        requireSchoolOnCreate
          ? 'استان، منطقه و مدرسه را انتخاب کنید؛ مسیر مدرسه برای ثبت مرکز الزامی است.'
          : 'استان و منطقه را از دراپ‌داون انتخاب کرده و نشانی دقیق محل کارورزی را وارد کنید.',
        React.createElement(
          React.Fragment,
          null,
          React.createElement(
            'div',
            { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' },
            React.createElement(SearchableSelect, {
              label: 'استان',
              name: 'province',
              value: form.provinceOrgPath || form.province,
              onChange: handleProvinceChange,
              options: provinceOptions,
              placeholder: provinceLoading ? 'در حال دریافت استان‌ها…' : 'استان را انتخاب کنید',
              required: true,
              loading: provinceLoading,
              disabled: busy || provinceLoading,
              error: errors.province,
            }),
            regionOptions.length > 0 || regionLoading || !form.province
              ? React.createElement(SearchableSelect, {
                  label: 'منطقه',
                  name: 'region',
                  value: form.regionOrgPath || form.region,
                  onChange: handleRegionChange,
                  options: regionOptions,
                  placeholder: !form.province
                    ? 'ابتدا استان را انتخاب کنید'
                    : regionLoading
                      ? 'در حال دریافت مناطق…'
                      : 'منطقه را انتخاب کنید',
                  required: true,
                  loading: regionLoading,
                  disabled: busy || !form.province || regionLoading,
                  error: errors.region,
                })
              : React.createElement(Input, {
                  label: 'منطقه',
                  name: 'region',
                  value: form.region,
                  onChange: function (v) {
                    setField('region', sanitizePersianTextInput(v, LIMITS.text));
                  },
                  placeholder: 'نام یا شماره منطقه (مثال: منطقه ۲)',
                  required: true,
                  disabled: busy,
                  error: errors.region,
                  maxLength: LIMITS.text,
                }),
          ),
          mode === 'create'
            ? React.createElement(SearchableSelect, {
                label: 'مدرسه / هنرستان',
                name: 'schoolOrgPath',
                value: form.schoolOrgPath || form.school,
                onChange: handleSchoolChange,
                options: schoolOptions,
                placeholder: !form.regionOrgPath
                  ? 'ابتدا منطقه را انتخاب کنید'
                  : schoolLoading
                    ? 'در حال دریافت مدارس…'
                    : schoolOptions.length
                      ? 'مدرسه را انتخاب کنید'
                      : 'مدرسه‌ای برای این منطقه یافت نشد',
                required: preferSchoolOnCreate,
                loading: schoolLoading,
                disabled: busy || !form.regionOrgPath || schoolLoading,
                error: errors.schoolOrgPath,
              })
            : null,
          React.createElement(
            'div',
            { className: 'space-y-1' },
            React.createElement(Textarea, {
              label: 'آدرس کامل مرکز کارورزی',
              name: 'address',
              value: form.address,
              onChange: function (v) {
                setField('address', sanitizePersianTextInput(v, LIMITS.orgAddress));
              },
              placeholder: 'خیابان، کوچه، پلاک و طبقه یا نشانی دقیق مرکز کارورزی…',
              required: true,
              disabled: busy,
              error: errors.address,
              maxLength: LIMITS.orgAddress,
              rows: 3,
            }),
            !errors.address
              ? React.createElement(
                  'p',
                  { className: 'text-[11px] text-slate-400 px-1' },
                  'حداقل ' + faDigits(LIMITS.addressMin) + ' و حداکثر ' + faDigits(LIMITS.orgAddress) + ' کاراکتر',
                )
              : null,
          ),
        ),
      ),

      renderSection(
        'مسئول محل',
        'اطلاعات فرد مسئول در محل کارورزی (سرپرست یا مسئول کارگاه) را وارد کنید.',
        React.createElement(
          'div',
          { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' },
          React.createElement(
            'div',
            { className: 'space-y-1' },
            React.createElement(Input, {
              label: 'نام',
              name: 'supervisorFirstName',
              value: form.supervisorFirstName,
              onChange: function (v) {
                setField('supervisorFirstName', sanitizePersonNameInput(v, LIMITS.supervisorName));
              },
              placeholder: 'نام مسئول محل',
              required: true,
              disabled: busy,
              error: errors.supervisorFirstName,
              maxLength: LIMITS.supervisorName,
            }),
            !errors.supervisorFirstName
              ? React.createElement(
                  'p',
                  { className: 'text-[11px] text-slate-400 px-1' },
                  'حداقل ' + faDigits(LIMITS.supervisorNameMin) + ' کاراکتر (فقط حروف فارسی)',
                )
              : null,
          ),
          React.createElement(
            'div',
            { className: 'space-y-1' },
            React.createElement(Input, {
              label: 'نام خانوادگی',
              name: 'supervisorLastName',
              value: form.supervisorLastName,
              onChange: function (v) {
                setField('supervisorLastName', sanitizePersonNameInput(v, LIMITS.supervisorName));
              },
              placeholder: 'نام خانوادگی مسئول محل',
              required: true,
              disabled: busy,
              error: errors.supervisorLastName,
              maxLength: LIMITS.supervisorName,
            }),
            !errors.supervisorLastName
              ? React.createElement(
                  'p',
                  { className: 'text-[11px] text-slate-400 px-1' },
                  'حداقل ' + faDigits(LIMITS.supervisorNameMin) + ' کاراکتر (فقط حروف فارسی)',
                )
              : null,
          ),
          React.createElement(
            'div',
            { className: 'space-y-1' },
            React.createElement(Input, {
              label: 'سمت / عنوان شغلی (اختیاری)',
              name: 'supervisorRole',
              value: form.supervisorRole,
              onChange: function (v) {
                setField('supervisorRole', sanitizePersianTextInput(v, LIMITS.supervisorRole));
              },
              placeholder: 'مثلاً سرپرست کارگاه یا کارشناس فنی',
              disabled: busy,
              error: errors.supervisorRole,
              maxLength: LIMITS.supervisorRole,
            }),
            !errors.supervisorRole
              ? React.createElement(
                  'p',
                  { className: 'text-[11px] text-slate-400 px-1' },
                  'حداکثر ' + faDigits(LIMITS.supervisorRole) + ' کاراکتر',
                )
              : null,
          ),
          React.createElement(
            'div',
            { className: 'space-y-1' },
            React.createElement(Input, {
              label: 'شماره تماس مسئول محل',
              name: 'supervisorPhone',
              type: 'tel',
              value: form.supervisorPhone,
              onChange: function (v) {
                setField('supervisorPhone', normalizePhoneInput(v));
              },
              placeholder: '۰۹…',
              required: true,
              disabled: busy,
              error: errors.supervisorPhone,
              maxLength: LIMITS.supervisorPhone,
              persianDigits: true,
            }),
            !errors.supervisorPhone
              ? React.createElement(
                  'p',
                  { className: 'text-[11px] text-slate-400 px-1' },
                  '۱۱ رقم با صفر (مثال: ۰۹۱۲۳۴۵۶۷۸۹)',
                )
              : null,
          ),
        ),
      ),
    ),
  );
}
