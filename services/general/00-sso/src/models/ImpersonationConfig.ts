import { Model, DataTypes } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface ImpersonationConfigAttributes {
  id: number;
  enabled: boolean;
  ttl_minutes: number;
  allowed_actor_role_branches: string[];
  required_actor_org_path: string;
  updated_at: Date;
  updated_by_user_id: number | null;
}

export class ImpersonationConfig extends Model<ImpersonationConfigAttributes> implements ImpersonationConfigAttributes {
  declare id: number;
  declare enabled: boolean;
  declare ttl_minutes: number;
  declare allowed_actor_role_branches: string[];
  declare required_actor_org_path: string;
  declare updated_at: Date;
  declare updated_by_user_id: number | null;
}

ImpersonationConfig.init(
  {
    id: { type: DataTypes.SMALLINT, primaryKey: true, defaultValue: 1 },
    enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ttl_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
    allowed_actor_role_branches: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: ['apps.pre-register.roles.app-manager'],
    },
    required_actor_org_path: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'IR2O2' },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_by_user_id: { type: DataTypes.BIGINT, allowNull: true },
  },
  {
    sequelize: ssoSequelize,
    tableName: 'impersonation_config',
    underscored: true,
    timestamps: false,
  },
);
