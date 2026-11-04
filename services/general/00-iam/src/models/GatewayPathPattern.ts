import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface GatewayPathPatternAttributes {
  id: number;
  prefix: string;
  param_name: string;
  sort_order: number | null;
  created_at: Date;
  updated_at: Date;
}

export type GatewayPathPatternCreationAttributes = Optional<
  GatewayPathPatternAttributes,
  'id' | 'sort_order' | 'created_at' | 'updated_at'
>;

export class GatewayPathPattern
  extends Model<GatewayPathPatternAttributes, GatewayPathPatternCreationAttributes>
  implements GatewayPathPatternAttributes
{
  declare id: number;
  declare prefix: string;
  declare param_name: string;
  declare sort_order: number | null;
  declare created_at: Date;
  declare updated_at: Date;
}

GatewayPathPattern.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    prefix: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    param_name: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    sort_order: {
      type: DataTypes.INTEGER,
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
    sequelize,
    tableName: 'gateway_path_patterns',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);
