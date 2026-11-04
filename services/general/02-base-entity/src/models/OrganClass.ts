import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface OrganClassAttributes {
  row_id: number
  rand_id: string
  status: number
  name: string
  path: string[] | null
  or_rand_id: string | null
  or_path: string[] | null
  meta: Record<string, unknown> | null
  cr: Date
  up: Date
  rev_seq: number
}

export type OrganClassCreationAttributes = Optional<
  OrganClassAttributes,
  'row_id' | 'path' | 'or_rand_id' | 'or_path' | 'meta' | 'cr' | 'up' | 'rev_seq'
>

export class OrganClass extends Model<OrganClassAttributes, OrganClassCreationAttributes> implements OrganClassAttributes {
  declare row_id: number
  declare rand_id: string
  declare status: number
  declare name: string
  declare path: string[] | null
  declare or_rand_id: string | null
  declare or_path: string[] | null
  declare meta: Record<string, unknown> | null
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

OrganClass.init(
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
    or_rand_id: { type: DataTypes.STRING(64), allowNull: true, field: 'or_rand_id' },
    or_path: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: true, field: 'or_path' },
    meta: { type: DataTypes.JSONB, allowNull: true, field: 'meta' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'OrganClass',
    tableName: 'ir_organ_class',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
