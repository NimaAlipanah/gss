'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM roles WHERE name = 'admin' LIMIT 1`
    );
    if (existing.length > 0) {
      // در صورت وجود نقش‌های قبلی، فقط iam-admin را در صورت نبودن اضافه می‌کنیم
      const [existingIam] = await queryInterface.sequelize.query(
        `SELECT id FROM roles WHERE name = 'iam-admin' LIMIT 1`
      );
      if (existingIam.length === 0) {
        await queryInterface.bulkInsert('roles', [
          {
            name: 'iam-admin',
            description: 'مدیر قوانین دسترسی (IAM)',
            created_at: new Date(),
            updated_at: new Date(),
          },
        ]);
      }
      return;
    }

    await queryInterface.bulkInsert('roles', [
      {
        name: 'admin',
        description: 'مدیر سیستم',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        name: 'entity-editor',
        description: 'ویرایشگر موجودیت (Entity Core)',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        name: 'iam-admin',
        description: 'مدیر قوانین دسترسی (IAM)',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('roles', {
      name: ['admin', 'entity-editor', 'iam-admin'],
    });
  },
};
