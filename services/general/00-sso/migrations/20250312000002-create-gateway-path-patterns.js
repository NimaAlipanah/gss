'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('gateway_path_patterns', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      prefix: {
        type: Sequelize.STRING(512),
        allowNull: false,
      },
      param_name: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      sort_order: {
        type: Sequelize.INTEGER,
        allowNull: true,
        defaultValue: 0,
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
    await queryInterface.addIndex('gateway_path_patterns', ['prefix'], { unique: true });

    await queryInterface.bulkInsert('gateway_path_patterns', [
      { prefix: '/api/v1/base-entity/persons/', param_name: 'personId', sort_order: 1, created_at: new Date(), updated_at: new Date() },
      { prefix: '/api/v1/base-entity/units/', param_name: 'unitId', sort_order: 2, created_at: new Date(), updated_at: new Date() },
      { prefix: '/api/v1/base-entity/organs/', param_name: 'organId', sort_order: 3, created_at: new Date(), updated_at: new Date() },
      { prefix: '/api/v1/iam/gateway-apis/', param_name: 'apiId', sort_order: 4, created_at: new Date(), updated_at: new Date() },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('gateway_path_patterns');
  },
};
