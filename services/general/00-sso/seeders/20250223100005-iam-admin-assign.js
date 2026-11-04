'use strict';

/**
 * اختصاص نقش iam-admin به کاربر admin تا بتواند از APIهای IAM استفاده کند.
 * بعد از seed نقش‌ها و کاربر admin اجرا می‌شود.
 */
module.exports = {
  async up(queryInterface) {
    const [adminUser] = await queryInterface.sequelize.query(
      `SELECT id FROM users WHERE username = 'admin' LIMIT 1`
    );
    if (adminUser.length === 0) return;

    const [iamRole] = await queryInterface.sequelize.query(
      `SELECT id FROM roles WHERE name = 'iam-admin' LIMIT 1`
    );
    if (iamRole.length === 0) return;

    const userId = adminUser[0].id;
    const roleId = iamRole[0].id;

    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM user_roles WHERE user_id = :userId AND role_id = :roleId LIMIT 1`,
      { replacements: { userId, roleId } }
    );
    if (existing.length > 0) return;

    await queryInterface.bulkInsert('user_roles', [
      {
        user_id: userId,
        role_id: roleId,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    const [adminUser] = await queryInterface.sequelize.query(
      `SELECT id FROM users WHERE username = 'admin' LIMIT 1`
    );
    const [iamRole] = await queryInterface.sequelize.query(
      `SELECT id FROM roles WHERE name = 'iam-admin' LIMIT 1`
    );
    if (adminUser.length === 0 || iamRole.length === 0) return;
    await queryInterface.bulkDelete('user_roles', {
      user_id: adminUser[0].id,
      role_id: iamRole[0].id,
    });
  },
};
