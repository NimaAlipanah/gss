import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrganSida2FilterSql,
  isVocationalStagetypeSida2Criteria,
} from './studentProfileScopeSida2Sql.js';

describe('studentProfileScopeSida2Sql', () => {
  it('detects vocational stagetype preset', () => {
    assert.equal(
      isVocationalStagetypeSida2Criteria([{ field: 'stagetype_id', op: 'in', value: [12, 15, 37] }]),
      true,
    );
    assert.equal(
      isVocationalStagetypeSida2Criteria([{ field: 'stagetype_id', op: 'in', value: [12, 15] }]),
      false,
    );
  });

  it('uses fast SQL for vocational preset', () => {
    const { sql, bind } = buildOrganSida2FilterSql(
      [{ field: 'stagetype_id', op: 'in', value: [12, 15, 37] }],
      2,
    );
    assert.match(sql, /stagetype_id/);
    assert.doesNotMatch(sql, /jsonb_array_elements/);
    assert.equal(bind.length, 0);
  });
});
