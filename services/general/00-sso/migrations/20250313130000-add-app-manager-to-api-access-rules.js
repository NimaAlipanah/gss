'use strict';

/**
 * اضافه کردن نقش مدیر اپ (apps.final.roles.app-manager) به allowed_roles قوانین دسترسی
 * برای flow-runtime، exam-centers، flow-admin و base-entity در صورت نبودن.
 * اگر دیتابیس با seed قدیمی (مثلاً فقط SCHOOL_MANAGER و بدون نوتیشن IAM) پر شده باشد،
 * پس از این مایگریشن درخواست‌های کاربر با نقش «مدیر اپ» از Gateway رد می‌شوند.
 */
module.exports = {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const dialect = sequelize.getDialect();
    if (dialect !== 'postgres') {
      console.warn('add-app-manager-to-api-access-rules: only PostgreSQL jsonb supported, skipping');
      return;
    }
    await sequelize.query(`
      UPDATE api_access_rules
      SET
        allowed_roles = allowed_roles || '["apps.final.roles.app-manager"]'::jsonb,
        updated_at = NOW()
      WHERE path_prefix IN (
        '/api/v1/flow-admin',
        '/api/v1/flow-runtime',
        '/api/v1/exam-centers',
        '/api/v1/base-entity'
      )
      AND (allowed_roles IS NULL OR NOT (allowed_roles @> '["apps.final.roles.app-manager"]'::jsonb))
    `);
  },

  async down() {
    // برگرداندن آرایهٔ قبلی بدون این نقش نیاز به بکاپ دارد؛ down خالی می‌ماند.
  },
};
