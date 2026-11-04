import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface IamOrganPathAttributes {
  id: number;
  path: string;
  title: string | null;
  created_at: Date;
  updated_at: Date;
}

export type IamOrganPathCreationAttributes = Optional<
  IamOrganPathAttributes,
  'id' | 'title' | 'created_at' | 'updated_at'
>;

export class IamOrganPath extends Model<IamOrganPathAttributes, IamOrganPathCreationAttributes> implements IamOrganPathAttributes {
  declare id: number;
  declare path: string;
  declare title: string | null;
  declare created_at: Date;
  declare updated_at: Date;
}

IamOrganPath.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    path: { type: DataTypes.STRING(512), allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'iam_organ_paths', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' }
);
