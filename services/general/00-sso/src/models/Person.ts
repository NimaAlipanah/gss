import { Model, DataTypes, Optional, literal } from 'sequelize';
import { baseEntitySequelize } from '../config/database';

export interface PersonsAttributes {
  row_id: string | null;
  rand_id: string;
  rev_seq: number;
  cr: Date;
  up: Date;
  natname: string;
  natcode: string;
  fname: string | null;
  lname: string | null;
  father_name: string | null;
}

export type PersonsCreationAttributes = Optional<
  PersonsAttributes,
  'row_id' | 'rand_id' | 'rev_seq' | 'cr' | 'up' | 'fname' | 'lname' | 'father_name'
>;

/**
 * جدول: entity.persons
 * نوع(های) موجودیت: person
 * - person: موجودیت پایه
 */
export class Persons extends Model<PersonsAttributes, PersonsCreationAttributes> implements PersonsAttributes {
  declare row_id: string | null;
  declare rand_id: string;
  declare rev_seq: number;
  declare cr: Date;
  declare up: Date;
  declare natname: string;
  declare natcode: string;
  declare fname: string | null;
  declare lname: string | null;
  declare father_name: string | null;

  static associate(models: Record<string, typeof Model>): void {
    if (models.Nationality) {
      Persons.belongsTo(models.Nationality as any, { foreignKey: 'natname', as: 'Nationality' });
    }
    Persons.hasMany(models.PersonsContacts as any, { foreignKey: 'rand_id', as: 'Contacts' });
    Persons.hasMany(models.PersonOrganProfiles as any, { foreignKey: 'pr_rand_id', as: 'OrganProfiles' });
  }
}

Persons.init(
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
    cr: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    up: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    natname: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    natcode: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    fname: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    lname: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    father_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    sequelize: baseEntitySequelize,
    modelName: 'Persons',
    schema: 'entity',
    tableName: 'persons',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
);
