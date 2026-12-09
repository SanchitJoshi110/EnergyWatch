import { Router } from 'express'
import Floor from '../models/Floor.js'
import Alert from '../models/Alert.js'
import Challenge from '../models/Challenge.js'
import { requireAuth } from '../middleware/auth.js'
import { resolveFloorIds } from '../services/accessScope.js'
import { sumReadings, percentChange } from '../services/consumptionQueries.js'
import { addDays, startOfIstDay, startOfIstWeek } from '../services/istTime.js'
import { RESOURCES } from '../config/usageRules.js'

const router = Router()
router.use(requireAuth)
const round2 = (number) => Math.round(number * 100) / 100

// today / this week so far, compared with the same elapsed time one day / one week earlier
async function summariseResource(floorIds, resource, residentCount, now) {
  const dayStart = startOfIstDay(now)
  const weekStart = startOfIstWeek(now)
  const upToNow = new Date(now.getTime() + 1)
  const todayTotal = await sumReadings(floorIds, resource, dayStart, upToNow)
  const yesterdayTotal = await sumReadings(floorIds, resource, addDays(dayStart, -1), addDays(upToNow, -1))
  const weekTotal = await sumReadings(floorIds, resource, weekStart, upToNow)
  const previousWeekTotal = await sumReadings(floorIds, resource, addDays(weekStart, -7), addDays(upToNow, -7))
  return {
    resource,
    todayTotal: round2(todayTotal),
    perResidentToday: residentCount ? round2(todayTotal / residentCount) : null,
    changeVsYesterdayPercent: percentChange(todayTotal, yesterdayTotal),
    weekTotal: round2(weekTotal),
    changeVsPreviousWeekPercent: percentChange(weekTotal, previousWeekTotal),
  }
}

// GET /api/summary?floorId|blockId  (residents: own floor by default)
router.get('/', async (req, res) => {
  const now = new Date()
  const floorIds = await resolveFloorIds(req.user, req.query)
  const floors = await Floor.find({ _id: { $in: floorIds } }).select('residentCount')
  const residentCount = floors.reduce((sum, floor) => sum + floor.residentCount, 0)

  const resources = []
  for (const resource of RESOURCES) resources.push(await summariseResource(floorIds, resource, residentCount, now))
  const openAlertCount = await Alert.countDocuments({ floorId: { $in: floorIds }, status: { $ne: 'resolved' } })
  const activeChallenge = await Challenge.findOne({ floorIds: { $in: floorIds }, status: 'active' }).select(
    'name resource targetPercent endDate results',
  )
  res.json({ residentCount, resources, openAlertCount, activeChallenge })
})

export default router
