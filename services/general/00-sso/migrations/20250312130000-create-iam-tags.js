'use strict';

/** جدول مرجع تگ‌های نوتیشن نقش (بخش بعد از # در role_spec@organ_path#tag) */
module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    };

    await queryInterface.createTable('iam_tags', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      title: { type: Sequelize.STRING(255), allowNull: true },
      description: { type: Sequelize.TEXT, allowNull: true },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('iam_tags', ['name'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('iam_tags');
  },
};
