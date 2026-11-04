import { Model, DataTypes, Optional } from 'sequelize';
import { ssoSequelize } from '../config/database';

export interface SessionAttributes {
  id: number;
  user_id: number;
  refresh_token_hash: string | null;
  expires_at: Date;
  created_at: Date;
}

export type SessionCreationAttributes = Optional<
  SessionAttributes,
  'id' | 'refresh_token_hash' | 'created_at'
>;

export class Session
  extends Model<SessionAttributes, SessionCreationAttributes>
  implements SessionAttributes
{
  declare id: number;
  declare user_id: number;
  declare refresh_token_hash: string | null;
  declare expires_at: Date;
  declare created_at: Date;

  static associate(models: Record<string, typeof Model>): void {
    Session.belongsTo(models.User as any, { foreignKey: 'user_id' });
  }
}

Session.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    refresh_token_hash: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize: ssoSequelize,
    tableName: 'sessions',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false,
  }
);
