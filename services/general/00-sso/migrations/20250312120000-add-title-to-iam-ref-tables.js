'use strict';

/** افزودن ستون title (عنوان) به iam_apps، iam_packages، iam_role_names. نام (name) انگلیسی می‌ماند. */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('iam_apps', 'title', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await queryInterface.addColumn('iam_packages', 'title', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await queryInterface.addColumn('iam_role_names', 'title', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('iam_apps', 'title');
    await queryInterface.removeColumn('iam_packages', 'title');
    await queryInterface.removeColumn('iam_role_names', 'title');
  },
};
