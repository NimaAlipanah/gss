import { describe, expect, it } from 'vitest';
import { SHAHED_DEFAULT_ATTACHMENT_ACCEPT } from './legacyShahedScoringKeys.js';
import {
  buildAttachmentAcceptFromSelection,
  resolveShahedAttachmentFormatSelection,
} from './shahedAttachmentFormatCatalog.js';

describe('shahedAttachmentFormatCatalog', () => {
  it('parses default accept into catalog options', () => {
    const { selected, extraTokens } = resolveShahedAttachmentFormatSelection(
      SHAHED_DEFAULT_ATTACHMENT_ACCEPT,
    );
    expect(selected.map((o) => o.id).sort()).toEqual(
      ['file_pdf', 'image_any', 'image_heic', 'image_jpeg', 'image_png', 'image_webp'].sort(),
    );
    expect(extraTokens).toEqual([]);
  });

  it('round-trips pdf-only selection', () => {
    const { selected: parsed } = resolveShahedAttachmentFormatSelection('.pdf,application/pdf');
    const built = buildAttachmentAcceptFromSelection(parsed);
    const { selected: again, extraTokens } = resolveShahedAttachmentFormatSelection(built);
    expect(again.map((o) => o.id)).toEqual(['file_pdf']);
    expect(extraTokens).toEqual([]);
  });

  it('preserves unknown tokens', () => {
    const accept = '.pdf,application/pdf,.docx';
    const { selected, extraTokens } = resolveShahedAttachmentFormatSelection(accept);
    expect(selected.map((o) => o.id)).toEqual(['file_pdf']);
    expect(extraTokens).toEqual(['.docx']);
    const rebuilt = buildAttachmentAcceptFromSelection(selected, extraTokens);
    expect(rebuilt).toContain('.docx');
    expect(rebuilt).toContain('.pdf');
  });
});
