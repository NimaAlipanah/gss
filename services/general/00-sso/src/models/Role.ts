import { Model, DataTypes, Optional } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface RoleAttributes {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

export type RoleCreationAttributes = Optional<
  RoleAttributes,
  'id' | 'title' | 'description' | 'created_at' | 'updated_at'
>;

export class Role extends Model<RoleAttributes, RoleCreationAttributes> implements RoleAttributes {
  declare id: number;
  declare name: string;
  declare title: string | null;
  declare description: string | null;
  declare created_at: Date;
  declare updated_at: Date;

  static associate(models: Record<string, typeof Model>): void {
    Role.belongsToMany(models.User as any, {
      through: models.UserRole as any,
      foreignKey: 'role_id',
      otherKey: 'user_id',
    });
    Role.hasMany(models.UserRole as any, { foreignKey: 'role_id' });
  }
}

Role.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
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
    tableName: 'roles',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);
