import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';

export type TaskSpecStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface TaskSpecAttributes {
  id: string;
  workspaceId: string;
  key: string;
  version: number;
  status: TaskSpecStatus;
  name: string | null;
  description: string | null;
  taskType: string;
  spec: object;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskSpecCreationAttributes
  extends Optional<TaskSpecAttributes, 'id' | 'workspaceId' | 'version' | 'status' | 'name' | 'description' | 'spec' | 'createdBy' | 'createdAt' | 'updatedAt'> {}

export class TaskSpec extends Model<TaskSpecAttributes, TaskSpecCreationAttributes> implements TaskSpecAttributes {
  declare id: string;
  declare workspaceId: string;
  declare key: string;
  declare version: number;
  declare status: TaskSpecStatus;
  declare name: string | null;
  declare description: string | null;
  declare taskType: string;
  declare spec: object;
  declare createdBy: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

TaskSpec.init(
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
    taskType: {
      type: DataTypes.STRING(50),
      allowNull: false,
      field: 'task_type',
    },
    spec: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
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
    tableName: 'task_specs',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['workspace_id'] },
      { fields: ['key'] },
      { fields: ['status'] },
      { fields: ['task_type'] },
      { unique: true, fields: ['workspace_id', 'key', 'version'] },
    ],
  }
);

export default TaskSpec;
