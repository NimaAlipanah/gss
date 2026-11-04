import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../db/sequelize.js';

export type FlowInstanceStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'SUSPENDED';

export interface FlowInstanceAttributes {
  id: string;
  workspaceId: string;
  flowKey: string;
  flowVersion: number;
  subjectType: string;
  subjectId: string;
  currentNode: string;
  status: FlowInstanceStatus;
  orgPath: string[] | null;
  orgId: string | null;
  regionId: string | null;
  districtId: string | null;
  runtimeContext: object;
  formData: object;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowInstanceCreationAttributes
  extends Optional<
    FlowInstanceAttributes,
    | 'id'
    | 'status'
    | 'orgPath'
    | 'orgId'
    | 'regionId'
    | 'districtId'
    | 'runtimeContext'
    | 'formData'
    | 'createdBy'
    | 'createdAt'
    | 'updatedAt'
  > {}

export class FlowInstance extends Model<FlowInstanceAttributes, FlowInstanceCreationAttributes> implements FlowInstanceAttributes {
  declare id: string;
  declare workspaceId: string;
  declare flowKey: string;
  declare flowVersion: number;
  declare subjectType: string;
  declare subjectId: string;
  declare currentNode: string;
  declare status: FlowInstanceStatus;
  declare orgPath: string[] | null;
  declare orgId: string | null;
  declare regionId: string | null;
  declare districtId: string | null;
  declare runtimeContext: object;
  declare formData: object;
  declare createdBy: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

FlowInstance.init(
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
    flowKey: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'flow_key',
    },
    flowVersion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'flow_version',
    },
    subjectType: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'subject_type',
    },
    subjectId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'subject_id',
    },
    currentNode: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'current_node',
    },
    status: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'ACTIVE',
    },
    orgPath: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
      field: 'org_path',
    },
    orgId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'org_id',
    },
    regionId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'region_id',
    },
    districtId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'district_id',
    },
    runtimeContext: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
      field: 'runtime_context',
    },
    formData: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
      field: 'form_data',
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
    tableName: 'flow_instances',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['workspace_id'] },
      { fields: ['flow_key'] },
      { fields: ['workspace_id', 'flow_key', 'subject_type', 'subject_id'] },
      { fields: ['subject_type', 'subject_id'] },
      { fields: ['status'] },
      { fields: ['org_id', 'region_id', 'district_id'] },
    ],
  }
);

export default FlowInstance;
