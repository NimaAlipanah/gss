import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';

export type RuleSpecStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface RuleSpecAttributes {
  id: string;
  workspaceId: string;
  key: string;
  version: number;
  status: RuleSpecStatus;
  name: string | null;
  description: string | null;
  spec: object;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RuleSpecCreationAttributes
  extends Optional<RuleSpecAttributes, 'id' | 'workspaceId' | 'version' | 'status' | 'name' | 'description' | 'createdBy' | 'createdAt' | 'updatedAt'> {}

export class RuleSpec extends Model<RuleSpecAttributes, RuleSpecCreationAttributes> implements RuleSpecAttributes {
  declare id: string;
  declare workspaceId: string;
  declare key: string;
  declare version: number;
  declare status: RuleSpecStatus;
  declare name: string | null;
  declare description: string | null;
  declare spec: object;
  declare createdBy: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

RuleSpec.init(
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
    tableName: 'rule_specs',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['workspace_id'] },
      { fields: ['key'] },
      { fields: ['status'] },
      { unique: true, fields: ['workspace_id', 'key', 'version'] },
    ],
  }
);

export default RuleSpec;
