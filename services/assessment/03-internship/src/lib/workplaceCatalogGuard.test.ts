/**
 * Sanitize tests for workplace catalog CRUD.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionWorkplaceStatus,
  resolveWorkplaceStatusAction,
  sanitizeWorkplaceWriteBody,
  statusFromWorkplaceAction,
  validateWorkplaceWriteRequired,
} from '../lib/workplaceCatalogGuard.js';

test('sanitizeWorkplaceWriteBody — strips status/bypass; keeps required fields', () => {
  const clean = sanitizeWorkplaceWriteBody({
    name: 'مرکز نمونه',
    province: 'تهران',
    region: 'منطقه ۱',
    status: 'inactive',
    _bypass: true,
    capacityTotal: 3,
  });
  assert.equal(clean.name, 'مرکز نمونه');
  assert.equal(clean.capacityTotal, 3);
  assert.equal(clean.ignoredClientStatus, 'inactive');
  assert.equal(clean.ignoredBypass, true);
});

test('validateWorkplaceWriteRequired', () => {
  const bad = sanitizeWorkplaceWriteBody({ name: '', province: 'تهران', region: '۱' });
  assert.equal(validateWorkplaceWriteRequired(bad).ok, false);
  const good = sanitizeWorkplaceWriteBody({
    name: 'الف',
    province: 'تهران',
    region: '۱',
  });
  assert.equal(validateWorkplaceWriteRequired(good).ok, true);
});

test('status actions — activate/deactivate', () => {
  assert.equal(resolveWorkplaceStatusAction({ action: 'ACTIVATE' }), 'ACTIVATE');
  assert.equal(resolveWorkplaceStatusAction({ status: 'inactive' }), 'DEACTIVATE');
  assert.equal(statusFromWorkplaceAction('ACTIVATE'), 'active');
  assert.equal(canTransitionWorkplaceStatus('active', 'inactive'), true);
  assert.equal(canTransitionWorkplaceStatus('inactive', 'active'), true);
});
