import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type PersonProfileRequestStatus = 'pending' | 'approved' | 'rejected';

export interface PersonProfileRequestAttributes {
  id: number;
  requester_user_id: number;
  person_rand_id: string;
  or_rand_id: string;
  role_id: number | null;
  branch: string;
  status: PersonProfileRequestStatus;
  reviewed_by_user_id: number | null;
  reviewed_at: Date | null;
  comment: string | null;
  created_at: Date;
  updated_at: Date;
}

export type PersonProfileRequestCreationAttributes = Optional<
  PersonProfileRequestAttributes,
  'id' | 'role_id' | 'status' | 'reviewed_by_user_id' | 'reviewed_at' | 'comment' | 'created_at' | 'updated_at'
>;

export class PersonProfileRequest extends Model<PersonProfileRequestAttributes, PersonProfileRequestCreationAttributes> implements PersonProfileRequestAttributes {
  declare id: number;
  declare requester_user_id: number;
  declare person_rand_id: string;
  declare or_rand_id: string;
  declare role_id: number | null;
  declare branch: string;
  declare status: PersonProfileRequestStatus;
  declare reviewed_by_user_id: number | null;
  declare reviewed_at: Date | null;
  declare comment: string | null;
  declare created_at: Date;
  declare updated_at: Date;
}

PersonProfileRequest.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    requester_user_id: { type: DataTypes.INTEGER, allowNull: false },
    person_rand_id: { type: DataTypes.STRING(255), allowNull: false },
    or_rand_id: { type: DataTypes.STRING(255), allowNull: false },
    role_id: { type: DataTypes.INTEGER, allowNull: true },
    branch: { type: DataTypes.STRING(255), allowNull: false, defaultValue: 'default' },
    status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'pending' },
    reviewed_by_user_id: { type: DataTypes.INTEGER, allowNull: true },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
    comment: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'person_profile_requests', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' }
);
