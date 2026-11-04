import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupCapacityByGrade,
  periodTypeToTimeDoreTypeId,
  SIDA_PERMIT_TIME_DORE_TYPE_IDS,
  SIDA_TIME_DORE_DURING_YEAR,
  SIDA_TIME_DORE_SUMMER,
  unionCapacityRows,
  type SidaSchoolCapacityRow,
} from '../integrations/meduSida/schoolCapacity.js';

function row(
  timeDoreTypeId: number,
  capacityList: SidaSchoolCapacityRow['capacityList'],
): SidaSchoolCapacityRow {
  return { timeDoreTypeId, capacityList };
}

test('periodTypeToTimeDoreTypeId — summer is 2, otherwise 1', () => {
  assert.equal(periodTypeToTimeDoreTypeId('summer'), SIDA_TIME_DORE_SUMMER);
  assert.equal(periodTypeToTimeDoreTypeId('during_year'), SIDA_TIME_DORE_DURING_YEAR);
  assert.equal(periodTypeToTimeDoreTypeId(''), SIDA_TIME_DORE_DURING_YEAR);
});

test('SIDA_PERMIT_TIME_DORE_TYPE_IDS is the union of during_year and summer', () => {
  assert.deepEqual([...SIDA_PERMIT_TIME_DORE_TYPE_IDS], [1, 2]);
});

test('unionCapacityRows concatenates within-year and summer SIDA rows', () => {
  const duringYear = [row(1, [{ majorId: 111, gradeTypeId: 11, capacity: 10 }])];
  const summer = [row(2, [{ majorId: 222, gradeTypeId: 12, capacity: 20 }])];
  const merged = unionCapacityRows([duringYear, summer]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0]?.timeDoreTypeId, 1);
  assert.equal(merged[1]?.timeDoreTypeId, 2);
});

test('groupCapacityByGrade — union of majors from both period types, first occurrence wins', () => {
  const duringYear = row(1, [
    { majorId: 71310, gradeTypeId: 11, capacity: 40 },
    { majorId: 71510, gradeTypeId: 12, capacity: 30 },
  ]);
  const summer = row(2, [
    { majorId: 71310, gradeTypeId: 11, capacity: 99 },
    { majorId: 71610, gradeTypeId: 11, capacity: 80 },
  ]);
  const out = groupCapacityByGrade(unionCapacityRows([[duringYear], [summer]]));
  const g11 = out['11'] || [];
  const g12 = out['12'] || [];
  assert.equal(g11.length, 2);
  assert.equal(g12.length, 1);
  assert.ok(g11.some((x) => x.majorId === '71310' && x.capacity === 40));
  assert.ok(g11.some((x) => x.majorId === '71610' && x.capacity === 80));
  assert.ok(g12.some((x) => x.majorId === '71510' && x.capacity === 30));
});
