'use strict';

/**
 * قانون دسترسی IDP: نقش admin به تمام مسیرهای /api/v1/idp دسترسی دارد.
 * کاربر admin از سیدر 20250223100002-admin-user دارای این نقش است.
 */
module.exports = {
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/idp' LIMIT 1`
    );
    if (existing.length > 0) return;

    await queryInterface.bulkInsert('api_access_rules', [
      {
        path_prefix: '/api/v1/idp',
        method: '*',
        allowed_roles: JSON.stringify(['admin']),
        is_public: false,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('api_access_rules', {
      path_prefix: '/api/v1/idp',
    });
  },
};
