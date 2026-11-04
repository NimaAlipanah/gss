// ===================== ROLES =====================

const ROLES = {
  STUDENT: 'student',
  MANAGER: 'manager',
  SUPERVISOR: 'supervisor',
  WORKSHOP_EXPERT: 'workshop_expert',
  REGION_EXPERT: 'region_expert',
  PROVINCE_EXPERT: 'province_expert',
  HQ: 'hq'
};

const ROLE_LABELS = {
  student: 'هنرجو',
  manager: 'مدیر هنرستان',
  supervisor: 'مربی ناظر',
  workshop_expert: 'سرپرست کارگاه',
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq: 'کارشناس ستاد'
};

/** برچسب نقش فعال — مدیر اپ از کارشناس ستاد جدا می‌شود. */
function internshipActiveRoleLabel(user) {
  if (user && user.__isAppManager) return 'مدیر اپ / ستاد';
  if (!user || !user.role) return '';
  return ROLE_LABELS[user.role] || user.role;
}
