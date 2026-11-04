import { describe, expect, it } from 'vitest';
import {
  coerceLegacyScoringBlockIntoPrimary,
  mergeFormScoringStateBlocks,
  mergeFormScoringStateBlocksPreferPrimary,
  mergeScoringRowStates,
  mergeScoringRowStatesPreferPrimary,
  normalizeFormScoringStateForSpec,
} from './extensionBlock.js';

describe('mergeScoringRowStates', () => {
  it('keeps quantity and attachmentIds from the richer partial saves', () => {
    const merged = mergeScoringRowStates(
      { quantity: 1, source: 'SELF' },
      { quantity: 0, source: 'SELF', attachmentIds: ['doc-a'] },
    );
    expect(merged.quantity).toBe(1);
    expect(merged.attachmentIds).toEqual(['doc-a']);
  });
});

describe('mergeScoringRowStatesPreferPrimary', () => {
  it('keeps primary quantity zero and drops attachments even when secondary had both', () => {
    const merged = mergeScoringRowStatesPreferPrimary(
      { quantity: 0, source: 'SELF' },
      { quantity: 1, source: 'SELF', attachmentIds: ['doc-a'] },
    );
    expect(merged.quantity).toBe(0);
    expect(merged.attachmentIds).toBeUndefined();
  });

  it('unions attachmentIds when primary quantity is positive', () => {
    const merged = mergeScoringRowStatesPreferPrimary(
      { quantity: 1, source: 'SELF' },
      { quantity: 0, source: 'SELF', attachmentIds: ['doc-a'] },
    );
    expect(merged.quantity).toBe(1);
    expect(merged.attachmentIds).toEqual(['doc-a']);
  });
});

describe('mergeFormScoringStateBlocksPreferPrimary', () => {
  it('prefers primary block quantity over server stale row', () => {
    const block = mergeFormScoringStateBlocksPreferPrimary(
      {
        specSchemaVersion: 3,
        rows: { 'shahed.criterion.1002': { quantity: 0, source: 'SELF' } },
      },
      {
        specSchemaVersion: 3,
        rows: {
          'shahed.criterion.1002': {
            quantity: 1,
            source: 'SELF',
            attachmentIds: ['doc-1'],
          },
        },
      },
    );
    const row = (block.rows as Record<string, unknown>)['shahed.criterion.1002'] as Record<string, unknown>;
    expect(row.quantity).toBe(0);
    expect(row.attachmentIds).toBeUndefined();
  });
});

describe('mergeFormScoringStateBlocks', () => {
  it('merges runtime and domain blocks per row', () => {
    const block = mergeFormScoringStateBlocks(
      {
        specSchemaVersion: 3,
        rows: { 'shahed.criterion.15': { quantity: 0, source: 'SELF' } },
      },
      {
        specSchemaVersion: 3,
        rows: {
          'shahed.criterion.15': {
            quantity: 1,
            source: 'SELF',
            attachmentIds: ['268d222f-b588-4bbb-88d4-00b12b0b1bd6'],
          },
        },
      },
    );
    const row = (block.rows as Record<string, unknown>)['shahed.criterion.15'] as Record<string, unknown>;
    expect(row.quantity).toBe(1);
    expect(row.attachmentIds).toEqual(['268d222f-b588-4bbb-88d4-00b12b0b1bd6']);
  });
});

describe('normalizeFormScoringStateForSpec', () => {
  it('prefers criterion id over legacy row_15 when both exist', () => {
    const fd = normalizeFormScoringStateForSpec(
      {
        formScoring: {
          specSchemaVersion: 3,
          rows: {
            row_15: { quantity: 0, source: 'SELF' },
            'shahed.criterion.15': {
              quantity: 1,
              source: 'SELF',
              attachmentIds: ['doc-1'],
            },
          },
        },
      },
      {
        schemaVersion: 3,
        criteria: [{ id: 'shahed.criterion.15', legacySourceId: 15 }],
      },
    );
    const rows = (fd.formScoring as { rows: Record<string, unknown> }).rows;
    expect(rows['shahed.criterion.15']).toMatchObject({
      quantity: 1,
      attachmentIds: ['doc-1'],
    });
    expect(rows.row_15).toBeUndefined();
  });
});

describe('coerceLegacyScoringBlockIntoPrimary', () => {
  it('merges divergent formScoring and shahedScoring aliases', () => {
    const fd = coerceLegacyScoringBlockIntoPrimary({
      formScoring: {
        specSchemaVersion: 3,
        rows: { 'shahed.criterion.15': { quantity: 0, source: 'SELF' } },
      },
      shahedScoring: {
        specSchemaVersion: 3,
        rows: {
          'shahed.criterion.15': { quantity: 1, source: 'SELF', attachmentIds: ['x'] },
        },
      },
    });
    const row = (fd.formScoring as { rows: Record<string, unknown> }).rows['shahed.criterion.15'] as Record<
      string,
      unknown
    >;
    expect(row.quantity).toBe(1);
    expect(row.attachmentIds).toEqual(['x']);
  });
});
