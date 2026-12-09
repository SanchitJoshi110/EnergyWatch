import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { resolveFloorIds } from '../services/accessScope.js'
import { detectPeakHours } from '../services/peakHourService.js'
import { RESOURCES, PEAK_ALLOWED_PERIOD_DAYS } from '../config/usageRules.js'

const router = Router()
router.use(requireAuth)

// GET /api/peak-hours?resource=&days=7|14|30&floorId|blockId
router.get('/', async (req, res) => {
  const { resource } = req.query
  const periodDays = Number(req.query.days ?? PEAK_ALLOWED_PERIOD_DAYS[0])
  if (!RESOURCES.includes(resource)) throw new HttpError(400, 'resource must be electricity or water')
  if (!PEAK_ALLOWED_PERIOD_DAYS.includes(periodDays)) {
    throw new HttpError(400, `days must be one of ${PEAK_ALLOWED_PERIOD_DAYS.join(', ')}`)
  }
  const floorIds = await resolveFloorIds(req.user, req.query)
  if (floorIds.length === 0) return res.json({ hasEnoughData: false, message: 'Not enough data to detect peak hours' })
  res.json(await detectPeakHours(floorIds, resource, periodDays))
})

export default router
