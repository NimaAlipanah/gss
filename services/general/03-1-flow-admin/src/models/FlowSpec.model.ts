import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';

export type FlowSpecStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface FlowSpecAttributes {
  id: string;
  workspaceId: string;
  key: string;
  version: number;
  status: FlowSpecStatus;
  name: string | null;
  description: string | null;
  domain: string;
  spec: object;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowSpecCreationAttributes
  extends Optional<FlowSpecAttributes, 'id' | 'workspaceId' | 'version' | 'status' | 'name' | 'description' | 'domain' | 'createdBy' | 'createdAt' | 'updatedAt'> {}

export class FlowSpec extends Model<FlowSpecAttributes, FlowSpecCreationAttributes> implements FlowSpecAttributes {
  declare id: string;
  declare workspaceId: string;
  declare key: string;
  declare version: number;
  declare status: FlowSpecStatus;
  declare name: string | null;
  declare description: string | null;
  declare domain: string;
  declare spec: object;
  declare createdBy: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

FlowSpec.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    workspaceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'workspace_id',
    },
    key: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    status: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'DRAFT',
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    domain: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: 'default',
    },
    spec: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    createdBy: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'created_by',
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'created_at',
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'updated_at',
    },
  },
  {
    sequelize,
    tableName: 'flow_specs',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['workspace_id'] },
      { fields: ['key'] },
      { fields: ['status'] },
      { fields: ['domain'] },
      { unique: true, fields: ['workspace_id', 'key', 'version'] },
    ],
  }
);

export default FlowSpec;
