'use strict';

/**
 * درج قوانین دسترسی Gateway برای flow-admin، flow-runtime و exam-centers.
 * دسترسی در لایه Gateway کنترل می‌شود؛ سرویس‌ها پارامتریک کار می‌کنند (X-User-Id, X-User-Roles).
 */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    // نقش‌ها مطابق IAM: نام (نوتیشن) از جدول roles — roleSpec بدون @
    const flowAdminRoles = ['admin', 'workflow-admin', 'apps.workflow.roles.workflow-admin', 'apps.final.roles.app-manager'];
    const flowRuntimeRoles = [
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

    const [flowAdmin] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/flow-admin' LIMIT 1`
    );
    if (!flowAdmin.length) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/flow-admin',
          method: '*',
          allowed_roles: JSON.stringify(flowAdminRoles),
          is_public: false,
          created_at: now,
          updated_at: now,
        },
      ]);
    }

    const [flowRuntime] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/flow-runtime' LIMIT 1`
    );
    if (!flowRuntime.length) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/flow-runtime',
          method: '*',
          allowed_roles: JSON.stringify(flowRuntimeRoles),
          is_public: false,
          created_at: now,
          updated_at: now,
        },
      ]);
    }

    const [examCenters] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/exam-centers' LIMIT 1`
    );
    if (!examCenters.length) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/exam-centers',
          method: '*',
          allowed_roles: JSON.stringify(flowRuntimeRoles),
          is_public: false,
          created_at: now,
          updated_at: now,
        },
      ]);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('api_access_rules', {
      path_prefix: ['/api/v1/flow-admin', '/api/v1/flow-runtime', '/api/v1/exam-centers'],
    });
  },
};
