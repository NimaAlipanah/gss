import { Model, DataTypes, Optional, literal } from 'sequelize';
import { sequelize } from '../config/database.js';

export interface PersonOrganProfileAttributes {
  row_id: number;
  rev_seq: number;
  cr: Date;
  up: Date;
  pr_rand_id: string | null;
  or_rand_id: string | null;
  or_path: string[] | null;
  status: number | null;
  start_date: Date | null;
  end_date: Date | null;
  part_key: string | null;
  up_by: string;
  up_ip: string;
  branch: string;
  meta: Record<string, unknown> | null;
}

export type PersonOrganProfileCreationAttributes = Optional<
  PersonOrganProfileAttributes,
  'row_id' | 'rev_seq' | 'cr' | 'up' | 'pr_rand_id' | 'or_rand_id' | 'or_path' | 'status' | 'start_date' | 'end_date' | 'part_key' | 'meta'
>;

/**
 * جدول: upro.person_organ_profiles
 * نوع(های) موجودیت: person_organ_profiles
 * - person_organ_profiles: پروفایل پایه
 */
export class PersonOrganProfile extends Model<PersonOrganProfileAttributes, PersonOrganProfileCreationAttributes> implements PersonOrganProfileAttributes {
  declare row_id: number;
  declare rev_seq: number;
  declare cr: Date;
  declare up: Date;
  declare pr_rand_id: string | null;
  declare or_rand_id: string | null;
  declare or_path: string[] | null;
  declare status: number | null;
  declare start_date: Date | null;
  declare end_date: Date | null;
  declare part_key: string | null;
  declare up_by: string;
  declare up_ip: string;
  declare branch: string;
  declare meta: Record<string, unknown> | null;

  static associate(models: Record<string, typeof Model>): void {
    // Relation to Persons is defined on Persons.hasMany(PersonOrganProfiles, { as: 'OrganProfiles' }) to avoid duplicate alias
    PersonOrganProfile.belongsTo(models.Organ as any, { foreignKey: 'or_rand_id', targetKey: 'rand_id', as: 'Organ' });
    PersonOrganProfile.belongsTo(models.Person as any, { foreignKey: 'pr_rand_id', targetKey: 'rand_id', as: 'Person' });
  }
}

PersonOrganProfile.init(
  {
    row_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true,
      autoIncrement: true,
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
    pr_rand_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    or_rand_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    or_path: {
      type: DataTypes.ARRAY(DataTypes.STRING(255)),
      allowNull: true,
    },
    status: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    start_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    end_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    part_key: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    up_by: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    up_ip: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    branch: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    meta: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'PersonOrganProfile',
    schema: 'upro',
    tableName: 'person_organ_profiles',
    underscored: true,
    timestamps: true,
    createdAt: 'cr',
    updatedAt: 'up',
  }
);
