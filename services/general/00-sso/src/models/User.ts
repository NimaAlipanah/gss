import { Model, DataTypes, Optional, literal } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface UserAttributes {
  id: number;
  ucid: string;
  rev_seq: number;
  status: number;
  persons_ucid: string;
  password_hash: string;
  display_name: string | null;
  created_at: Date;
  updated_at: Date;
}

export type UserCreationAttributes = Optional<
  UserAttributes,
  'id' | 'ucid' | 'rev_seq' | 'status' | 'display_name' | 'created_at' | 'updated_at'
>;

export class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  declare id: number;
  declare ucid: string;
  declare rev_seq: number;
  declare status: number;
  declare persons_ucid: string;
  declare password_hash: string;
  declare display_name: string | null;
  declare created_at: Date;
  declare updated_at: Date;

  static associate(models: Record<string, typeof Model>): void {
    User.belongsToMany(models.Role as any, {
      through: models.UserRole as any,
      foreignKey: 'user_id',
      otherKey: 'role_id',
    });
    User.hasMany(models.UserRole as any, { foreignKey: 'user_id' });
    User.hasMany(models.Session as any, { foreignKey: 'user_id' });
    User.belongsTo(models.Persons as any, { foreignKey: 'persons_ucid', targetKey: 'rand_id', as: 'Person' });
  }
}

User.init(
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    ucid: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: literal('rand_id()'),
      unique: true,
    },
    rev_seq: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: 1,
    },
    status: {
      type: DataTypes.SMALLINT,
      allowNull: false,
    },
    persons_ucid: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    display_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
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
    tableName: 'users',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);
