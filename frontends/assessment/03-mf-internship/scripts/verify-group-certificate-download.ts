import { sanitizeCertificateFilePart, mapPool, MAX_GROUP_CERTIFICATES } from '../src/utils/groupCertificateDownloadCore.ts';

if (sanitizeCertificateFilePart('a/b:c*?.png') !== 'abc.png') {
  throw new Error(`sanitize path chars: ${sanitizeCertificateFilePart('a/b:c*?.png')}`);
}
if (sanitizeCertificateFilePart('  ') !== 'certificate') {
  throw new Error('sanitize fallback');
}
if (sanitizeCertificateFilePart('../secret') !== '..secret') {
  throw new Error('sanitize parent path');
}

const pooled = await mapPool([1, 2, 3, 4], 2, async (n) => n * 10);
if (pooled.join(',') !== '10,20,30,40') throw new Error(`mapPool ${pooled}`);

if (MAX_GROUP_CERTIFICATES < 1) throw new Error('max group');

console.log('ok groupCertificateDownload helpers');
