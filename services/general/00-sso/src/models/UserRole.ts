import { Model, DataTypes, Optional } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface UserRoleAttributes {
  id: number;
  user_id: number;
  role_id: number;
  created_at: Date;
  updated_at: Date;
}

export type UserRoleCreationAttributes = Optional<
  UserRoleAttributes,
  'id' | 'created_at' | 'updated_at'
>;

export class UserRole
  extends Model<UserRoleAttributes, UserRoleCreationAttributes>
  implements UserRoleAttributes
{
  declare id: number;
  declare user_id: number;
  declare role_id: number;
  declare created_at: Date;
  declare updated_at: Date;

  static associate(models: Record<string, typeof Model>): void {
    UserRole.belongsTo(models.User as any, { foreignKey: 'user_id' });
    UserRole.belongsTo(models.Role as any, { foreignKey: 'role_id' });
  }
}

UserRole.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    role_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'roles', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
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
    tableName: 'user_roles',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);
