import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface PersonAttributes {
  row_id: number
  rand_id: string
  natcode: string
  fname: string | null
  lname: string | null
  father_name: string | null
  natname: string | null
  source: string | null
  alt_rand_id: string | null
  status: number
  cr: Date
  up: Date
  rev_seq: number
}

export type PersonCreationAttributes = Optional<
  PersonAttributes,
  'row_id' | 'fname' | 'lname' | 'father_name' | 'natname' | 'source' | 'alt_rand_id' | 'cr' | 'up' | 'rev_seq'
>

export class Person extends Model<PersonAttributes, PersonCreationAttributes> implements PersonAttributes {
  declare row_id: number
  declare rand_id: string
  declare natcode: string
  declare fname: string | null
  declare lname: string | null
  declare father_name: string | null
  declare natname: string | null
  declare source: string | null
  declare alt_rand_id: string | null
  declare status: number
  declare cr: Date
  declare up: Date
  declare rev_seq: number
}

Person.init(
  {
    row_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      field: 'row_id',
    },
    rand_id: { type: DataTypes.STRING(64), allowNull: false, unique: true, field: 'rand_id' },
    natcode: { type: DataTypes.STRING(32), allowNull: false, field: 'natcode' },
    fname: { type: DataTypes.STRING(255), allowNull: true, field: 'fname' },
    lname: { type: DataTypes.STRING(255), allowNull: true, field: 'lname' },
    father_name: { type: DataTypes.STRING(255), allowNull: true, field: 'father_name' },
    natname: { type: DataTypes.STRING(255), allowNull: true, field: 'natname' },
    source: { type: DataTypes.STRING(255), allowNull: true, field: 'source' },
    alt_rand_id: { type: DataTypes.STRING(64), allowNull: true, field: 'alt_rand_id' },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1, field: 'status' },
    cr: { type: DataTypes.DATE, allowNull: true, field: 'cr' },
    up: { type: DataTypes.DATE, allowNull: true, field: 'up' },
    rev_seq: { type: DataTypes.INTEGER, allowNull: true, field: 'rev_seq' },
  },
  {
    sequelize,
    modelName: 'Person',
    tableName: 'persons',
    schema: 'entity',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
)
