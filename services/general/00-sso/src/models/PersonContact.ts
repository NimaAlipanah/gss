import { Model, DataTypes, Optional, literal } from 'sequelize';
import { baseEntitySequelize } from '../config/database';

export interface PersonsContactsAttributes {
    row_id: string | null;
    rand_id: string;
    rev_seq: string;
    // cr: Date;
    up: Date;
    type: string | null;
    value: string | null;
    isverif: boolean | null;
    status: number | null;
    // pr_rand_id: string | null;
}

export type PersonsContactsCreationAttributes = Optional<
    PersonsContactsAttributes,
    'row_id' | 'rand_id' | 'rev_seq' | 'up' | 'type' | 'value' | 'isverif' | 'status'
>;

/**
 * جدول: entity.persons_contacts
 * نوع(های) موجودیت: person
 * - person: موجودیت پایه
 */
export class PersonsContacts extends Model<PersonsContactsAttributes, PersonsContactsCreationAttributes> implements PersonsContactsAttributes {
    declare row_id: string | null;
    declare rand_id: string;
    declare rev_seq: string;
    // declare cr: Date;
    declare up: Date;
    declare type: string | null;
    declare value: string | null;
    declare isverif: boolean | null;
    declare status: number | null;
    // declare pr_rand_id: string | null;

    static associate(models: Record<string, typeof Model>): void {
        PersonsContacts.belongsTo(models.Persons as any, { foreignKey: 'rand_id', as: 'Persons' });
    }
}

PersonsContacts.init(
    {
        row_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            primaryKey: true,
            autoIncrement: true,
        },
        rand_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,
            defaultValue: literal('rand_id()'),
        },
        rev_seq: {
            type: DataTypes.SMALLINT,
            allowNull: false,
            defaultValue: 1,
        },
        // cr: {
        //     type: DataTypes.DATE,
        //     allowNull: false,
        //     defaultValue: DataTypes.NOW,
        // },
        up: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
        type: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        value: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        isverif: {
            type: DataTypes.BOOLEAN,
            allowNull: true,
        },
        status: {
            type: DataTypes.SMALLINT,
            allowNull: true,
        },
        // pr_rand_id: {
        //     type: DataTypes.STRING(255),
        //     allowNull: true,
        // },
    },
    {
        sequelize: baseEntitySequelize,
        modelName: 'PersonsContacts',
        schema: 'entity',
        tableName: 'persons_contacts',
        underscored: true,
        timestamps: true,
        createdAt: false,
        updatedAt: 'up',
    }
);
