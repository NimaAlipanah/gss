'use strict';

/** جدول بخش‌های فرانت برای IAM (ایمپورت از entity-core). نقش‌ها به هر section map می‌شوند. */
module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    };
    await queryInterface.createTable('frontend_access_sections', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      frontend_slug: { type: Sequelize.STRING(255), allowNull: false },
      section_key: { type: Sequelize.STRING(512), allowNull: false },
      path_full: { type: Sequelize.STRING(512), allowNull: true },
      label: { type: Sequelize.STRING(255), allowNull: true },
      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      allowed_roles: { type: Sequelize.JSONB, allowNull: false, defaultValue: Sequelize.literal("'[]'::jsonb") },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('frontend_access_sections', ['frontend_slug', 'section_key'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('frontend_access_sections');
  },
};
