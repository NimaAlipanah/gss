import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface OrganAttributes {
  row_id: number
  rand_id: string
  status: number
  name: string
  path: string[] | null
  meta: Record<string, unknown> | null
  sida: unknown
  local_id: string | null
  hrm: unknown
  sida2: unknown
  cr: Date
  up: Date
  rev_seq: number
}

export type OrganCreationAttributes = Optional<
  OrganAttributes,
  'row_id' | 'path' | 'meta' | 'sida' | 'local_id' | 'hrm' | 'sida2' | 'cr' | 'up' | 'rev_seq'
>

export class Organ extends Model<OrganAttributes, OrganCreationAttributes> implements OrganAttributes {
  declare row_id: number
  declare rand_id: string
  declare status: number
  declare name: string
  declare path: string[] | null
  declare meta: Record<string, unknown> | null
  declare sida: unknown
  declare local_id: string | null
  declare hrm: unknown
  declare sida2: unknown
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

Organ.init(
  {
    row_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      field: 'row_id',
    },
    rand_id: { type: DataTypes.STRING(64), allowNull: false, unique: true, field: 'rand_id' },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1, field: 'status' },
    name: { type: DataTypes.STRING(512), allowNull: false, field: 'name' },
    path: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: true, field: 'path' },
    meta: { type: DataTypes.JSONB, allowNull: true, field: 'meta' },
    sida: { type: DataTypes.JSONB, allowNull: true, field: 'sida' },
    local_id: { type: DataTypes.STRING(128), allowNull: true, field: 'local_id' },
    hrm: { type: DataTypes.JSONB, allowNull: true, field: 'hrm' },
    sida2: { type: DataTypes.JSONB, allowNull: true, field: 'sida2' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'Organ',
    tableName: 'ir_organs',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
