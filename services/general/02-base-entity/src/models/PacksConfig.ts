import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface PacksConfigAttributes {
  row_id: number
  rand_id: string
  pack: string[]
  config: unknown
  status: number
  start_date: Date
  end_date: Date | null
  report: Record<string, unknown>
  cartable: Record<string, unknown>
  cr: Date
  up: Date
  rev_seq: number
}

export type PacksConfigCreationAttributes = Optional<
  PacksConfigAttributes,
  'row_id' | 'pack' | 'config' | 'start_date' | 'end_date' | 'report' | 'cartable' | 'cr' | 'up' | 'rev_seq'
>

export class PacksConfig extends Model<PacksConfigAttributes, PacksConfigCreationAttributes> implements PacksConfigAttributes {
  declare row_id: number
  declare rand_id: string
  declare pack: string[]
  declare config: unknown
  declare status: number
  declare start_date: Date
  declare end_date: Date | null
  declare report: Record<string, unknown>
  declare cartable: Record<string, unknown>
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

PacksConfig.init(
  {
    row_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      field: 'row_id',
    },
    rand_id: { type: DataTypes.STRING(64), allowNull: false, unique: true, field: 'rand_id' },
    pack: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: true, defaultValue: [], field: 'pack' },
    config: { type: DataTypes.JSONB, allowNull: true, field: 'config' },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1, field: 'status' },
    start_date: { type: DataTypes.DATE, allowNull: false, field: 'start_date' },
    end_date: { type: DataTypes.DATE, allowNull: true, field: 'end_date' },
    report: { type: DataTypes.JSONB, allowNull: true, field: 'report' },
    cartable: { type: DataTypes.JSONB, allowNull: true, field: 'cartable' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'PacksConfig',
    tableName: 'packs_config',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
