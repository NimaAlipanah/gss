import { Model, DataTypes, Optional } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface FrontendAccessSectionAttributes {
  id: number;
  frontend_slug: string;
  section_key: string;
  path_full: string | null;
  label: string | null;
  sort_order: number;
  /** نقش‌های IAM که به این بخش دسترسی دارند. خالی = همه (یا مطابق قوانین اپ). */
  allowed_roles: string[];
  created_at: Date;
  updated_at: Date;
}

export type FrontendAccessSectionCreationAttributes = Optional<
  FrontendAccessSectionAttributes,
  'id' | 'path_full' | 'label' | 'sort_order' | 'allowed_roles' | 'created_at' | 'updated_at'
>;

/**
 * یک «بخش» فرانت (صفحه/مسیر) که از entity-core ایمپورت شده و در IAM نقش‌ها به آن map می‌شوند.
 */
export class FrontendAccessSection extends Model<
  FrontendAccessSectionAttributes,
  FrontendAccessSectionCreationAttributes
> implements FrontendAccessSectionAttributes {
  declare id: number;
  declare frontend_slug: string;
  declare section_key: string;
  declare path_full: string | null;
  declare label: string | null;
  declare sort_order: number;
  declare allowed_roles: string[];
  declare created_at: Date;
  declare updated_at: Date;
}

FrontendAccessSection.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    frontend_slug: { type: DataTypes.STRING(255), allowNull: false },
    section_key: { type: DataTypes.STRING(512), allowNull: false },
    path_full: { type: DataTypes.STRING(512), allowNull: true },
    label: { type: DataTypes.STRING(255), allowNull: true },
    sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    allowed_roles: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: () => [],
      get(this: FrontendAccessSection): string[] {
        const v = this.getDataValue('allowed_roles');
        return Array.isArray(v) ? v : [];
      },
    },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    sequelize: ssoSequelize,
    tableName: 'frontend_access_sections',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [{ unique: true, fields: ['frontend_slug', 'section_key'] }],
  }
);
