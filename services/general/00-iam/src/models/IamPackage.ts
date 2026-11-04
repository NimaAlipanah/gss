import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface IamPackageAttributes {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

export type IamPackageCreationAttributes = Optional<
  IamPackageAttributes,
  'id' | 'title' | 'description' | 'created_at' | 'updated_at'
>;

export class IamPackage extends Model<IamPackageAttributes, IamPackageCreationAttributes> implements IamPackageAttributes {
  declare id: number;
  declare name: string;
  declare title: string | null;
  declare description: string | null;
  declare created_at: Date;
  declare updated_at: Date;
}

IamPackage.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'iam_packages', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' }
);
