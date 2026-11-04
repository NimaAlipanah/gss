import { describe, expect, it } from 'vitest';
import { buildFileUploadUrl } from './upload';

describe('buildFileUploadUrl', () => {
  it('adds baseOnPersonal for personal target', () => {
    const url = buildFileUploadUrl({
      baseUrl: 'https://fava.edus.ir',
      bucket: 'Uk7w7d4kn5ac',
      uploadTarget: 'personal',
      baseOnPersonal: true,
    });
    expect(url).toBe(
      'https://fava.edus.ir/core-api/v1/idm-panel/files-upload/Uk7w7d4kn5ac?baseOnPersonal=true',
    );
  });

  it('omits baseOnPersonal for app-folder target', () => {
    const url = buildFileUploadUrl({
      baseUrl: 'https://fava.edus.ir',
      bucket: 'FILESmeduF1F2F1',
      uploadTarget: 'app-folder',
      baseOnPersonal: false,
    });
    expect(url).toBe(
      'https://fava.edus.ir/core-api/v1/idm-panel/files-upload/FILESmeduF1F2F1',
    );
  });
});
