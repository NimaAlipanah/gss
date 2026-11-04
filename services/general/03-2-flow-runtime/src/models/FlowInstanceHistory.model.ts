import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';

export interface FlowInstanceHistoryAttributes {
  id: string;
  instanceId: string;
  fromNode: string | null;
  toNode: string | null;
  action: string | null;
  actorId: string | null;
  actorRole: string | null;
  data: object | null;
  createdAt: Date;
}

export interface FlowInstanceHistoryCreationAttributes
  extends Optional<FlowInstanceHistoryAttributes, 'id' | 'fromNode' | 'toNode' | 'action' | 'actorId' | 'actorRole' | 'data' | 'createdAt'> {}

export class FlowInstanceHistory extends Model<FlowInstanceHistoryAttributes, FlowInstanceHistoryCreationAttributes> implements FlowInstanceHistoryAttributes {
  declare id: string;
  declare instanceId: string;
  declare fromNode: string | null;
  declare toNode: string | null;
  declare action: string | null;
  declare actorId: string | null;
  declare actorRole: string | null;
  declare data: object | null;
  declare createdAt: Date;
}

FlowInstanceHistory.init(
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
    fromNode: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'from_node',
    },
    toNode: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'to_node',
    },
    action: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    actorId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'actor_id',
    },
    actorRole: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'actor_role',
    },
    data: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'flow_instance_history',
    timestamps: false,
    underscored: true,
    indexes: [
      { fields: ['instance_id'] },
    ],
  }
);

export default FlowInstanceHistory;
