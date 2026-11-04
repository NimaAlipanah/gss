import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyFlowRuntimeInternalSecret } from './flowCallbackAuth.js';

test('verifyFlowRuntimeInternalSecret — open when secret unset', () => {
  const prev = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  delete process.env.INTERNAL_API_SECRET;
  try {
    assert.equal(
      verifyFlowRuntimeInternalSecret({ headers: {} }),
      true,
    );
  } finally {
    if (prev) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prev;
  }
});

test('verifyFlowRuntimeInternalSecret — requires header when secret set', () => {
  const prev = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  const prevStrict = process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET;
  delete process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET;
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = 'test-secret-xyz';
  try {
    assert.equal(
      verifyFlowRuntimeInternalSecret({ headers: {} }),
      false,
    );
    assert.equal(
      verifyFlowRuntimeInternalSecret({
        headers: { 'x-internal-secret': 'test-secret-xyz' },
      }),
      true,
    );
  } finally {
    if (prev) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prev;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
    if (prevStrict) process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET = prevStrict;
  }
});

test('verifyFlowRuntimeInternalSecret — strict flag blocks when secret unset', () => {
  const prevSecret = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  const prevStrict = process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET;
  delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET = '1';
  try {
    assert.equal(verifyFlowRuntimeInternalSecret({ headers: {} }), false);
  } finally {
    if (prevSecret) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prevSecret;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
    if (prevStrict) process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET = prevStrict;
    else delete process.env.INTERNSHIP_REQUIRE_FLOW_CALLBACK_SECRET;
  }
});
