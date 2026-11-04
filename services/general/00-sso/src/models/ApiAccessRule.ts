import { Model, DataTypes, Optional } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface ApiAccessRuleAttributes {
  id: number;
  path_prefix: string;
  method: string;
  allowed_roles: string[];
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

export type ApiAccessRuleCreationAttributes = Optional<
  ApiAccessRuleAttributes,
  'id' | 'method' | 'allowed_roles' | 'created_at' | 'updated_at'
>;

export class ApiAccessRule
  extends Model<ApiAccessRuleAttributes, ApiAccessRuleCreationAttributes>
  implements ApiAccessRuleAttributes
{
  declare id: number;
  declare path_prefix: string;
  declare method: string;
  declare allowed_roles: string[];
  declare is_public: boolean;
  declare created_at: Date;
  declare updated_at: Date;

  static associate(_models: Record<string, typeof Model>): void {
    // جدول مستقل؛ وابستگی به مدل دیگر ندارد
  }
}

ApiAccessRule.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    path_prefix: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    method: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: '*',
    },
    allowed_roles: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: [],
      get(): string[] {
        const v = this.getDataValue('allowed_roles');
        return Array.isArray(v) ? v : (v ? JSON.parse(v as unknown as string) : []);
      },
    },
    is_public: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize: ssoSequelize,
    tableName: 'api_access_rules',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);
