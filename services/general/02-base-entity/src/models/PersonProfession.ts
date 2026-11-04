import { Model, DataTypes, Optional } from 'sequelize'
import { sequelize } from '../config/database.js'

export interface PersonProfessionAttributes {
    row_id: number
    rand_id: string
    rev_seq: number
    cr: Date
    up: Date
    meta: object
    status: number
}

export interface PersonProfessionCreationAttributes extends Optional<
    PersonProfessionAttributes,
    'row_id' | 'rand_id' | 'rev_seq' | 'cr' | 'up' | 'meta' | 'status'
> { }

export class PersonProfession extends Model<PersonProfessionAttributes, PersonProfessionCreationAttributes> implements PersonProfessionAttributes {
    declare row_id: number
    declare rand_id: string
    declare rev_seq: number
    declare cr: Date
    declare up: Date
    declare meta: object
    declare status: number
}

PersonProfession.init({
    row_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    rand_id: { type: DataTypes.TEXT, allowNull: true },
    rev_seq: { type: DataTypes.SMALLINT, allowNull: true, defaultValue: 1 },
    cr: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    up: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    meta: { type: DataTypes.JSONB, allowNull: true },
    status: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1 },
}, {
    sequelize,
    modelName: 'PersonProfession',
    schema: 'entity',
    tableName: 'persons_profession',
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
    indexes: [{ fields: ['rand_id'] }],
})

export default PersonProfession