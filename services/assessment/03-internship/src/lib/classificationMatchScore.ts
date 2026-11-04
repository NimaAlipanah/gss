/**
 * امتیاز تطبیق هنرجو با مجوز کلاس‌بندی کارورزی.
 * وزن‌ها: گروه رشته ۴۰، رشته ۴۰، پایه ۲۰.
 */

export type ClassificationMatchBreakdown = {
  majorGroup: number;
  major: number;
  grade: number;
};

export type ClassificationMatchScore = {
  matchScore: number;
  matchBreakdown: ClassificationMatchBreakdown;
};

const WEIGHT_MAJOR_GROUP = 40;
const WEIGHT_MAJOR = 40;
const WEIGHT_GRADE = 20;

export function computeClassificationMatchScore(input: {
  majorGroupOk: boolean;
  majorOk: boolean;
  gradeOk: boolean;
}): ClassificationMatchScore {
  const majorGroup = input.majorGroupOk ? WEIGHT_MAJOR_GROUP : 0;
  const major = input.majorOk ? WEIGHT_MAJOR : 0;
  const grade = input.gradeOk ? WEIGHT_GRADE : 0;
  return {
    matchScore: majorGroup + major + grade,
    matchBreakdown: { majorGroup, major, grade },
  };
}
