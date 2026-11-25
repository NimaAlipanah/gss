/**
 * دادهٔ ساختگی نصب محلی: درخت سازمانی، اشخاص و نقش‌ها. هیچ مدرسه، منطقه یا شخص واقعی اینجا نیست.
 * قالب مسیر مثل نظام واقعی است: هر بخش [A-Z]+[0-9a-z]+ و سطح‌ها IR2/O2 (ستاد)، استان، منطقه، مدرسه.
 */

const HQ = 'IR2O2';
const PROVINCE_A = `${HQ}O9z`;
const PROVINCE_B = `${HQ}O9y`;
const REGION_A1 = `${PROVINCE_A}Oq1`;
const REGION_A2 = `${PROVINCE_A}Oq2`;
const REGION_B1 = `${PROVINCE_B}Oq1`;
const SCHOOL_MAIN = `${REGION_A1}Ot1`;
const SCHOOL_KAR = `${REGION_A1}Ot2`;
const SCHOOL_OTHER_REGION = `${REGION_A2}Ot3`;
const SCHOOL_OTHER_PROVINCE = `${REGION_B1}Ot4`;
const SCHOOL_NOT_VOCATIONAL = `${REGION_A1}Ot9`;

function school(id, title, stagetype, regionId) {
  return {
    id: String(id),
    title,
    stagetype_id: String(stagetype),
    tosifistagetype_id: String(stagetype),
    region_id: String(regionId),
    state_id: '99',
    isactive: '1',
    gendertype_id: '1',
    shifttype_id: '1',
    governancetype_id: '1',
    address: 'نشانی ساختگی',
    tel: '02100000000',
    postalcode: '0000000000',
  };
}

export const ORGANS = [
  { randId: 'CMPorHQ', status: 1, name: 'ستاد (ساختگی)', path: HQ, localId: 'CMP-HQ' },
  { randId: 'CMPorPA', status: 1, name: 'استان نمونه الف', path: PROVINCE_A, localId: 'CMP-PA' },
  { randId: 'CMPorPB', status: 1, name: 'استان نمونه ب', path: PROVINCE_B, localId: 'CMP-PB' },
  { randId: 'CMPorRA1', status: 8, name: 'منطقه نمونه یک', path: REGION_A1, localId: 'CMP-RA1' },
  { randId: 'CMPorRA2', status: 8, name: 'منطقه نمونه دو', path: REGION_A2, localId: 'CMP-RA2' },
  { randId: 'CMPorRB1', status: 8, name: 'منطقه نمونه سه', path: REGION_B1, localId: 'CMP-RB1' },
  { randId: 'CMPorS1', status: 1, name: 'هنرستان فنی نمونه یک', path: SCHOOL_MAIN, localId: '99000101', sida2: school(99000101, 'هنرستان فنی نمونه یک', 12, 9901) },
  { randId: 'CMPorS2', status: 1, name: 'هنرستان کاردانش نمونه دو', path: SCHOOL_KAR, localId: '99000102', sida2: school(99000102, 'هنرستان کاردانش نمونه دو', 15, 9901) },
  { randId: 'CMPorS3', status: 1, name: 'هنرستان فنی نمونه سه', path: SCHOOL_OTHER_REGION, localId: '99000103', sida2: school(99000103, 'هنرستان فنی نمونه سه', 12, 9902) },
  { randId: 'CMPorS4', status: 1, name: 'هنرستان فنی نمونه چهار', path: SCHOOL_OTHER_PROVINCE, localId: '99000104', sida2: school(99000104, 'هنرستان فنی نمونه چهار', 12, 9903) },
  { randId: 'CMPorS9', status: 1, name: 'دبیرستان نظری نمونه', path: SCHOOL_NOT_VOCATIONAL, localId: '99000109', sida2: school(99000109, 'دبیرستان نظری نمونه', 11, 9901) },
];

const principalMeta = (year) => ({ [year]: { status: 1 } });
const studentMeta = (year, grade) => ({ [year]: { grade, major: 71310, stage: 12, term: 1, status: 1 } });

/** حساب‌های ورود. موبایل‌ها ساختگی‌اند و فقط روی همین نصب محلی معتبرند. */
export function buildPeople(year) {
  const staff = (n, fname, lname, roles) => ({ n, fname, lname, roles });
  const people = [
    staff(1, 'مدیر', 'سامانه', [
      ['admin', HQ],
      ['iam-admin', HQ],
      ['entity-editor', HQ],
      ['apps.workflow.roles.workflow-admin', HQ],
      ['apps.internship.roles.app-manager', HQ],
    ]),
    staff(2, 'کارشناس', 'ستاد', [['apps.internship.roles.hq', HQ]]),
    staff(3, 'کارشناس', 'استان', [['apps.internship.roles.province-expert', PROVINCE_A]]),
    staff(4, 'کارشناس', 'منطقه', [['apps.internship.roles.region-expert', REGION_A1]]),
    staff(5, 'مدیر', 'هنرستان', [['roles.admin', SCHOOL_MAIN, principalMeta(year)]]),
    staff(6, 'مربی', 'ناظر', [['apps.internship.roles.supervisor', SCHOOL_MAIN]]),
    staff(7, 'کارشناس', 'کارگاه', [['apps.internship.roles.workshop-expert', SCHOOL_MAIN]]),
    staff(8, 'مدیر', 'هنرستان منطقه دو', [['roles.admin', SCHOOL_OTHER_REGION, principalMeta(year)]]),
    // ای‌پی — سوپر‌یوزر LIMS؛ همه نقش‌های استعلامات؛ ورود مدو با موبایل اختصاصی
    {
      n: 20,
      fname: 'ای‌پی',
      lname: '',
      phone: '09190236445',
      roles: [
        ['apps.legal-inquiry.roles.legal-inquiry:app-manager', HQ],
        ['apps.legal-inquiry.roles.legal-inquiry:director', HQ],
        ['apps.legal-inquiry.roles.legal-inquiry:expert', SCHOOL_MAIN],
        ['apps.legal-inquiry.roles.legal-inquiry:expert-province', PROVINCE_A],
        ['apps.legal-inquiry.roles.legal-inquiry:auditor', SCHOOL_MAIN],
        ['apps.legal-inquiry.roles.legal-inquiry:cultural', SCHOOL_MAIN],
        ['roles.student', SCHOOL_MAIN, studentMeta(year, 12)],
      ],
    },
  ];
  for (let i = 0; i < 6; i += 1) {
    const grade = i < 3 ? 11 : 12;
    people.push(staff(11 + i, 'هنرجوی', `پایه ${grade} شماره ${(i % 3) + 1}`, [['roles.student', SCHOOL_MAIN, studentMeta(year, grade)]]));
  }
  return people.map((p) => ({
    ...p,
    randId: `CMPpr${String(p.n).padStart(4, '0')}`,
    phone: p.phone || `0912000${String(p.n).padStart(4, '0')}`,
    natcode: fakeNatcode(p.n),
    displayName: [p.fname, p.lname].filter(Boolean).join(' '),
  }));
}

/** کد ملی ساختگی با پیشوند ثابت ۹۹۹ و رقم کنترل معتبر تا اعتبارسنجی فرم‌ها رد نشود. */
export function fakeNatcode(n) {
  const body = `999${String(n).padStart(6, '0')}`;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(body[i]) * (10 - i);
  const r = sum % 11;
  return `${body}${r < 2 ? r : 11 - r}`;
}
