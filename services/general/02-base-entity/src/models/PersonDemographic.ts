import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface PersonDemographicsAttributes {
    row_id: number
    rand_id: string
    rev_seq: number
    cr: Date
    up: Date
    gender: string | null
    birth_date: string | null
    birth_meta: Record<string, unknown> | null
    status: number
}

export interface PersonDemographicsCreationAttributes extends Optional<PersonDemographicsAttributes, 'row_id' | 'rand_id' | 'rev_seq' | 'cr' | 'up' | 'gender' | 'birth_date' | 'birth_meta' | 'status'> { }

export class PersonDemographic extends Model<PersonDemographicsAttributes, PersonDemographicsCreationAttributes> implements PersonDemographicsAttributes {
    declare row_id: number
    declare rand_id: string
    declare rev_seq: number
    declare cr: Date
    declare up: Date
    declare gender: string | null
    declare birth_date: string | null
    declare birth_meta: Record<string, unknown> | null
    declare status: number
}

PersonDemographic.init({
    row_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    rand_id: { type: DataTypes.TEXT, allowNull: true },
    rev_seq: { type: DataTypes.SMALLINT, allowNull: true, defaultValue: 1 },
    cr: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    up: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    gender: { type: DataTypes.TEXT, allowNull: true },
    birth_date: { type: DataTypes.DATE, allowNull: true },
    birth_meta: { type: DataTypes.JSONB, allowNull: true },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1 },
}, {
    sequelize,
    modelName: 'PersonDemographic',
    schema: 'entity',
    tableName: 'persons_homo',
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
    indexes: [{ fields: ['rand_id'] }],
})

export default PersonDemographic