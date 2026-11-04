import { Model, DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Optional } from 'sequelize'

export interface PersonFamilyAttributes {
    row_id: number
    rand_id: string
    rev_seq: number
    cr: Date
    up: Date
    family_rand_id: string
    relationship: string
    meta: object
    status: number
}

export interface PersonFamilyCreationAttributes extends Optional<
    PersonFamilyAttributes,
    'row_id' | 'rand_id' | 'rev_seq' | 'cr' | 'up' | 'family_rand_id' | 'relationship' | 'meta' | 'status'
> { }

export class PersonFamily extends Model<PersonFamilyAttributes, PersonFamilyCreationAttributes> implements PersonFamilyAttributes {
    declare row_id: number
    declare rand_id: string
    declare rev_seq: number
    declare cr: Date
    declare up: Date
    declare family_rand_id: string
    declare relationship: string
    declare meta: object
    declare status: number
}

PersonFamily.init({
    row_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    rand_id: { type: DataTypes.TEXT, allowNull: true },
    rev_seq: { type: DataTypes.SMALLINT, allowNull: true, defaultValue: 1 },
    cr: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    up: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    family_rand_id: { type: DataTypes.TEXT, allowNull: true },
    relationship: { type: DataTypes.TEXT, allowNull: true },
    meta: { type: DataTypes.JSONB, allowNull: true },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1 },
}, {
    sequelize,
    modelName: 'PersonFamily',
    schema: 'entity',
    tableName: 'persons_family',
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
    indexes: [{ fields: ['rand_id'] }],
})

export default PersonFamily