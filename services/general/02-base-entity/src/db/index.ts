// import dotenv from 'dotenv'
// import path from 'path'
// import { fileURLToPath } from 'url'
import pg from 'pg'

// const __dirname = path.dirname(fileURLToPath(import.meta.url))
// dotenv.config({ path: path.resolve(__dirname, '../../../../../.env') })

const { Pool } = pg

const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.BASE_ENTITY_DB_HOST || 'localhost',
      port: parseInt(process.env.BASE_ENTITY_DB_PORT || '5432'),
      database: process.env.BASE_ENTITY_DB_NAME || 'base_entity',
      user: process.env.BASE_ENTITY_DB_USER || 'postgres',
      password: process.env.BASE_ENTITY_DB_PASSWORD || 'postgres',
    }

export const pool = new Pool(poolConfig)

// همهٔ کوئری‌ها اسکیمای entity و public را ببینند (برای rand_id(), update_up_time() و جداول entity)
pool.on('connect', (client) => {
  client.query('SET search_path TO entity, public').catch((err) => {
    console.error('Failed to set search_path:', err)
  })
})

export async function query<T = unknown>(text: string, params?: unknown[]): Promise<T[]> {
  const result = await pool.query(text, params)
  return result.rows as T[]
}

export async function queryOne<T = unknown>(text: string, params?: unknown[]): Promise<T | null> {
  const result = await pool.query(text, params)
  return (result.rows[0] as T) || null
}
