'use strict';

/** افزودن ستون related_roles (JSONB) به iam_apps برای نگهداری لیست نوتیشن نقش‌های مرتبط با هر اپ */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('iam_apps', 'related_roles', {
      type: Sequelize.JSONB,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('iam_apps', 'related_roles');
  },
};
