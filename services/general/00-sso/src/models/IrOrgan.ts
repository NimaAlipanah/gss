import { Model, DataTypes, Optional, literal } from 'sequelize';
import { baseEntitySequelize } from '../config/database';

export interface IrOrgansAttributes {
  row_id: string | null;
  rand_id: string;
  rev_seq: number;
  cr: Date;
  up: Date;
  status: number;
  name: string | null;
  path: string | null;
  meta: Record<string, unknown> | null;
}

export type IrOrgansCreationAttributes = Optional<
  IrOrgansAttributes,
  'row_id' | 'rand_id' | 'rev_seq' | 'cr' | 'up' | 'name' | 'path' | 'meta'
>;

/**
 * جدول: entity.ir_organs
 * نوع(های) موجودیت: organ
 * - organ: موجودیت پایه
 */
export class IrOrgans extends Model<IrOrgansAttributes, IrOrgansCreationAttributes> implements IrOrgansAttributes {
  declare row_id: string | null;
  declare rand_id: string;
  declare rev_seq: number;
  declare cr: Date;
  declare up: Date;
  declare name: string | null;
  declare status: number;
  declare path: string | null;
  declare meta: Record<string, unknown> | null;

  static associate(models: Record<string, typeof Model>): void {
    // وابستگی‌ها از روابط موجودیت تولید نشد
  }
}

IrOrgans.init(
  {
    row_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      primaryKey: true,
      autoIncrement: true,
    },
    rand_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      defaultValue: literal('rand_id()'),
    },
    rev_seq: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: 1,
    },
    cr: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    up: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    status: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    path: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    meta: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
  },
  {
    sequelize: baseEntitySequelize,
    modelName: 'IrOrgans',
    schema: 'entity',
    tableName: 'ir_organs',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
);
