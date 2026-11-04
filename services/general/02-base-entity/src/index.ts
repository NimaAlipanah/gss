import 'dotenv/config'

import express from 'express'
import cors from 'cors'
import { initDatabase } from './config/database.js'
import { authRouter } from './routes/auth.js'
import { generalPacksRouter } from './routes/general-packs.js'
import { hrmRouter } from './routes/hrm.js'
import { organClassesRouter } from './routes/organ-classes.js'
import { organsRouter } from './routes/organs.js'
import { packsConfigRouter } from './routes/packs-config.js'
import { packsRouter } from './routes/packs.js'
import { personsRouter } from './routes/persons.js'
import { profilesRouter } from './routes/profiles.js'
import { internalRouter } from './routes/internal.js'
import { rolesRouter } from './routes/roles.js'
import { unitsRouter } from './routes/units.js'
import { usersRouter } from './routes/users.js'

const app = express()
const PORT = process.env.BASE_ENTITY_SERVICE_PORT || 4001

app.use(cors())
app.use(express.json())

// همهٔ APIها زیر prefix یکسان برای هماهنگی با Gateway و services-and-frontends
const API_PREFIX = '/api/v1/base-entity'
app.use(`${API_PREFIX}/auth`, authRouter)
app.use(`${API_PREFIX}/general-packs`, generalPacksRouter)
app.use(`${API_PREFIX}/hrm`, hrmRouter)
app.use(`${API_PREFIX}/organ-classes`, organClassesRouter)
app.use(`${API_PREFIX}/organs`, organsRouter)
app.use(`${API_PREFIX}/packs`, packsRouter)
app.use(`${API_PREFIX}/packs-config`, packsConfigRouter)
app.use(`${API_PREFIX}/persons`, personsRouter)
app.use(`${API_PREFIX}/profiles`, profilesRouter)
app.use(`${API_PREFIX}/internal`, internalRouter)
app.use(`${API_PREFIX}/roles`, rolesRouter)
app.use(`${API_PREFIX}/units`, unitsRouter)
app.use(`${API_PREFIX}/users`, usersRouter)

// سلامت سرویس — بدون احراز هویت (برای Gateway و مانیتورینگ)
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'base-entity',
    timestamp: new Date().toISOString(),
  })
})
app.get(`${API_PREFIX}/health`, (_req, res) => {
  res.json({
    ok: true,
    service: 'base-entity',
    timestamp: new Date().toISOString(),
  })
})

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Base Entity Service is running on http://localhost:${PORT}`)
      console.log(`   API prefix: ${API_PREFIX}`)
    })
  })
  .catch((err) => {
    console.error('Database init failed:', err)
    process.exit(1)
  })
