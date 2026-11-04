'use strict';

/**
 * Add Gateway API access rule for flow-monitor service.
 * flow-monitor is a monitoring facade and follows flow-runtime access roles.
 */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const allowedRoles = [
      'admin',
      'workflow-admin',
      'apps.workflow.roles.workflow-admin',
      'apps.final.roles.app-manager',
      'apps.final.roles.sanjesh-expert',
      'apps.final.roles.asset-expert',
      'apps.final.roles.protection-expert',
      'apps.final.roles.performance-evaluation-expert',
      'apps.final.roles.it-expert',
      'apps.final.roles.head-region',
    ];

    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/flow-monitor' LIMIT 1`,
    );
    if (!existing.length) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/flow-monitor',
          method: '*',
          allowed_roles: JSON.stringify(allowedRoles),
          is_public: false,
          created_at: now,
          updated_at: now,
        },
      ]);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('api_access_rules', {
      path_prefix: '/api/v1/flow-monitor',
    });
  },
};
