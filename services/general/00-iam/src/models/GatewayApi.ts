import { Model, DataTypes, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface GatewayApiAttributes {
  id: number;
  path: string;
  method: string;
  is_enabled: boolean;
  first_seen_at: Date | null;
  last_seen_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type GatewayApiCreationAttributes = Optional<
  GatewayApiAttributes,
  'id' | 'is_enabled' | 'first_seen_at' | 'last_seen_at' | 'created_at' | 'updated_at'
>;

export class GatewayApi
  extends Model<GatewayApiAttributes, GatewayApiCreationAttributes>
  implements GatewayApiAttributes
{
  declare id: number;
  declare path: string;
  declare method: string;
  declare is_enabled: boolean;
  declare first_seen_at: Date | null;
  declare last_seen_at: Date | null;
  declare created_at: Date;
  declare updated_at: Date;
}

GatewayApi.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    path: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    method: {
      type: DataTypes.STRING(16),
      allowNull: false,
    },
    is_enabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    first_seen_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    last_seen_at: {
      type: DataTypes.DATE,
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
    tableName: 'gateway_apis',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [{ unique: true, fields: ['path', 'method'] }],
  }
);
