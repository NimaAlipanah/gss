const STATUS_LABELS = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال شده',
  approved: 'تأیید شده',
  rejected: 'رد شده',
  returned: 'بازگشت جهت اصلاح',
  in_progress: 'در حال اجرا',
  completed: 'تکمیل شده',
  certified: 'گواهی صادر شد',
  pending: 'در انتظار'
};
const STATUS_COLORS = {
  draft: 'bg-gray-100 text-gray-600',
  submitted: 'bg-blue-100 text-blue-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  returned: 'bg-orange-100 text-orange-700',
  in_progress: 'bg-purple-100 text-purple-700',
  completed: 'bg-teal-100 text-teal-700',
  certified: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-yellow-100 text-yellow-700'
};
const NON_TECHNICAL_LABELS = {
  above_expected: 'بالاتر از انتظار',
  as_expected: 'مطابق انتظار',
  below_expected: 'پایین‌تر از انتظار',
  failed: 'ناموفق'
};
const PROVINCES = [
  'تهران', 'البرز'
];
const MAJORS = [
  'کامپیوتر', 'الکترونیک', 'برق', 'مکانیک', 'معماری',
  'گرافیک', 'حسابداری', 'آشپزی', 'تاسیسات', 'صنایع چوب'
];
const MAJOR_BRANCHES = [
  { value: 'industry', label: 'صنعت' },
  { value: 'art', label: 'هنر' },
  { value: 'services', label: 'خدمات' },
  { value: 'agriculture', label: 'کشاورزی' }
];
const MAJOR_BRANCH_LABEL_BY_VALUE = MAJOR_BRANCHES.reduce(function (map, item) {
  map[item.value] = item.label;
  return map;
}, {});
const MAJORS_BY_BRANCH = {
  industry: [MAJORS[0], MAJORS[1], MAJORS[2], MAJORS[3], MAJORS[4], MAJORS[8], MAJORS[9]],
  art: [MAJORS[5]],
  services: [MAJORS[6]],
  agriculture: [MAJORS[7]]
};
const MAJOR_TO_BRANCH = Object.keys(MAJORS_BY_BRANCH).reduce(function (map, branchKey) {
  (MAJORS_BY_BRANCH[branchKey] || []).forEach(function (major) {
    map[major] = branchKey;
  });
  return map;
}, {});

const ORG_TYPES = [
  { value: 'governmental', label: 'دولتی' },
  { value: 'private', label: 'خصوصی' }
];
const ACTIVITY_FIELDS = [
  'فناوری اطلاعات', 'مهندسی', 'هنر', 'صنعت',
  'خدمات', 'بهداشت', 'کشاورزی', 'مالی'
];
const PERIOD_TYPES = [
  { value: 'during_year', label: 'ضمن سال' },
  { value: 'summer', label: 'تابستان' }
];
const APPROVAL_STATUSES = {
  PENDING: 'pending',
  VIEWED: 'viewed',
  WAITING: 'waiting',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  RETURNED: 'returned',
  RECALLED: 'recalled',
  CANCELLED: 'cancelled'
};
const APPROVAL_STATUS_LABELS = {
  pending: 'در انتظار بررسی',
  viewed: 'مشاهده شده',
  waiting: 'در صف',
  approved: 'تایید شده',
  rejected: 'رد شده',
  returned: 'بازگشت جهت اصلاح',
  recalled: 'بازگردانی شده',
  cancelled: 'لغو شده',
  in_progress: 'در جریان'
};
const APPROVAL_STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-700',
  viewed: 'bg-blue-100 text-blue-700',
  waiting: 'bg-gray-100 text-gray-500',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  returned: 'bg-orange-100 text-orange-700',
  recalled: 'bg-purple-100 text-purple-700',
  cancelled: 'bg-gray-100 text-gray-600',
  in_progress: 'bg-blue-100 text-blue-700'
};
const WORKFLOW_TYPES = {
  GUEST_REQUEST: 'guest_request',
  TIMING_PERMISSION: 'timing_permission',
  CERTIFICATE: 'certificate',
  COURSE: 'course'
};
const SLA_HOURS = {
  guest_request: 48,
  timing_permission: 24,
  certificate: 48,
  course: 48
};
const LOCATION_SCOPES = [
  { value: 'inside_school', label: 'داخل هنرستان' },
  { value: 'outside_school', label: 'خارج هنرستان' }
];
const GUEST_ROUTE_TYPES = [
  { value: 'intra_province', label: 'داخل استان' },
  { value: 'inter_province', label: 'خارج استان' }
];
const GUEST_DURATIONS = [
  { value: '1_month', label: 'یک ماه' },
  { value: '2_months', label: 'دو ماه' },
  { value: '3_months', label: 'سه ماه' },
  { value: 'full_semester', label: 'تمام نیمسال' }
];
const SURVEY_QUESTIONS = [
  {
    key: 'q1',
    label: 'تعداد بازدید مربی ناظر در هفته',
    options: [
      { value: '1_per_week', label: 'یک بار' },
      { value: '2_per_week', label: 'دو بار' },
      { value: '3_per_week', label: 'سه بار' },
      { value: 'not_done', label: 'انجام نشده' }
    ]
  },
  {
    key: 'q2',
    label: 'کیفیت تجهیزات محل کارآموزی',
    options: [
      { value: 'excellent', label: 'عالی' },
      { value: 'good', label: 'خوب' },
      { value: 'average', label: 'متوسط' },
      { value: 'poor', label: 'ضعیف' }
    ]
  },
  {
    key: 'q3',
    label: 'شایستگی سرپرست کارگاه',
    options: [
      { value: 'excellent', label: 'عالی' },
      { value: 'good', label: 'خوب' },
      { value: 'average', label: 'متوسط' },
      { value: 'poor', label: 'ضعیف' }
    ]
  },
  {
    key: 'q4',
    label: 'رفتار محل کارآموزی با هنرجو',
    options: [
      { value: 'excellent', label: 'عالی' },
      { value: 'good', label: 'خوب' },
      { value: 'average', label: 'متوسط' },
      { value: 'poor', label: 'ضعیف' }
    ]
  },
  {
    key: 'q5',
    label: 'آموزش‌های عملی ارائه‌شده',
    options: [
      { value: 'excellent', label: 'عالی' },
      { value: 'good', label: 'خوب' },
      { value: 'average', label: 'متوسط' },
      { value: 'poor', label: 'ضعیف' }
    ]
  },
  {
    key: 'q6',
    label: 'ارتباط کار با رشته تحصیلی',
    options: [
      { value: 'excellent', label: 'عالی' },
      { value: 'good', label: 'خوب' },
      { value: 'average', label: 'متوسط' },
      { value: 'poor', label: 'ضعیف' }
    ]
  },
  {
    key: 'q7',
    label: 'میزان مهارت‌های جدید کسب‌شده',
    options: [
      { value: 'excellent', label: 'عالی' },
      { value: 'good', label: 'خوب' },
      { value: 'average', label: 'متوسط' },
      { value: 'poor', label: 'ضعیف' }
    ]
  }
];
        
// New: Add course code and major code to constants
const COURSE_CODES = {
  'کامپیوتر': 'CS101',
  'الکترونیک': 'EE203',
  'برق': 'EE105',
  'مکانیک': 'ME302',
  'معماری': 'AR401',
  'گرافیک': 'GR504',
  'حسابداری': 'AC607',
  'آشپزی': 'CO702',
  'تاسیسات': 'HVAC801',
  'صنایع چوب': 'W090'
};

