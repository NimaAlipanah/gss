import { query } from './index.js';

/**
 * Additive HRM educational columns on class + staff assignment.
 * Catalog-first: skip ALTER unless the object is missing.
 * Does not create a HRM view — that is out of scope for this service.
 */

type HrmColumnCatalog = {
  oc_rel: string | null;
  csa_rel: string | null;
  oc_school_ownership: boolean;
  oc_organizationtype_id: boolean;
  oc_school_gender: boolean;
  chk_oc_school_ownership: boolean;
  chk_oc_school_gender: boolean;
  csa_employee_id: boolean;
  csa_org_position_code: boolean;
  csa_first_name: boolean;
  csa_last_name: boolean;
  csa_has_hrm_eblagh: boolean;
  csa_personnel_source: boolean;
  csa_staff_origin_kind: boolean;
  chk_csa_personnel_source: boolean;
  chk_csa_staff_origin_kind: boolean;
  idx_csa_staff_origin_kind: boolean;
  idx_csa_employee_id: boolean;
};

function tableConstraintExistsSql(table: string, conname: string): string {
  return `EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'internship'
      AND t.relname = '${table}'
      AND c.conname = '${conname}'
  )`;
}

function columnExistsSql(table: string, column: string): string {
  return `EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'internship'
      AND table_name = '${table}'
      AND column_name = '${column}'
  )`;
}

function indexExistsSql(name: string): string {
  return `EXISTS (
    SELECT 1
    FROM pg_class i
    JOIN pg_namespace n ON n.oid = i.relnamespace
    WHERE n.nspname = 'internship'
      AND i.relkind = 'i'
      AND i.relname = '${name}'
  )`;
}

async function loadHrmColumnCatalog(): Promise<HrmColumnCatalog> {
  const res = await query<HrmColumnCatalog>(`
    SELECT
      to_regclass('internship.operational_classes')::text AS oc_rel,
      to_regclass('internship.class_staff_assignments')::text AS csa_rel,
      ${columnExistsSql('operational_classes', 'school_ownership')} AS oc_school_ownership,
      ${columnExistsSql('operational_classes', 'organizationtype_id')} AS oc_organizationtype_id,
      ${columnExistsSql('operational_classes', 'school_gender')} AS oc_school_gender,
      ${tableConstraintExistsSql('operational_classes', 'chk_oc_school_ownership')} AS chk_oc_school_ownership,
      ${tableConstraintExistsSql('operational_classes', 'chk_oc_school_gender')} AS chk_oc_school_gender,
      ${columnExistsSql('class_staff_assignments', 'employee_id')} AS csa_employee_id,
      ${columnExistsSql('class_staff_assignments', 'org_position_code')} AS csa_org_position_code,
      ${columnExistsSql('class_staff_assignments', 'first_name')} AS csa_first_name,
      ${columnExistsSql('class_staff_assignments', 'last_name')} AS csa_last_name,
      ${columnExistsSql('class_staff_assignments', 'has_hrm_eblagh')} AS csa_has_hrm_eblagh,
      ${columnExistsSql('class_staff_assignments', 'personnel_source')} AS csa_personnel_source,
      ${columnExistsSql('class_staff_assignments', 'staff_origin_kind')} AS csa_staff_origin_kind,
      ${tableConstraintExistsSql('class_staff_assignments', 'chk_csa_personnel_source')} AS chk_csa_personnel_source,
      ${tableConstraintExistsSql('class_staff_assignments', 'chk_csa_staff_origin_kind')} AS chk_csa_staff_origin_kind,
      ${indexExistsSql('idx_csa_staff_origin_kind')} AS idx_csa_staff_origin_kind,
      ${indexExistsSql('idx_csa_employee_id')} AS idx_csa_employee_id
  `);
  return res.rows[0];
}

export async function ensureEducationalClassStaffHrmColumns(): Promise<void> {
  const cat = await loadHrmColumnCatalog();
  if (!cat?.oc_rel) return;

  if (!cat.oc_school_ownership) {
    await query(`
      ALTER TABLE internship.operational_classes
        ADD COLUMN school_ownership TEXT NOT NULL DEFAULT '';
      COMMENT ON COLUMN internship.operational_classes.school_ownership IS
        'government یا non_government از sida2.organizationtype_id در لحظه ذخیره کلاس';
    `);
  }
  if (!cat.oc_organizationtype_id) {
    await query(`
      ALTER TABLE internship.operational_classes
        ADD COLUMN organizationtype_id INTEGER;
      COMMENT ON COLUMN internship.operational_classes.organizationtype_id IS
        'کد نوع سازمان سیدا در لحظه ذخیره کلاس';
    `);
  }
  if (!cat.oc_school_gender) {
    await query(`
      ALTER TABLE internship.operational_classes
        ADD COLUMN school_gender TEXT NOT NULL DEFAULT '';
      COMMENT ON COLUMN internship.operational_classes.school_gender IS
        'جنسیت مرکز: male / female / both از sida2.gendertype';
    `);
  }
  if (!cat.chk_oc_school_ownership) {
    await query(`
      ALTER TABLE internship.operational_classes
        ADD CONSTRAINT chk_oc_school_ownership
        CHECK (school_ownership IN ('', 'government', 'non_government'))
    `);
  }
  if (!cat.chk_oc_school_gender) {
    await query(`
      ALTER TABLE internship.operational_classes
        ADD CONSTRAINT chk_oc_school_gender
        CHECK (school_gender IN ('', 'male', 'female', 'both'))
    `);
  }

  if (!cat.csa_rel) return;

  const csaAdds: string[] = [];
  if (!cat.csa_employee_id) {
    csaAdds.push(`ADD COLUMN employee_id TEXT NOT NULL DEFAULT ''`);
  }
  if (!cat.csa_org_position_code) {
    csaAdds.push(`ADD COLUMN org_position_code TEXT NOT NULL DEFAULT ''`);
  }
  if (!cat.csa_first_name) {
    csaAdds.push(`ADD COLUMN first_name TEXT NOT NULL DEFAULT ''`);
  }
  if (!cat.csa_last_name) {
    csaAdds.push(`ADD COLUMN last_name TEXT NOT NULL DEFAULT ''`);
  }
  if (!cat.csa_has_hrm_eblagh) {
    csaAdds.push(`ADD COLUMN has_hrm_eblagh BOOLEAN NOT NULL DEFAULT false`);
  }
  if (!cat.csa_personnel_source) {
    csaAdds.push(`ADD COLUMN personnel_source TEXT NOT NULL DEFAULT ''`);
  }
  if (!cat.csa_staff_origin_kind) {
    csaAdds.push(`ADD COLUMN staff_origin_kind TEXT NOT NULL DEFAULT ''`);
  }
  if (csaAdds.length > 0) {
    await query(`ALTER TABLE internship.class_staff_assignments ${csaAdds.join(', ')}`);
    if (!cat.csa_employee_id) {
      await query(`
        COMMENT ON COLUMN internship.class_staff_assignments.employee_id IS
          'کد پرسنلی HRM یا ویو غیردولتی در لحظه تخصیص مربی'
      `);
    }
    if (!cat.csa_staff_origin_kind) {
      await query(`
        COMMENT ON COLUMN internship.class_staff_assignments.staff_origin_kind IS
          'guest_teacher | manual_roster | government_hrm | nongov_hrm | nongov_view — snapshot تخصیص'
      `);
    }
  }
  if (!cat.chk_csa_personnel_source) {
    await query(`
      ALTER TABLE internship.class_staff_assignments
        ADD CONSTRAINT chk_csa_personnel_source
        CHECK (personnel_source IN ('', 'hrm_eblagh', 'school_personnel_view'))
    `);
  }
  if (!cat.chk_csa_staff_origin_kind) {
    await query(`
      ALTER TABLE internship.class_staff_assignments
        ADD CONSTRAINT chk_csa_staff_origin_kind
        CHECK (staff_origin_kind IN (
          '', 'guest_teacher', 'manual_roster', 'government_hrm', 'nongov_hrm', 'nongov_view'
        ))
    `);
  }
  if (!cat.idx_csa_staff_origin_kind) {
    await query(`
      CREATE INDEX idx_csa_staff_origin_kind
        ON internship.class_staff_assignments (staff_origin_kind)
        WHERE BTRIM(staff_origin_kind) <> ''
    `);
  }
  if (!cat.idx_csa_employee_id) {
    await query(`
      CREATE INDEX idx_csa_employee_id
        ON internship.class_staff_assignments (employee_id)
        WHERE BTRIM(employee_id) <> ''
    `);
  }
}
