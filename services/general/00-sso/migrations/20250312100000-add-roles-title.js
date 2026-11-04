'use strict';

/** افزودن ستون title به جدول roles برای نمایش عنوان خوانا (جدا از name که نوتیشن است). */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('roles', 'title', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('roles', 'title');
  },
};
