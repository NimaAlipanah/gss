import { Sequelize } from 'sequelize';

const sequelize = new Sequelize({
  dialect: 'postgres',
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: parseInt(process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432'),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  username: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    underscored: true,
    timestamps: true,
  },
});

export async function initSequelize(): Promise<Sequelize> {
  try {
    await sequelize.authenticate();
    console.log('Sequelize connection established successfully.');
    return sequelize;
  } catch (error) {
    console.error('Unable to connect to the database:', error);
    throw error;
  }
}

export { sequelize };
export default sequelize;
