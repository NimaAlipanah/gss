import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';
import FlowInstance from './FlowInstance.model.js';

export type TaskInstanceStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface TaskInstanceAttributes {
  id: string;
  instanceId: string;
  nodeId: string;
  taskKey: string | null;
  assignedRole: string | null;
  assignedUserId: string | null;
  status: TaskInstanceStatus;
  inputData: object;
  outputData: object;
  decision: string | null;
  comment: string | null;
  dueAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskInstanceCreationAttributes
  extends Optional<TaskInstanceAttributes, 'id' | 'taskKey' | 'assignedRole' | 'assignedUserId' | 'status' | 'inputData' | 'outputData' | 'decision' | 'comment' | 'dueAt' | 'startedAt' | 'completedAt' | 'createdAt' | 'updatedAt'> {}

export class TaskInstance extends Model<TaskInstanceAttributes, TaskInstanceCreationAttributes> implements TaskInstanceAttributes {
  declare id: string;
  declare instanceId: string;
  declare nodeId: string;
  declare taskKey: string | null;
  declare assignedRole: string | null;
  declare assignedUserId: string | null;
  declare status: TaskInstanceStatus;
  declare inputData: object;
  declare outputData: object;
  declare decision: string | null;
  declare comment: string | null;
  declare dueAt: Date | null;
  declare startedAt: Date | null;
  declare completedAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

TaskInstance.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    instanceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'instance_id',
      references: {
        model: 'flow_instances',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    nodeId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'node_id',
    },
    taskKey: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'task_key',
    },
    assignedRole: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'assigned_role',
    },
    assignedUserId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'assigned_user_id',
    },
    status: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'OPEN',
    },
    inputData: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
      field: 'input_data',
    },
    outputData: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
      field: 'output_data',
    },
    decision: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    comment: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dueAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'due_at',
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'started_at',
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'completed_at',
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
    tableName: 'task_instances',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['instance_id'] },
      { fields: ['assigned_role', 'status'] },
      { fields: ['status'] },
      { unique: true, fields: ['instance_id', 'node_id'] },
    ],
  }
);

export default TaskInstance;
