'use strict';

/** جداول مرجع IAM برای ادیتور نوتیشن نقش: اپ‌ها، پک‌ها، نام نقش‌ها، مسیرهای سازمانی */
module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    };

    await queryInterface.createTable('iam_apps', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('iam_apps', ['name'], { unique: true });

    await queryInterface.createTable('iam_packages', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('iam_packages', ['name'], { unique: true });

    await queryInterface.createTable('iam_role_names', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('iam_role_names', ['name'], { unique: true });

    await queryInterface.createTable('iam_organ_paths', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      path: { type: Sequelize.STRING(512), allowNull: false },
      title: { type: Sequelize.STRING(255), allowNull: true },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('iam_organ_paths', ['path'], { unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('iam_organ_paths');
    await queryInterface.dropTable('iam_role_names');
    await queryInterface.dropTable('iam_packages');
    await queryInterface.dropTable('iam_apps');
  },
};
