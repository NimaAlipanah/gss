import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface UnitBranchAttributes {
  row_id: number
  rand_id: string
  nu_rand_id: string
  pr_rand_id: string | null
  status: number
  content: Record<string, unknown> | null
  meta: Record<string, unknown> | null
  version: string | null
  cr: Date
  up: Date
  rev_seq: number
}

export type UnitBranchCreationAttributes = Optional<
  UnitBranchAttributes,
  'row_id' | 'pr_rand_id' | 'content' | 'meta' | 'version' | 'cr' | 'up' | 'rev_seq'
>

export class UnitBranch extends Model<UnitBranchAttributes, UnitBranchCreationAttributes> implements UnitBranchAttributes {
  declare row_id: number
  declare rand_id: string
  declare nu_rand_id: string
  declare pr_rand_id: string | null
  declare status: number
  declare content: Record<string, unknown> | null
  declare meta: Record<string, unknown> | null
  declare version: string | null
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

UnitBranch.init(
  {
    row_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      field: 'row_id',
    },
    rand_id: { type: DataTypes.STRING(64), allowNull: false, unique: true, field: 'rand_id' },
    nu_rand_id: { type: DataTypes.STRING(64), allowNull: false, field: 'nu_rand_id' },
    pr_rand_id: { type: DataTypes.STRING(64), allowNull: true, field: 'pr_rand_id' },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1, field: 'status' },
    content: { type: DataTypes.JSONB, allowNull: true, field: 'content' },
    meta: { type: DataTypes.JSONB, allowNull: true, field: 'meta' },
    version: { type: DataTypes.STRING(64), allowNull: true, field: 'version' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'UnitBranch',
    tableName: 'units_branch',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
