import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

export async function getUsersByIds(ids: string[]) {
  if (ids.length === 0) return []
  const rows = await sequelize.query<{ rand_id: string; fname: string; lname: string }>(
    `SELECT rand_id, fname, lname FROM entity.persons WHERE rand_id = ANY($1)`,
    { replacements: [ids], type: QueryTypes.SELECT }
  )
  return rows.map((row) => ({
    randId: row.rand_id,
    displayName: `${(row.fname || '').trim()} ${(row.lname || '').trim()}`.trim() || row.rand_id,
  }))
}
