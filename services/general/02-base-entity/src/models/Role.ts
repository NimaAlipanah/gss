import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface RoleAttributes {
  row_id: number
  rand_id: string
  status: number
  name: string
  title: string | null
  path: string[] | null
  branch: string | null
  scope: string
  start_date: Date | null
  end_date: Date | null
  meta: Record<string, unknown> | null
  cr: Date
  up: Date
  rev_seq: number
}

export type RoleCreationAttributes = Optional<
  RoleAttributes,
  'row_id' | 'title' | 'path' | 'branch' | 'start_date' | 'end_date' | 'meta' | 'cr' | 'up' | 'rev_seq'
>

export class Role extends Model<RoleAttributes, RoleCreationAttributes> implements RoleAttributes {
  declare row_id: number
  declare rand_id: string
  declare status: number
  declare name: string
  declare title: string | null
  declare path: string[] | null
  declare branch: string | null
  declare scope: string
  declare start_date: Date | null
  declare end_date: Date | null
  declare meta: Record<string, unknown> | null
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

Role.init(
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
    title: { type: DataTypes.STRING(255), allowNull: true, field: 'title' },
    path: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: true, field: 'path' },
    branch: { type: DataTypes.STRING(128), allowNull: true, field: 'branch' },
    scope: { type: DataTypes.STRING(128), allowNull: false, field: 'scope' },
    start_date: { type: DataTypes.DATEONLY, allowNull: true, field: 'start_date' },
    end_date: { type: DataTypes.DATEONLY, allowNull: true, field: 'end_date' },
    meta: { type: DataTypes.JSONB, allowNull: true, field: 'meta' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'Role',
    tableName: 'ir_roles',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
