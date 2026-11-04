'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('api_access_rules', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      path_prefix: {
        type: Sequelize.STRING(512),
        allowNull: false,
      },
      method: {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: '*',
      },
      allowed_roles: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: '[]',
      },
      is_public: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
    await queryInterface.addIndex('api_access_rules', ['path_prefix', 'method']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('api_access_rules');
  },
};
