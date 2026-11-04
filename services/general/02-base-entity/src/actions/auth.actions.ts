import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { getAccessLevel } from '../middleware/auth.js'
import type { UserPayload } from '../middleware/auth.js'

export async function getMySchools(user: UserPayload, currentYear: string = '1404') {
  const rows = await sequelize.query<{ rand_id: string; local_id: string; name: string; path: string[]; or_path: string[] }>(
    `SELECT o.rand_id, o.local_id, o.name, o.path, pop.or_path
     FROM upro.person_organ_profiles pop
     JOIN entity.ir_organs o ON pop.or_rand_id = o.rand_id
     WHERE pop.pr_rand_id = :prRandId
       AND pop.branch = 'roles.admin'
       AND pop.status = 1
       AND (pop.meta->:currentYear->>'status')::int = 1
     ORDER BY o.name`,
    {
      replacements: { prRandId: user.randId, currentYear },
      type: QueryTypes.SELECT,
    }
  )
  const schools = rows
    .filter((row) => getAccessLevel(row.or_path) === 'school')
    .map((row) => ({
      randId: row.rand_id,
      localId: row.local_id,
      name: row.name,
      path: row.path,
    }))
  return schools
}
