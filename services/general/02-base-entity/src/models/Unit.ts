import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface UnitAttributes {
  row_id: number
  rand_id: string
  pr_row_id: number | null
  pr_rand_id: string | null
  status: number
  path: string[] | null
  content: Record<string, unknown>
  meta: Record<string, unknown> | null
  version: string | null
  cr: Date
  up: Date
  rev_seq: number
}

export type UnitCreationAttributes = Optional<
  UnitAttributes,
  'row_id' | 'pr_row_id' | 'pr_rand_id' | 'path' | 'content' | 'meta' | 'version' | 'cr' | 'up' | 'rev_seq'
>

export class Unit extends Model<UnitAttributes, UnitCreationAttributes> implements UnitAttributes {
  declare row_id: number
  declare rand_id: string
  declare pr_row_id: number | null
  declare pr_rand_id: string | null
  declare status: number
  declare path: string[] | null
  declare content: Record<string, unknown>
  declare meta: Record<string, unknown> | null
  declare version: string | null
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

Unit.init(
  {
    row_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      field: 'row_id',
    },
    rand_id: { type: DataTypes.STRING(64), allowNull: false, unique: true, field: 'rand_id' },
    pr_row_id: { type: DataTypes.INTEGER, allowNull: true, field: 'pr_row_id' },
    pr_rand_id: { type: DataTypes.STRING(64), allowNull: true, field: 'pr_rand_id' },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1, field: 'status' },
    path: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: true, field: 'path' },
    content: { type: DataTypes.JSONB, allowNull: true, defaultValue: {}, field: 'content' },
    meta: { type: DataTypes.JSONB, allowNull: true, field: 'meta' },
    version: { type: DataTypes.STRING(64), allowNull: true, field: 'version' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'Unit',
    tableName: 'units',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
