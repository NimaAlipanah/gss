'use strict';

/**
 * والد/سرپرست در SSO معمولاً فقط roles.student دارد (بدون @).
 * بدون این نقش در allowed_roles، Gateway درخواست‌های base-entity (persons/children) را 403 می‌کند.
 */
module.exports = {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    if (sequelize.getDialect() !== 'postgres') {
      console.warn('add-roles-student-base-entity-api-access: only PostgreSQL supported, skipping');
      return;
    }
    await sequelize.query(`
      UPDATE api_access_rules
      SET
        allowed_roles = COALESCE(allowed_roles, '[]'::jsonb) || '["roles.student"]'::jsonb,
        is_public = false,
        updated_at = NOW()
      WHERE path_prefix = '/api/v1/base-entity'
        AND NOT (COALESCE(allowed_roles, '[]'::jsonb) @> '["roles.student"]'::jsonb);
    `);
  },

  async down() {
    // حذف roles.student از آرایه بدون بکاپ امن نیست؛ down خالی می‌ماند.
  },
};
