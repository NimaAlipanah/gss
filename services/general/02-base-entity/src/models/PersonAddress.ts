import { Model, DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import type { Optional } from 'sequelize'

/** هم‌تراز با entity.persons_addresses روی سرور اصلی */
export interface PersonAddressAttributes {
  row_id: number
  pr_rand_id: string
  rev_seq: number
  status: number
  cr: Date
  up: Date
  type: string
  address: string
  postcode: string
  phone_number: string | null
  isverif: boolean | null
}

export type PersonAddressCreationAttributes = Optional<
  PersonAddressAttributes,
  'row_id' | 'rev_seq' | 'status' | 'cr' | 'up' | 'phone_number' | 'isverif'
>

export class PersonAddress extends Model<PersonAddressAttributes, PersonAddressCreationAttributes>
  implements PersonAddressAttributes {
  declare row_id: number
  declare pr_rand_id: string
  declare rev_seq: number
  declare status: number
  declare cr: Date
  declare up: Date
  declare type: string
  declare address: string
  declare postcode: string
  declare phone_number: string | null
  declare isverif: boolean | null
}

PersonAddress.init(
  {
    row_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    pr_rand_id: { type: DataTypes.TEXT, allowNull: false, field: 'pr_rand_id' },
    rev_seq: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1 },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1 },
    cr: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    up: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    type: { type: DataTypes.TEXT, allowNull: false },
    address: { type: DataTypes.TEXT, allowNull: false },
    postcode: { type: DataTypes.TEXT, allowNull: false },
    phone_number: { type: DataTypes.TEXT, allowNull: true },
    isverif: { type: DataTypes.BOOLEAN, allowNull: true },
  },
  {
    sequelize,
    modelName: 'PersonAddress',
    schema: 'entity',
    tableName: 'persons_addresses',
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  },
)

export default PersonAddress
