import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface IamAppAttributes {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
  /** لیست نوتیشن نقش‌های مرتبط با این اپ (اختیاری) */
  related_roles: string[] | null;
  created_at: Date;
  updated_at: Date;
}

export type IamAppCreationAttributes = Optional<
  IamAppAttributes,
  'id' | 'title' | 'description' | 'related_roles' | 'created_at' | 'updated_at'
>;

export class IamApp extends Model<IamAppAttributes, IamAppCreationAttributes> implements IamAppAttributes {
  declare id: number;
  declare name: string;
  declare title: string | null;
  declare description: string | null;
  declare related_roles: string[] | null;
  declare created_at: Date;
  declare updated_at: Date;
}

IamApp.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    related_roles: { type: DataTypes.JSONB, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'iam_apps', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: 'updated_at' }
);
