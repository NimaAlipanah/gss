import { Sequelize } from 'sequelize';

function intFromEnv(name: string, fallback: number): number {
  const n = Number.parseInt(String(process.env[name] ?? '').trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const sequelize = new Sequelize({
  dialect: 'postgres',
  host: process.env.FLOW_ORCHESTRATOR_DB_HOST || 'localhost',
  port: parseInt(process.env.FLOW_ORCHESTRATOR_DB_PORT || '5432'),
  database: process.env.FLOW_ORCHESTRATOR_DB_NAME || 'flow_orchestrator',
  username: process.env.FLOW_ORCHESTRATOR_DB_USER || 'postgres',
  password: process.env.FLOW_ORCHESTRATOR_DB_PASSWORD || 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  // pool پیش‌فرض Sequelize فقط max=5 است؛ زیر بار والدین کافی نیست و درخواست‌ها در صف acquire می‌مانند.
  pool: {
    max: intFromEnv('FLOW_ORCHESTRATOR_DB_POOL_MAX', 20),
    min: intFromEnv('FLOW_ORCHESTRATOR_DB_POOL_MIN', 2),
    acquire: intFromEnv('FLOW_ORCHESTRATOR_DB_POOL_ACQUIRE_MS', 30000),
    idle: intFromEnv('FLOW_ORCHESTRATOR_DB_POOL_IDLE_MS', 10000),
  },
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
