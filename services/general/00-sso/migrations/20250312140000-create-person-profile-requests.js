'use strict';

/**
 * جدول درخواست‌های اعطای پروفایل/نقش به شخص.
 * فرایند: کارشناس درخواست می‌دهد → مدیر تایید/رد می‌کند → در صورت تایید در base-entity ذخیره می‌شود.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    };
    await queryInterface.createTable('person_profile_requests', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      requester_user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      person_rand_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      or_rand_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      role_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'roles', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      branch: {
        type: Sequelize.STRING(255),
        allowNull: false,
        defaultValue: 'default',
      },
      status: {
        type: Sequelize.STRING(32),
        allowNull: false,
        defaultValue: 'pending',
      },
      reviewed_by_user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      comment: { type: Sequelize.TEXT, allowNull: true },
      created_at: ts,
      updated_at: ts,
    });
    await queryInterface.addIndex('person_profile_requests', ['requester_user_id']);
    await queryInterface.addIndex('person_profile_requests', ['status']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('person_profile_requests');
  },
};
