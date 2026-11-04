'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const [existingSso] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/sso' LIMIT 1`
    );
    if (existingSso.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/sso',
          method: '*',
          allowed_roles: JSON.stringify([]),
          is_public: true,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    const [existingEntity] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/entity-core' LIMIT 1`
    );
    if (existingEntity.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/entity-core',
          method: '*',
          allowed_roles: JSON.stringify(['admin', 'entity-editor']),
          is_public: false,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    const [existingIdp] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/idp' LIMIT 1`
    );
    if (existingIdp.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/idp',
          method: '*',
          allowed_roles: JSON.stringify(['admin']),
          is_public: false,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    const [existingBaseEntity] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/base-entity' LIMIT 1`
    );
    if (existingBaseEntity.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/base-entity',
          method: '*',
          allowed_roles: JSON.stringify(['admin', 'entity-editor']),
          is_public: true,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    const [existingIam] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/iam' LIMIT 1`
    );
    if (existingIam.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/iam',
          method: '*',
          allowed_roles: JSON.stringify(['admin', 'iam-admin']),
          is_public: false,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    // flow-admin: استودیو فلو — مطابق نوتیشن IAM
    const flowAdminRoles = ['admin', 'workflow-admin', 'apps.workflow.roles.workflow-admin', 'apps.final.roles.app-manager'];
    const [existingFlowAdmin] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/flow-admin' LIMIT 1`
    );
    if (existingFlowAdmin.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/flow-admin',
          method: '*',
          allowed_roles: JSON.stringify(flowAdminRoles),
          is_public: false,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    // flow-runtime و exam-centers: نقش‌ها مطابق IAM (roleSpec بدون @)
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
    const [existingFlowRuntime] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/flow-runtime' LIMIT 1`
    );
    if (existingFlowRuntime.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/flow-runtime',
          method: '*',
          allowed_roles: JSON.stringify(flowRuntimeRoles),
          is_public: false,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }

    // exam-centers: سرویس بیزینس مراکز آزمون
    const [existingExamCenters] = await queryInterface.sequelize.query(
      `SELECT id FROM api_access_rules WHERE path_prefix = '/api/v1/exam-centers' LIMIT 1`
    );
    if (existingExamCenters.length === 0) {
      await queryInterface.bulkInsert('api_access_rules', [
        {
          path_prefix: '/api/v1/exam-centers',
          method: '*',
          allowed_roles: JSON.stringify(flowRuntimeRoles),
          is_public: false,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('api_access_rules', {
      path_prefix: [
        '/api/v1/sso',
        '/api/v1/entity-core',
        '/api/v1/idp',
        '/api/v1/base-entity',
        '/api/v1/iam',
        '/api/v1/flow-admin',
        '/api/v1/flow-runtime',
        '/api/v1/exam-centers',
      ],
    });
  },
};
