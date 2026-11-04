import { Sequelize } from 'sequelize'

function intFromEnv(name: string, fallback: number): number {
  const n = Number.parseInt(String(process.env[name] ?? '').trim(), 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function createSequelize(): Sequelize {
  const url = process.env.DATABASE_URL
  const baseOptions = {
    dialect: 'postgres' as const,
    logging: process.env.DB_LOGGING === 'true' ? console.log : false,
    define: {
      underscored: true,
      schema: 'entity',
    },
    // pool پیش‌فرض Sequelize فقط max=5 است؛ base-entity پرمصرف‌ترین سرویس است و زیر بار، درخواست‌ها در صف acquire می‌مانند.
    pool: {
      max: intFromEnv('BASE_ENTITY_DB_POOL_MAX', 20),
      min: intFromEnv('BASE_ENTITY_DB_POOL_MIN', 2),
      acquire: intFromEnv('BASE_ENTITY_DB_POOL_ACQUIRE_MS', 30000),
      idle: intFromEnv('BASE_ENTITY_DB_POOL_IDLE_MS', 10000),
      afterConnect: (conn: unknown) => {
        const c = conn as { query: (q: string) => Promise<unknown> }
        return c.query('SET search_path TO entity, public')
      },
    } as import('sequelize').PoolOptions,
  }
  if (url) {
    return new Sequelize(url, baseOptions)
  }
  return new Sequelize({
    database: process.env.BASE_ENTITY_DB_NAME || 'base_entity',
    username: process.env.BASE_ENTITY_DB_USER || 'postgres',
    password: process.env.BASE_ENTITY_DB_PASSWORD || 'postgres',
    host: process.env.BASE_ENTITY_DB_HOST || 'localhost',
    port: parseInt(process.env.BASE_ENTITY_DB_PORT || '5432', 10),
    ...baseOptions,
  })
}

export const sequelize = createSequelize()

/** بعد از اتصال، search_path را روی entity, public قرار می‌دهد (برای rand_id و توابع public). */
export async function initDatabase(): Promise<void> {
  await sequelize.authenticate()
  await sequelize.query('SET search_path TO entity, public')
}
