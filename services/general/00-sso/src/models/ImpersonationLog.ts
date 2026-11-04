import { Model, DataTypes, Optional } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface ImpersonationLogAttributes {
  id: number;
  actor_user_id: number | null;
  actor_persons_ucid: string;
  actor_username: string | null;
  actor_display_name: string | null;
  actor_roles: string[];
  target_user_id: number | null;
  target_persons_ucid: string;
  target_natcode: string;
  target_username: string | null;
  target_display_name: string | null;
  target_roles: string[];
  app: string;
  active_role: string | null;
  reason: string;
  ttl_minutes: number;
  started_at: Date;
  expires_at: Date;
  ended_at: Date | null;
  end_reason: string | null;
  ip_address: string | null;
  user_agent: string | null;
}

export type ImpersonationLogCreationAttributes = Optional<
  ImpersonationLogAttributes,
  | 'id'
  | 'actor_user_id'
  | 'actor_username'
  | 'actor_display_name'
  | 'actor_roles'
  | 'target_user_id'
  | 'target_username'
  | 'target_display_name'
  | 'target_roles'
  | 'active_role'
  | 'reason'
  | 'started_at'
  | 'ended_at'
  | 'end_reason'
  | 'ip_address'
  | 'user_agent'
>;

export class ImpersonationLog
  extends Model<ImpersonationLogAttributes, ImpersonationLogCreationAttributes>
  implements ImpersonationLogAttributes
{
  declare id: number;
  declare actor_user_id: number | null;
  declare actor_persons_ucid: string;
  declare actor_username: string | null;
  declare actor_display_name: string | null;
  declare actor_roles: string[];
  declare target_user_id: number | null;
  declare target_persons_ucid: string;
  declare target_natcode: string;
  declare target_username: string | null;
  declare target_display_name: string | null;
  declare target_roles: string[];
  declare app: string;
  declare active_role: string | null;
  declare reason: string;
  declare ttl_minutes: number;
  declare started_at: Date;
  declare expires_at: Date;
  declare ended_at: Date | null;
  declare end_reason: string | null;
  declare ip_address: string | null;
  declare user_agent: string | null;
}

ImpersonationLog.init(
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    actor_user_id: { type: DataTypes.BIGINT, allowNull: true },
    actor_persons_ucid: { type: DataTypes.TEXT, allowNull: false },
    actor_username: { type: DataTypes.TEXT, allowNull: true },
    actor_display_name: { type: DataTypes.TEXT, allowNull: true },
    actor_roles: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    target_user_id: { type: DataTypes.BIGINT, allowNull: true },
    target_persons_ucid: { type: DataTypes.TEXT, allowNull: false },
    target_natcode: { type: DataTypes.TEXT, allowNull: false },
    target_username: { type: DataTypes.TEXT, allowNull: true },
    target_display_name: { type: DataTypes.TEXT, allowNull: true },
    target_roles: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    app: { type: DataTypes.TEXT, allowNull: false },
    active_role: { type: DataTypes.TEXT, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'HQ_PILOT_TEST' },
    ttl_minutes: { type: DataTypes.INTEGER, allowNull: false },
    started_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    ended_at: { type: DataTypes.DATE, allowNull: true },
    end_reason: { type: DataTypes.TEXT, allowNull: true },
    ip_address: { type: DataTypes.TEXT, allowNull: true },
    user_agent: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    sequelize: ssoSequelize,
    tableName: 'impersonation_log',
    underscored: true,
    timestamps: false,
  },
);
