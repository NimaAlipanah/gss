import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type ProfileAssignAuditActionType = 'direct_assign' | 'approve';

export interface ProfileAssignAuditAttributes {
  id: number;
  actor_user_id: number;
  action_type: ProfileAssignAuditActionType;
  person_rand_id: string;
  or_rand_id: string;
  branch: string;
  request_id: number | null;
  created_at: Date;
}

export type ProfileAssignAuditCreationAttributes = Optional<
  ProfileAssignAuditAttributes,
  'id' | 'request_id' | 'created_at'
>;

export class ProfileAssignAudit extends Model<ProfileAssignAuditAttributes, ProfileAssignAuditCreationAttributes> implements ProfileAssignAuditAttributes {
  declare id: number;
  declare actor_user_id: number;
  declare action_type: ProfileAssignAuditActionType;
  declare person_rand_id: string;
  declare or_rand_id: string;
  declare branch: string;
  declare request_id: number | null;
  declare created_at: Date;
}

ProfileAssignAudit.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    actor_user_id: { type: DataTypes.INTEGER, allowNull: false },
    action_type: { type: DataTypes.STRING(32), allowNull: false },
    person_rand_id: { type: DataTypes.STRING(255), allowNull: false },
    or_rand_id: { type: DataTypes.STRING(255), allowNull: false },
    branch: { type: DataTypes.STRING(255), allowNull: false, defaultValue: 'default' },
    request_id: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'profile_assign_audit', underscored: true, timestamps: false }
);
