import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { getSettings } from '../services/settingsService.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

const EDITABLE_FIELDS = [
  'spikeStdDevMultiplier',
  'spikeMeanPercent',
  'nightLeakLitresPerHour',
  'absoluteMaxElectricityKwhPerHour',
  'absoluteMaxWaterLitresPerHour',
]

router.get('/', async (req, res) => {
  res.json(await getSettings())
})

router.put('/', async (req, res) => {
  const settings = await getSettings()
  for (const field of EDITABLE_FIELDS) {
    if (req.body[field] === undefined) continue
    if (typeof req.body[field] !== 'number') throw new HttpError(400, `${field} must be a number`)
    settings[field] = req.body[field]
  }
  res.json(await settings.save())
})

export default router
