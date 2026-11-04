'use strict';

/**
 * جدول لاگ/audit اعطای پروفایل: اعطای مستقیم توسط مدیر و تایید نهایی درخواست.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    };
    await queryInterface.createTable('profile_assign_audit', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      actor_user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      action_type: {
        type: Sequelize.STRING(32),
        allowNull: false,
      },
      person_rand_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      or_rand_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      branch: {
        type: Sequelize.STRING(255),
        allowNull: false,
        defaultValue: 'default',
      },
      request_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'person_profile_requests', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      created_at: ts,
    });
    await queryInterface.addIndex('profile_assign_audit', ['actor_user_id']);
    await queryInterface.addIndex('profile_assign_audit', ['created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('profile_assign_audit');
  },
};
