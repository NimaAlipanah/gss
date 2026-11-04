import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface PackAttributes {
  row_id: number
  rand_id: string
  pr_row_id: number | null
  pr_rand_id: string | null
  status: number
  path: string[] | null
  units: unknown
  settings: Record<string, unknown>
  ac: unknown
  meta: Record<string, unknown> | null
  cr: Date
  up: Date
  rev_seq: number
}

export type PackCreationAttributes = Optional<
  PackAttributes,
  'row_id' | 'pr_row_id' | 'pr_rand_id' | 'path' | 'units' | 'settings' | 'ac' | 'meta' | 'cr' | 'up' | 'rev_seq'
>

export class Pack extends Model<PackAttributes, PackCreationAttributes> implements PackAttributes {
  declare row_id: number
  declare rand_id: string
  declare pr_row_id: number | null
  declare pr_rand_id: string | null
  declare status: number
  declare path: string[] | null
  declare units: unknown
  declare settings: Record<string, unknown>
  declare ac: unknown
  declare meta: Record<string, unknown> | null
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

Pack.init(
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
    units: { type: DataTypes.JSONB, allowNull: true, defaultValue: [], field: 'units' },
    settings: { type: DataTypes.JSONB, allowNull: true, defaultValue: {}, field: 'settings' },
    ac: { type: DataTypes.JSONB, allowNull: true, field: 'ac' },
    meta: { type: DataTypes.JSONB, allowNull: true, field: 'meta' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'Pack',
    tableName: 'packs',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
