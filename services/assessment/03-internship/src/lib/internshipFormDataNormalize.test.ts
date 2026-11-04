import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatCertificateInternshipLocation,
  normalizeLocationFormData,
  normalizeStudentGenderToken,
  resolveConsentLetterStatus,
} from './internshipFormDataNormalize.js';

test('normalizeStudentGenderToken — canonical values', () => {
  assert.equal(normalizeStudentGenderToken('male'), 'male');
  assert.equal(normalizeStudentGenderToken('female'), 'female');
  assert.equal(normalizeStudentGenderToken('پسر'), 'male');
});

test('normalizeLocationFormData — mirrors gender keys', () => {
  const out = normalizeLocationFormData({ gender: 'female', orgAddress: 'تهران، خیابان اول' });
  assert.equal(out.studentGender, 'female');
  assert.equal(out.gender, 'female');
  assert.equal(out.internshipLocationAddress, 'تهران، خیابان اول');
});

test('formatCertificateInternshipLocation — inside school prefixes the art school name', () => {
  assert.equal(
    formatCertificateInternshipLocation({
      workplaceLocationScope: 'inside_school',
      orgName: 'فرهنگسرای محله شیخ هادی',
      schoolName: 'فیروزکوهی',
    }),
    'هنرستان فیروزکوهی',
  );
  assert.equal(
    formatCertificateInternshipLocation({
      placementMode: 'inside_school_classify',
      schoolName: 'هنرستان شهید رجایی',
    }),
    'هنرستان شهید رجایی',
  );
});

test('formatCertificateInternshipLocation — class inside scope when the student has no location row', () => {
  assert.equal(
    formatCertificateInternshipLocation({
      schoolName: 'شهیدباهنر1',
      classLocationScope: 'inside_school',
    }),
    'هنرستان شهیدباهنر1',
  );
  assert.equal(
    formatCertificateInternshipLocation({
      workplaceLocationScope: 'outside_school',
      orgName: 'فرهنگسرای محله شیخ هادی',
      schoolName: 'شهیدباهنر1',
      classLocationScope: 'inside_school',
    }),
    'فرهنگسرای محله شیخ هادی',
  );
});

test('formatCertificateInternshipLocation — outside school uses the place name', () => {
  assert.equal(
    formatCertificateInternshipLocation({
      workplaceLocationScope: 'outside_school',
      orgName: 'فرهنگسرای محله شیخ هادی',
      schoolName: 'فیروزکوهی',
    }),
    'فرهنگسرای محله شیخ هادی',
  );
  assert.equal(
    formatCertificateInternshipLocation({
      workplaceLocationScope: 'outside_school',
      schoolName: 'فیروزکوهی',
    }),
    '',
  );
});

test('resolveConsentLetterStatus — file fields', () => {
  assert.equal(resolveConsentLetterStatus({}).hasConsent, false);
  assert.equal(resolveConsentLetterStatus({ consentFileUrl: '/f.pdf' }).hasConsent, true);
});

test('resolveConsentLetterStatus — inside school waiver', () => {
  assert.equal(
    resolveConsentLetterStatus({ placementMode: 'inside_school_classify' }).hasConsent,
    true,
  );
  assert.equal(
    resolveConsentLetterStatus({ workplaceLocationScope: 'inside_school' }).status,
    'لازم نیست (داخل هنرستان)',
  );
  assert.equal(
    resolveConsentLetterStatus({ consentNotRequired: true }).hasConsent,
    true,
  );
});
