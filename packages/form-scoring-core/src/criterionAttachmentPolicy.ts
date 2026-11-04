import type { FormScoringSpecExtension, ScoringCriterionDef } from './types.js';
import {
  SHAHED_DEFAULT_ATTACHMENT_ACCEPT,
  SHAHED_DEFAULT_ATTACHMENT_MAX_BYTES,
  SHAHED_DEFAULT_ATTACHMENT_MAX_FILES,
} from './legacyShahedScoringKeys.js';

export type ResolvedCriterionAttachmentPolicy = {
  maxBytes?: number;
  maxFiles: number;
  accept: string;
};

export function resolveCriterionAttachmentPolicy(
  c: ScoringCriterionDef,
  spec?: Pick<FormScoringSpecExtension, 'documentPolicy'> | null,
): ResolvedCriterionAttachmentPolicy {
  const policy = spec?.documentPolicy;
  const maxBytes =
    c.attachmentMaxBytes != null && Number.isFinite(c.attachmentMaxBytes)
      ? Math.max(0, Math.floor(c.attachmentMaxBytes))
      : policy?.maxAttachmentBytes != null && Number.isFinite(policy.maxAttachmentBytes)
        ? Math.max(0, Math.floor(policy.maxAttachmentBytes))
        : SHAHED_DEFAULT_ATTACHMENT_MAX_BYTES;

  const maxFilesRaw =
    c.attachmentMaxFiles != null && Number.isFinite(c.attachmentMaxFiles)
      ? Math.floor(c.attachmentMaxFiles)
      : policy?.defaultAttachmentMaxFiles != null &&
          Number.isFinite(policy.defaultAttachmentMaxFiles)
        ? Math.floor(policy.defaultAttachmentMaxFiles)
        : SHAHED_DEFAULT_ATTACHMENT_MAX_FILES;

  const accept =
    String(c.attachmentAccept ?? '').trim() ||
    String(policy?.defaultAttachmentAccept ?? '').trim() ||
    SHAHED_DEFAULT_ATTACHMENT_ACCEPT;

  return {
    maxBytes,
    maxFiles: maxFilesRaw < 1 ? 1 : maxFilesRaw,
    accept,
  };
}

export function applyDefaultAttachmentFieldsWhenRequired(
  c: ScoringCriterionDef,
  spec?: Pick<FormScoringSpecExtension, 'documentPolicy'> | null,
): ScoringCriterionDef {
  if (!c.documentRequired) return c;
  const resolved = resolveCriterionAttachmentPolicy(c, spec);
  return {
    ...c,
    attachmentMaxBytes: c.attachmentMaxBytes ?? resolved.maxBytes,
    attachmentMaxFiles: c.attachmentMaxFiles ?? resolved.maxFiles,
    attachmentAccept: String(c.attachmentAccept ?? '').trim() || resolved.accept,
  };
}
