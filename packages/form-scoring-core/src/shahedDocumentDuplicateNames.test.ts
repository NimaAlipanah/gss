import { describe, expect, it } from 'vitest';
import {
  findDuplicateAttachedShahedDocumentOriginalNamesBySection,
  findDuplicateShahedDocumentOriginalNames,
  normalizeShahedDocumentOriginalName,
  pruneUnreferencedShahedDocuments,
  resolvedShahedAttachmentIdsForCriterion,
  scrubDanglingShahedAttachmentIds,
  shahedDocumentNameConflictsWithExisting,
} from './shahedDocumentDuplicateNames.js';

describe('shahedDocumentDuplicateNames', () => {
  it('normalizeShahedDocumentOriginalName is case-insensitive basename', () => {
    expect(normalizeShahedDocumentOriginalName('C:\\fake\\Scan.PDF')).toBe('scan.pdf');
    expect(normalizeShahedDocumentOriginalName('scan.pdf')).toBe('scan.pdf');
  });

  it('findDuplicateShahedDocumentOriginalNames lists names with 2+ occurrences', () => {
    expect(
      findDuplicateShahedDocumentOriginalNames([
        { originalName: 'a.png' },
        { originalName: 'b.pdf' },
        { originalName: 'A.PNG' },
      ]),
    ).toEqual(['a.png']);
  });

  it('shahedDocumentNameConflictsWithExisting detects clash', () => {
    expect(
      shahedDocumentNameConflictsWithExisting([{ originalName: 'madarek.jpg' }], 'Madarek.JPG'),
    ).toBe(true);
    expect(shahedDocumentNameConflictsWithExisting([{ originalName: 'a.png' }], 'b.png')).toBe(
      false,
    );
  });

  it('scrubDanglingShahedAttachmentIds removes orphan attachmentIds', () => {
    const fd = scrubDanglingShahedAttachmentIds({
      shahedDocuments: [{ id: 'd1', originalName: 'a.png' }],
      formScoring: {
        rows: {
          c1: { quantity: 1, attachmentIds: ['d1', 'ghost'], source: 'SELF' },
        },
      },
    });
    expect(resolvedShahedAttachmentIdsForCriterion(fd, 'c1')).toEqual(['d1']);
  });

  it('pruneUnreferencedShahedDocuments drops docs not in attachmentIds', () => {
    const fd = pruneUnreferencedShahedDocuments({
      shahedDocuments: [
        { id: 'd1', originalName: 'a.png' },
        { id: 'd2', originalName: 'b.png' },
      ],
      formScoring: {
        rows: {
          'c1': { quantity: 1, attachmentIds: ['d1'], source: 'SELF' },
        },
      },
    });
    expect(fd.shahedDocuments).toEqual([{ id: 'd1', originalName: 'a.png' }]);
  });

  it('findDuplicateAttachedShahedDocumentOriginalNamesBySection ignores cross-section same name', () => {
    const fd = {
      shahedDocuments: [
        { id: 'd1', originalName: 'scan.png' },
        { id: 'd2', originalName: 'scan.png' },
      ],
      formScoring: {
        rows: {
          c1: { quantity: 1, attachmentIds: ['d1'], source: 'SELF' },
          c2: { quantity: 1, attachmentIds: ['d2'], source: 'SELF' },
        },
      },
    };
    const dupes = findDuplicateAttachedShahedDocumentOriginalNamesBySection(fd, (id) =>
      id === 'c1' ? 'sec-a' : 'sec-b',
    );
    expect(dupes).toEqual([]);
  });

  it('findDuplicateAttachedShahedDocumentOriginalNamesBySection flags dupes within one section', () => {
    const fd = {
      shahedDocuments: [
        { id: 'd1', originalName: 'scan.png' },
        { id: 'd2', originalName: 'scan.png' },
      ],
      formScoring: {
        rows: {
          c1: { quantity: 1, attachmentIds: ['d1'], source: 'SELF' },
          c2: { quantity: 1, attachmentIds: ['d2'], source: 'SELF' },
        },
      },
    };
    const dupes = findDuplicateAttachedShahedDocumentOriginalNamesBySection(fd, () => 'sec-a');
    expect(dupes).toEqual(['scan.png']);
  });
});
