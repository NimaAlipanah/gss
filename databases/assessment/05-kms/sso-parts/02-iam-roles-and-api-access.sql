-- 02-iam-roles-and-api-access.sql
-- 7 user roles @IR2O2 + flow_runtime_internal for /internal/* (not user-facing)
-- api_access_rules: exactly one INSERT per openapi operation (default-deny 403)

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.system_admin', 'مدیر سیستم KMS', 'مدیر سیستم KMS', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.system_admin');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.knowledge_manager', 'مدیر دانش', 'مدیر دانش', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.knowledge_manager');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.kms_team_manager', 'مدیر تیم مدیریت دانش ستاد', 'مدیر تیم مدیریت دانش ستاد', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.kms_team_manager');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.kms_team_member', 'عضو تیم مدیریت دانش', 'عضو تیم مدیریت دانش', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.kms_team_member');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.expert', 'خبره / داور', 'خبره / داور', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.expert');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.author', 'ثبت‌کننده دانش', 'ثبت‌کننده دانش', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.author');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.reader', 'مخاطب دانش', 'مخاطب دانش', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.reader');

INSERT INTO roles (name, title, description, created_at, updated_at)
SELECT 'apps.kms.roles.flow_runtime_internal', 'نقش سیستمی کال‌بک Flow Runtime (غیرقابل تخصیص به کاربر عادی)', 'نقش سیستمی کال‌بک Flow Runtime (غیرقابل تخصیص به کاربر عادی)', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'apps.kms.roles.flow_runtime_internal');

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge', 'GET', '["apps.kms.roles.author@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge', 'POST', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/search', 'GET', '["apps.kms.roles.reader@IR2O2","apps.kms.roles.author@IR2O2","apps.kms.roles.expert@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/search' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}', 'GET', '["apps.kms.roles.author@IR2O2","apps.kms.roles.expert@IR2O2","apps.kms.roles.reader@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}', 'PUT', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}' AND method = 'PUT'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/submit', 'POST', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/submit' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/resubmit', 'POST', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/resubmit' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/similar', 'GET', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/similar' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/transfer-level', 'POST', '["apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/transfer-level' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/lifecycle/extend', 'POST', '["apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/lifecycle/extend' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/lifecycle/archive', 'POST', '["apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/lifecycle/archive' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/lifecycle/replace', 'POST', '["apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/lifecycle/replace' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/participants/inquire', 'POST', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/participants/inquire' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/participants/confirm', 'POST', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/participants/confirm' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reviews/inbox', 'GET', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reviews/inbox' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reviews/manager-inbox', 'GET', '["apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reviews/manager-inbox' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reviews/{knowledgeId}', 'GET', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reviews/{knowledgeId}' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reviews/{knowledgeId}/decide', 'POST', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reviews/{knowledgeId}/decide' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/branches', 'GET', '["apps.kms.roles.author@IR2O2","apps.kms.roles.kms_team_member@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/branches' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/branches', 'POST', '["apps.kms.roles.author@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/branches' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/branches/pending', 'GET', '["apps.kms.roles.kms_team_member@IR2O2","apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/branches/pending' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/branches/{id}/approve', 'POST', '["apps.kms.roles.kms_team_member@IR2O2","apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/branches/{id}/approve' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/branches/{id}/reject', 'POST', '["apps.kms.roles.kms_team_member@IR2O2","apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/branches/{id}/reject' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/ratings', 'POST', '["apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/ratings' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/comments', 'POST', '["apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/comments' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge/{id}/content-reports', 'POST', '["apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge/{id}/content-reports' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/comments/inbox', 'GET', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/comments/inbox' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/comments/{id}/moderate', 'POST', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/comments/{id}/moderate' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/comments/{id}/react', 'POST', '["apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/comments/{id}/react' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/content-reports/inbox', 'GET', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/content-reports/inbox' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/content-reports/{id}/decide', 'POST', '["apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/content-reports/{id}/decide' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/settings', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/settings' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/settings/{key}', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/settings/{key}' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/settings/{key}', 'PUT', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/settings/{key}' AND method = 'PUT'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/settings/{key}/lock', 'POST', '["apps.kms.roles.system_admin@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/settings/{key}/lock' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/settings/{key}/rollback', 'POST', '["apps.kms.roles.system_admin@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/settings/{key}/rollback' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-01', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-01' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-02', 'GET', '["apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.kms_team_member@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-02' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-03', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-03' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-04', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-04' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-05', 'GET', '["apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.kms_team_member@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-05' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-06', 'GET', '["apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.kms_team_member@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-06' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-07', 'GET', '["apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.system_admin@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-07' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-08', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-08' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/rep-09', 'GET', '["apps.kms.roles.system_admin@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/rep-09' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/reports/{reportId}/export', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/reports/{reportId}/export' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/training-docs', 'GET', '["apps.kms.roles.expert@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/training-docs' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/training-docs', 'POST', '["apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/training-docs' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/training-docs/{id}', 'GET', '["apps.kms.roles.expert@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/training-docs/{id}' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/training-docs/{id}/status', 'POST', '["apps.kms.roles.kms_team_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/training-docs/{id}/status' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/files', 'POST', '["apps.kms.roles.author@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.reader@IR2O2","apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/files' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/files/{id}', 'GET', '["apps.kms.roles.author@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.reader@IR2O2","apps.kms.roles.expert@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/files/{id}' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/notifications', 'GET', '["apps.kms.roles.author@IR2O2","apps.kms.roles.expert@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_member@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.system_admin@IR2O2","apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/notifications' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/notifications/{id}/read', 'POST', '["apps.kms.roles.author@IR2O2","apps.kms.roles.expert@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.kms_team_member@IR2O2","apps.kms.roles.kms_team_manager@IR2O2","apps.kms.roles.system_admin@IR2O2","apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/notifications/{id}/read' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/rating-reasons', 'GET', '["apps.kms.roles.reader@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/rating-reasons' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/knowledge-types', 'GET', '["apps.kms.roles.author@IR2O2","apps.kms.roles.knowledge_manager@IR2O2","apps.kms.roles.system_admin@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/knowledge-types' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/migration/import', 'POST', '["apps.kms.roles.system_admin@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/migration/import' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/migration/records', 'GET', '["apps.kms.roles.system_admin@IR2O2","apps.kms.roles.knowledge_manager@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/migration/records' AND method = 'GET'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/knowledge-submitted', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/knowledge-submitted' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/review-decided', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/review-decided' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/branch-decided', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/branch-decided' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/comment-moderated', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/comment-moderated' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/content-report-decided', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/content-report-decided' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/lifecycle-transition', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/lifecycle-transition' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/training-doc-status', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/training-doc-status' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/jobs/{jobId}/run', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/jobs/{jobId}/run' AND method = 'POST'
);

-- B-46 (sprint-a1): Path-A flow callbacks — same internal secret + role as above
INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/round-entered', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/round-entered' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/publish-applied', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/publish-applied' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/merge-applied', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/merge-applied' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/expert-replaced', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/expert-replaced' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/km-queue-opened', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/km-queue-opened' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/km-expert-limit-decided', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/km-expert-limit-decided' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/correction-deadline', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/correction-deadline' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/majority-resolved', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/majority-resolved' AND method = 'POST'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT '/api/v1/kms/internal/flow/sla-event', 'POST', '["apps.kms.roles.flow_runtime_internal@IR2O2"]'::jsonb, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/kms/internal/flow/sla-event' AND method = 'POST'
);

