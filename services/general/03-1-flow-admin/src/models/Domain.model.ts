import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';

export interface DomainAttributes {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  basename: string;
  config: object;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DomainCreationAttributes
  extends Optional<DomainAttributes, 'workspaceId' | 'description' | 'config' | 'isActive' | 'createdAt' | 'updatedAt'> {}

export class Domain extends Model<DomainAttributes, DomainCreationAttributes> implements DomainAttributes {
  declare id: string;
  declare workspaceId: string;
  declare name: string;
  declare description: string | null;
  declare basename: string;
  declare config: object;
  declare isActive: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
}

Domain.init(
  {
    id: {
      type: DataTypes.STRING(100),
      primaryKey: true,
    },
    workspaceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'workspace_id',
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    basename: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    config: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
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
    tableName: 'domains',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['workspace_id'] },
      { unique: true, fields: ['workspace_id', 'id'] },
    ],
  }
);

export default Domain;
