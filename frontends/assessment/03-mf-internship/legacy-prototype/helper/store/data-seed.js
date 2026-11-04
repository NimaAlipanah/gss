// ===================== SEED DATA =====================
// Default data for development and testing
// Global scope - no imports

// ─── Organization path constants ───────────────────────────────────────────
// IR2O2            = ستاد مرکزی (HQ)
// IR2O2O8          = استان تهران
// IR2O2O8O3        = تهران - منطقه ۱
// IR2O2O8Oh        = تهران - منطقه ۲
// IR2O2O8Oc        = تهران - منطقه ۳
// IR2O2O8O3O1      = هنرستان شهید رجایی
// IR2O2O8OhO1      = هنرستان آزادی
// IR2O2O8OcO1      = هنرستان سپهر
// IR2O2O32         = استان البرز
// IR2O2O32O1       = البرز - منطقه ۱
// IR2O2O32O2       = البرز - منطقه ۲
// IR2O2O32O1O1     = هنرستان کرج
// IR2O2O32O2O1     = هنرستان البرز
// IR2O2O4          = استان خراسان رضوی
// IR2O2O4O1        = خراسان رضوی - منطقه ۱
// IR2O2O4O1O1      = هنرستان کوشش
// IR2O2O13         = استان فارس
// IR2O2O13O2       = فارس - منطقه ۲
// IR2O2O13O2O1     = هنرستان شهید بهشتی

const SEED_PROVINCES = [
  { path: 'IR2O2O8',  name: 'اداره کل آموزش و پرورش شهر تهران',       displayName: 'تهران' },
  { path: 'IR2O2O32', name: 'اداره کل آموزش و پرورش استان البرز',       displayName: 'البرز' },
  { path: 'IR2O2O4',  name: 'اداره کل آموزش و پرورش استان خراسان رضوی', displayName: 'خراسان رضوی' },
  { path: 'IR2O2O13', name: 'اداره کل آموزش و پرورش استان فارس',        displayName: 'فارس' },
];

const SEED_REGIONS = [
  { path: 'IR2O2O8O3',   name: 'اداره آموزش و پرورش منطقه ۱ تهران',   displayName: 'منطقه 1', provincePath: 'IR2O2O8' },
  { path: 'IR2O2O8Oh',   name: 'اداره آموزش و پرورش منطقه ۲ تهران',   displayName: 'منطقه 2', provincePath: 'IR2O2O8' },
  { path: 'IR2O2O8Oc',   name: 'اداره آموزش و پرورش منطقه ۳ تهران',   displayName: 'منطقه 3', provincePath: 'IR2O2O8' },
  { path: 'IR2O2O32O1',  name: 'اداره آموزش و پرورش منطقه ۱ کرج',    displayName: 'منطقه 1', provincePath: 'IR2O2O32' },
  { path: 'IR2O2O32O2',  name: 'اداره آموزش و پرورش منطقه ۲ کرج',    displayName: 'منطقه 2', provincePath: 'IR2O2O32' },
  { path: 'IR2O2O4O1',   name: 'اداره آموزش و پرورش منطقه ۱ مشهد',   displayName: 'منطقه 1', provincePath: 'IR2O2O4' },
  { path: 'IR2O2O13O2',  name: 'اداره آموزش و پرورش منطقه ۲ شیراز',  displayName: 'منطقه 2', provincePath: 'IR2O2O13' },
];

const SEED_USERS = [
  // ─── تهران / منطقه ۱ ───
  {
    id: 'u1',
    role: ROLES.STUDENT,
    name: 'علی محمدی',
    nationalId: '0010000001',
    studentCode: 'STU001',
    school: 'هنرستان شهید رجایی',
    province: 'تهران', region: 'منطقه 1',
    provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3O1',
    grade: 2,
    major: 'کامپیوتر',
    course: 'during_year',
    courseHours: 280,
    hasInternshipCourseSelection: true,
    password: '1234',
    parentName: 'حسین محمدی',
    parentPhone: '09121000001'
  },
  {
    id: 'u2',
    role: ROLES.STUDENT,
    name: 'فاطمه احمدی',
    nationalId: '0010000002',
    studentCode: 'STU002',
    school: 'هنرستان شهید رجایی',
    province: 'تهران', region: 'منطقه 1',
    provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3O1',
    grade: 3,
    major: 'برق',
    course: 'during_year',
    courseHours: 280,
    hasInternshipCourseSelection: true,
    password: '1234',
    parentName: 'محمد احمدی',
    parentPhone: '09122000002'
  },
  {
    id: 'u3',
    role: ROLES.STUDENT,
    name: 'رضا کریمی',
    nationalId: '0010000003',
    studentCode: 'STU003',
    school: 'هنرستان شهید رجایی',
    province: 'تهران', region: 'منطقه 1',
    provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3O1',
    grade: 2,
    major: 'مکانیک',
    course: 'during_year',
    courseHours: 280,
    hasInternshipCourseSelection: true,
    password: '1234',
    parentName: 'کریم کریمی',
    parentPhone: '09123000003'
  },
  { id: 'u4',  role: ROLES.MANAGER,         name: 'مدیر رجایی',            nationalId: '0010000004', school: 'هنرستان شهید رجایی', province: 'تهران', region: 'منطقه 1', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3O1', password: '1234' },
  { id: 'u5',  role: ROLES.SUPERVISOR,      name: 'استاد رجایی',           nationalId: '0010000005', school: 'هنرستان شهید رجایی', province: 'تهران', region: 'منطقه 1', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3O1', password: '1234' },
  { id: 'u6',  role: ROLES.WORKSHOP_EXPERT, name: 'سرپرست کارگاه تهران ۱', nationalId: '0010000006', school: 'هنرستان شهید رجایی', province: 'تهران', region: 'منطقه 1', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3O1', password: '1234' },

  // ─── تهران / منطقه ۲ ───
  {
    id: 'u7',  role: ROLES.STUDENT, name: 'سارا رضایی',
    nationalId: '0010000007', studentCode: 'STU004',
    school: 'هنرستان آزادی', province: 'تهران', region: 'منطقه 2',
    provincePath: 'IR2O2O8', regionPath: 'IR2O2O8Oh', path: 'IR2O2O8OhO1',
    grade: 2, major: 'گرافیک', course: 'during_year', courseHours: 280,
    hasInternshipCourseSelection: true, password: '1234',
    parentName: 'رضا رضایی', parentPhone: '09124000007'
  },
  { id: 'u8',  role: ROLES.MANAGER,         name: 'مدیر آزادی',            nationalId: '0010000008', school: 'هنرستان آزادی', province: 'تهران', region: 'منطقه 2', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8Oh', path: 'IR2O2O8OhO1', password: '1234' },
  { id: 'u9',  role: ROLES.SUPERVISOR,      name: 'استاد آزادی',           nationalId: '0010000009', school: 'هنرستان آزادی', province: 'تهران', region: 'منطقه 2', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8Oh', path: 'IR2O2O8OhO1', password: '1234' },
  { id: 'u10', role: ROLES.WORKSHOP_EXPERT, name: 'سرپرست کارگاه تهران ۲', nationalId: '0010000010', school: 'هنرستان آزادی', province: 'تهران', region: 'منطقه 2', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8Oh', path: 'IR2O2O8OhO1', password: '1234' },

  // ─── تهران / کارشناسان ───
  { id: 'u11', role: ROLES.REGION_EXPERT,   name: 'کارشناس منطقه ۱ تهران', nationalId: '0010000011', province: 'تهران', region: 'منطقه 1', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8O3', path: 'IR2O2O8O3', password: '1234' },
  { id: 'u12', role: ROLES.REGION_EXPERT,   name: 'کارشناس منطقه ۲ تهران', nationalId: '0010000012', province: 'تهران', region: 'منطقه 2', provincePath: 'IR2O2O8', regionPath: 'IR2O2O8Oh', path: 'IR2O2O8Oh', password: '1234' },
  { id: 'u13', role: ROLES.PROVINCE_EXPERT, name: 'کارشناس استان تهران',    nationalId: '0010000013', province: 'تهران', provincePath: 'IR2O2O8', path: 'IR2O2O8', password: '1234' },

  // ─── البرز / منطقه ۱ ───
  {
    id: 'u36', role: ROLES.STUDENT, name: 'کیان رستمی',
    nationalId: '0320000001', studentCode: 'STU009',
    school: 'هنرستان کرج', province: 'البرز', region: 'منطقه 1',
    provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O1', path: 'IR2O2O32O1O1',
    grade: 2, major: 'کامپیوتر', course: 'during_year', courseHours: 280,
    hasInternshipCourseSelection: false, password: '1234',
    parentName: 'عبدالرحیم رستمی', parentPhone: '09125000001'
  },
  { id: 'u37', role: ROLES.MANAGER,         name: 'مدیر هنرستان کرج',      nationalId: '0320000002', school: 'هنرستان کرج', province: 'البرز', region: 'منطقه 1', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O1', path: 'IR2O2O32O1O1', password: '1234' },
  { id: 'u38', role: ROLES.SUPERVISOR,      name: 'استاد هنرستان کرج',      nationalId: '0320000003', school: 'هنرستان کرج', province: 'البرز', region: 'منطقه 1', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O1', path: 'IR2O2O32O1O1', password: '1234' },
  { id: 'u39', role: ROLES.WORKSHOP_EXPERT, name: 'سرپرست کارگاه البرز ۱', nationalId: '0320000004', school: 'هنرستان کرج', province: 'البرز', region: 'منطقه 1', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O1', path: 'IR2O2O32O1O1', password: '1234' },

  // ─── البرز / منطقه ۲ ───
  {
    id: 'u40', role: ROLES.STUDENT, name: 'ترانه جعفری',
    nationalId: '0320000005', studentCode: 'STU010',
    school: 'هنرستان البرز', province: 'البرز', region: 'منطقه 2',
    provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O2', path: 'IR2O2O32O2O1',
    grade: 3, major: 'گرافیک', course: 'during_year', courseHours: 280,
    hasInternshipCourseSelection: false, password: '1234',
    parentName: 'جواد جعفری', parentPhone: '09126000005'
  },
  { id: 'u41', role: ROLES.MANAGER,         name: 'مدیر هنرستان البرز',     nationalId: '0320000006', school: 'هنرستان البرز', province: 'البرز', region: 'منطقه 2', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O2', path: 'IR2O2O32O2O1', password: '1234' },
  { id: 'u42', role: ROLES.SUPERVISOR,      name: 'استاد هنرستان البرز',     nationalId: '0320000007', school: 'هنرستان البرز', province: 'البرز', region: 'منطقه 2', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O2', path: 'IR2O2O32O2O1', password: '1234' },
  { id: 'u43', role: ROLES.WORKSHOP_EXPERT, name: 'سرپرست کارگاه البرز ۲', nationalId: '0320000008', school: 'هنرستان البرز', province: 'البرز', region: 'منطقه 2', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O2', path: 'IR2O2O32O2O1', password: '1234' },

  // ─── البرز / کارشناسان ───
  { id: 'u44', role: ROLES.REGION_EXPERT,   name: 'کارشناس منطقه ۱ البرز', nationalId: '0320000009', province: 'البرز', region: 'منطقه 1', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O1', path: 'IR2O2O32O1', password: '1234' },
  { id: 'u45', role: ROLES.REGION_EXPERT,   name: 'کارشناس منطقه ۲ البرز', nationalId: '0320000010', province: 'البرز', region: 'منطقه 2', provincePath: 'IR2O2O32', regionPath: 'IR2O2O32O2', path: 'IR2O2O32O2', password: '1234' },
  { id: 'u46', role: ROLES.PROVINCE_EXPERT, name: 'کارشناس استان البرز',    nationalId: '0320000011', province: 'البرز', provincePath: 'IR2O2O32', path: 'IR2O2O32', password: '1234' },

  // ─── ستاد مرکزی ───
  // Pool: هنرجویان مهمان قابل استعلام با کد ملی
  {
    id: 'u48', role: ROLES.STUDENT, name: 'امیر رضایی',
    nationalId: '2200000001', studentCode: 'STU011',
    school: 'هنرستان سپهر', province: 'تهران', region: 'منطقه 3',
    provincePath: 'IR2O2O8', regionPath: 'IR2O2O8Oc', path: 'IR2O2O8OcO1',
    grade: 11, major: 'کامپیوتر', course: 'during_year', courseHours: 280,
    hasInternshipCourseSelection: true, password: '1234',
    parentName: 'رضا رضایی', parentPhone: '09127111111'
  },
  {
    id: 'u49', role: ROLES.STUDENT, name: 'زهرا محمدی',
    nationalId: '2200000002', studentCode: 'STU012',
    school: 'هنرستان کوشش', province: 'خراسان رضوی', region: 'منطقه 1',
    provincePath: 'IR2O2O4', regionPath: 'IR2O2O4O1', path: 'IR2O2O4O1O1',
    grade: 12, major: 'حسابداری', course: 'during_year', courseHours: 280,
    hasInternshipCourseSelection: true, password: '1234',
    parentName: 'علی محمدی', parentPhone: '09127222222'
  },
  {
    id: 'u50', role: ROLES.STUDENT, name: 'میلاد احمدی',
    nationalId: '2200000003', studentCode: 'STU013',
    school: 'هنرستان شهید بهشتی', province: 'فارس', region: 'منطقه 2',
    provincePath: 'IR2O2O13', regionPath: 'IR2O2O13O2', path: 'IR2O2O13O2O1',
    grade: 11, major: 'برق', course: 'during_year', courseHours: 280,
    hasInternshipCourseSelection: true, password: '1234',
    parentName: 'حسین احمدی', parentPhone: '09127333333'
  },
  { id: 'u47', role: ROLES.HQ, name: 'مدیر ستاد', nationalId: '0000000001', path: 'IR2O2', password: '1234' }
];

const SEED_LOCATIONS = [
  { id: 'loc1', studentId: 'u1',  studentName: 'علی محمدی',   orgName: 'شرکت آتیه‌پردازان نوین',     province: 'تهران',              region: 'منطقه 1', status: 'approved'  },
  { id: 'loc2', studentId: 'u2',  studentName: 'فاطمه احمدی', orgName: 'اداره پست استان تهران',      province: 'تهران',              region: 'منطقه 1', status: 'submitted' },
  { id: 'loc9', studentId: 'u36', studentName: 'کیان رستمی',  orgName: 'شرکت فناوری البرز',          province: 'البرز',              region: 'منطقه 1', status: 'draft'     },
  { id: 'loc10',studentId: 'u40', studentName: 'ترانه جعفری', orgName: 'آتلیه هنری کرج',             province: 'البرز',              region: 'منطقه 2', status: 'approved'  }
];

const SEED_CLASSES = [
  { id: 'cls1', name: 'کلاس کارورزی کامپیوتر 1', major: 'کامپیوتر', grade: 11, maxStudents: 30, studentIds: ['u1'], supervisorId: 'u5', courseId: 'crs1' },
  { id: 'cls2', name: 'کلاس کارآموزی الکترونیک 1', major: 'الکترونیک', grade: 12, maxStudents: 30, studentIds: ['u2'], supervisorId: 'u5', courseId: 'crs1' }
];

const SEED_COURSES = [
  { id: 'crs1', schoolId: 'sch1', periodType: 'during_year', locationScope: 'outside_school', startDate: '1403/07/01', endDate: '1403/12/29', totalHours: 120, approvalStatus: 'approved', createdBy: 'u4', createdAt: '1403/06/20' }
];

const SEED_REPORTS = [
  { id: 'rep1', studentId: 'u1', studentName: 'علی محمدی', courseId: 'crs1', reportDate: '1403/08/15', title: 'نصب و راه‌اندازی سرور لینوکس', description: 'امروز با راهنمایی مربی، سیستم‌عامل اوبونتو سرور را روی ماشین مجازی نصب کردم و تنظیمات شبکه را انجام دادم.', status: 'approved', createdAt: '1403/08/15' },
  { id: 'rep2', studentId: 'u1', studentName: 'علی محمدی', courseId: 'crs1', reportDate: '1403/08/16', title: 'آموزش دستورات پایه لینوکس', description: 'دستورات پایه‌ای مثل ls، cd، mkdir، cp را یاد گرفتم. همچنین با مدیریت فایل و دایرکتوری آشنا شدم.', status: 'submitted', createdAt: '1403/08/16' },
  { id: 'rep3', studentId: 'u1', studentName: 'علی محمدی', courseId: 'crs1', reportDate: '1403/08/17', title: 'پیکربندی آپاچی وب‌سرور', description: 'وب‌سرور آپاچی را نصب و پیکربندی کردم. یک سایت ساده روی آن راه‌اندازی شد.', status: 'draft', createdAt: '1403/08/17' },
  { id: 'rep4', studentId: 'u2', studentName: 'فاطمه احمدی', courseId: 'crs1', reportDate: '1403/08/15', title: 'آشنایی با مدارهای الکترونیکی', description: 'با انواع مقاومت‌ها و خازن‌ها آشنا شدم و نحوه اندازه‌گیری با مولتی‌متر را یاد گرفتم.', status: 'submitted', createdAt: '1403/08/15' }
];

const SEED_SCORES = [
  { id: 'sc1', studentId: 'u1', studentName: 'علی محمدی', courseId: 'crs1', supervisorScore: { technicalActivities: 3, reportQuality: 3, attendance: 2, calculated: 13.33 }, workshopScore: { technicalActivities: 3, attendance: 2, calculated: 4.17 }, nonTechnical: 'as_expected', finalScore: null, isFinalized: false }
];

const SEED_CENTERS = [
  { id: 'ctr1', name: 'شرکت ایران‌کامپ', activityField: 'فناوری اطلاعات', majors: ['کامپیوتر','شبکه'], orgType: 'private', province: 'تهران', region: 'منطقه 1', address: 'تهران، ولیعصر، برج سپهر', phone: '02188001234', averageRating: 4.5, totalRatings: 23, isApproved: true },
  { id: 'ctr2', name: 'کارگاه برق صنعتی نوری', activityField: 'مهندسی', majors: ['برق','الکترونیک'], orgType: 'private', province: 'تهران', region: 'منطقه 8', address: 'تهران، شهرک صنعتی عباس‌آباد', phone: '02133445566', averageRating: 4.0, totalRatings: 15, isApproved: true },
  { id: 'ctr3', name: 'هنرستان صنعتی فنی حرفه‌ای اصفهان', activityField: 'صنعت', majors: ['مکانیک','جوشکاری'], orgType: 'governmental', province: 'اصفهان', region: 'منطقه 2', address: 'اصفهان، خیابان چهارباغ', phone: '03133221100', averageRating: 3.8, totalRatings: 31, isApproved: true },
  { id: 'ctr4', name: 'آتلیه گرافیک مدرن', activityField: 'هنر', majors: ['گرافیک','طراحی'], orgType: 'private', province: 'تهران', region: 'منطقه 6', address: 'تهران، قیطریه', phone: '02122887766', averageRating: 4.8, totalRatings: 8, isApproved: true },
  { id: 'ctr5', name: 'بیمارستان فارابی', activityField: 'بهداشت', majors: ['بهداشت عمومی','مراقبت'], orgType: 'governmental', province: 'تهران', region: 'منطقه 12', address: 'تهران، قزوین', phone: '02155504040', averageRating: 4.2, totalRatings: 47, isApproved: true }
];

const SEED_CERTIFICATES = [
  {
    id: 'cert_demo1', studentId: 'u1', courseId: 'crs1', studentName: 'علی محمدی',
    nationalId: '0123456789', studentCode: 'S1001', grade: 11, major: 'کامپیوتر',
    school: 'هنرستان شهید رجایی', courseHours: 120, scoreNumeric: 17.5,
    trackingCode: 'TRK1403001', issueDate: '1403/09/15',
    stage1Approved: true, stage2Approved: false, approvalRequestId: 'ar_demo3'
  }
];

// Demo: inter-province guest request (Tehran → Isfahan), currently at province level
var _3d = 3 * 86400000, _2d = 2 * 86400000, _1d = 86400000, _4d = 4 * 86400000, _5d = 5 * 86400000, _1h = 3600000, _2h = 7200000;

const SEED_GUEST_REQUESTS = [
  {
  }
];

const SEED_TIMING_PERMISSIONS = [
  // Demo 1: during-year inside-school, at province level
  {
    id: 'tp_demo1', managerId: 'u4', managerName: 'مهندس حسینی',
    school: 'هنرستان شهید رجایی', region: 'منطقه 5', province: 'تهران',
    periodType: 'during_year', locationScope: 'inside_school',
    operationalPlan: { description: 'برنامه کارورزی داخلی ترم دوم - کارگاه کامپیوتر و شبکه', startDate: '1403/11/01', endDate: '1403/12/29' },
    authCode: null, status: 'in_progress', approvalRequestId: 'ar_demo2',
    createdAt: Date.now() - _2d, updatedAt: Date.now() - _2d + _2h
  },
  // Demo 2: summer outside-school (auto-registered, no approval needed)
  {
    id: 'tp_demo2', managerId: 'u9', managerName: 'خانم کاظمی',
    school: 'هنرستان فنی حرفه‌ای ولیعصر', region: 'منطقه 3', province: 'اصفهان',
    periodType: 'summer', locationScope: 'outside_school',
    operationalPlan: { description: 'کارآموزی تابستانی در کارگاه‌های صنعتی شهرک علمی و تحقیقاتی اصفهان' },
    authCode: null, status: 'registered', approvalRequestId: null,
    createdAt: Date.now() - _5d, updatedAt: Date.now() - _5d
  }
];

const SEED_APPROVAL_REQUESTS = [

  // Timing permission: u4 during-year inside-school, at level 1 (province, u13)
  {
    id: 'ar_demo2', type: 'timing_permission', entityId: 'tp_demo1', currentLevel: 1,
    // sourcePath = where the request originated (manager's school)
    sourcePath: 'IR2O2O8O3O1', sourceProvincePath: 'IR2O2O8', sourceRegionPath: 'IR2O2O8O3',
    levels: [
      { role: 'region_expert',   userId: 'u6',  label: 'کارشناس منطقه', path: 'IR2O2O8O3', status: 'approved', viewedAt: Date.now() - _2d + _1h, decidedAt: Date.now() - _2d + _2h, comment: 'برنامه عملیاتی مناسب است.', assignedAt: Date.now() - _2d },
      { role: 'province_expert', userId: 'u13', label: 'کارشناس استان',  path: 'IR2O2O8',  status: 'pending',  viewedAt: null, decidedAt: null, comment: '', assignedAt: Date.now() - _2d + _2h },
      { role: 'hq',              userId: 'u47', label: 'کارشناس ستاد',  path: 'IR2O2',    status: 'waiting',  viewedAt: null, decidedAt: null, comment: '', assignedAt: null }
    ],
    status: 'in_progress', createdBy: 'u4',
    createdAt: Date.now() - _2d, updatedAt: Date.now() - _2d + _2h
  },
  // Certificate for u1: at level 2 (HQ, u47) — region & province already approved
  {
    id: 'ar_demo3', type: 'certificate', entityId: 'cert_demo1', currentLevel: 2,
    sourcePath: 'IR2O2O8O3O1', sourceProvincePath: 'IR2O2O8', sourceRegionPath: 'IR2O2O8O3',
    levels: [
      { role: 'region_expert',   userId: 'u6',  label: 'کارشناس منطقه', path: 'IR2O2O8O3', status: 'approved', viewedAt: Date.now() - _4d,       decidedAt: Date.now() - _4d + _1h, comment: 'نمرات مورد تایید است.', assignedAt: Date.now() - _5d },
      { role: 'province_expert', userId: 'u13', label: 'کارشناس استان',  path: 'IR2O2O8',  status: 'approved', viewedAt: Date.now() - _3d,       decidedAt: Date.now() - _3d + _2h, comment: 'تایید شد.',             assignedAt: Date.now() - _4d + _1h },
      { role: 'hq',              userId: 'u47', label: 'کارشناس ستاد',  path: 'IR2O2',    status: 'pending',  viewedAt: null, decidedAt: null, comment: '', assignedAt: Date.now() - _3d + _2h }
    ],
    status: 'in_progress', createdBy: 'u4',
    createdAt: Date.now() - _5d, updatedAt: Date.now() - _3d + _2h
  }
];

const SEED_APPROVAL_HISTORY = [
  // Timing permission ar_demo2 history
  { id: 'ah_demo6', requestId: 'ar_demo2', action: 'submit', fromLevel: 0, toLevel: 0, actorId: 'u4', actorRole: 'manager', comment: '', timestamp: Date.now() - _2d },
  { id: 'ah_demo7', requestId: 'ar_demo2', action: 'view', fromLevel: 0, toLevel: 0, actorId: 'u6', actorRole: 'region_expert', comment: '', timestamp: Date.now() - _2d + _1h },
  { id: 'ah_demo8', requestId: 'ar_demo2', action: 'approve', fromLevel: 0, toLevel: 1, actorId: 'u6', actorRole: 'region_expert', comment: 'برنامه عملیاتی مناسب است.', timestamp: Date.now() - _2d + _2h },
  // Certificate ar_demo3 history
  { id: 'ah_demo9', requestId: 'ar_demo3', action: 'submit', fromLevel: 0, toLevel: 0, actorId: 'u4', actorRole: 'manager', comment: '', timestamp: Date.now() - _5d },
];

const SEED_NOTIFICATIONS = [];

