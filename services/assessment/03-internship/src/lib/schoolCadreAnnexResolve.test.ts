import assert from 'node:assert/strict';
import test from 'node:test';
import {
  readOrganHrmMainunitId,
  readOrganLocalId,
  readOrganPathKey,
  resolveCadreSourceFromAttachedListRow,
  resolveCadreSourceLocalId,
} from './schoolCadreAnnexResolve.js';

test('resolveCadreSourceLocalId — independent when local_id === mainunit_id', () => {
  assert.deepEqual(
    resolveCadreSourceLocalId({ loginLocalId: '95001364', mainunitId: '95001364' }),
    {
      kind: 'independent',
      cadreSourceLocalId: '95001364',
      loginLocalId: '95001364',
      mainunitId: '95001364',
    },
  );
});

test('resolveCadreSourceLocalId — independent when mainunit empty', () => {
  assert.deepEqual(
    resolveCadreSourceLocalId({ loginLocalId: '95001364', mainunitId: '' }),
    {
      kind: 'independent',
      cadreSourceLocalId: '95001364',
      loginLocalId: '95001364',
      mainunitId: '',
    },
  );
});

test('resolveCadreSourceLocalId — annex when local_id !== mainunit_id', () => {
  assert.deepEqual(
    resolveCadreSourceLocalId({ loginLocalId: '95099169', mainunitId: '25609509' }),
    {
      kind: 'annex',
      cadreSourceLocalId: '25609509',
      loginLocalId: '95099169',
      mainunitId: '25609509',
    },
  );
});

test('orgv103 attached list — annex when UnitCode !== MainUnitCode', () => {
  assert.deepEqual(
    resolveCadreSourceFromAttachedListRow({
      unitCode: '48027502',
      mainUnitCode: '95033159',
    }),
    {
      kind: 'annex',
      cadreSourceLocalId: '95033159',
      loginLocalId: '48027502',
      mainunitId: '95033159',
    },
  );
});

test('orgv103 attached list — independent when UnitCode === MainUnitCode', () => {
  assert.equal(
    resolveCadreSourceFromAttachedListRow({
      unitCode: '95033159',
      mainUnitCode: '95033159',
    }).kind,
    'independent',
  );
});

test('orgv103 attached list — independent when row missing / Main empty', () => {
  assert.equal(
    resolveCadreSourceFromAttachedListRow({ unitCode: '12500211', mainUnitCode: null }).kind,
    'independent',
  );
});

test('readOrganHrmMainunitId / localId / path from organ API shape (legacy)', () => {
  const organ = {
    localId: '95099169',
    randId: 'org-annex',
    path: ['IR2O2O9OhOzz'],
    hrm: { dependencytype_id: '2', mainunit_id: '25609509' },
  };
  assert.equal(readOrganLocalId(organ), '95099169');
  assert.equal(readOrganHrmMainunitId(organ), '25609509');
  assert.equal(readOrganPathKey(organ), 'IR2O2O9OhOzz');
  assert.equal(
    resolveCadreSourceLocalId({
      loginLocalId: readOrganLocalId(organ),
      mainunitId: readOrganHrmMainunitId(organ),
    }).kind,
    'annex',
  );
});
