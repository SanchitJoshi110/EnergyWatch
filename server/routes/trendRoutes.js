import { Router } from 'express'
import Floor from '../models/Floor.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { resolveFloorIds } from '../services/accessScope.js'
import { dailyTotals, hourlyTotals, floorDailyTotals } from '../services/consumptionQueries.js'
import { addDays, startOfIstDay, startOfIstWeek, parseIstDate, formatIstDay } from '../services/istTime.js'
import { RESOURCES } from '../config/usageRules.js'

const router = Router()
router.use(requireAuth)

const UNITS = { electricity: 'kWh', water: 'L' }
const round2 = (number) => Math.round(number * 100) / 100

function readResource(query) {
  if (!RESOURCES.includes(query.resource)) throw new HttpError(400, 'resource must be electricity or water')
  return query.resource
}

function readDayStart(text, fallbackDate) {
  if (!text) return fallbackDate
  const parsedDate = parseIstDate(text)
  if (!parsedDate) throw new HttpError(400, 'Dates must be YYYY-MM-DD')
  return parsedDate
}

// GET /api/trends?view=daily&date=&resource=&floorId|blockId  (24 hourly points, null = no reading)
// GET /api/trends?view=weekly&weekStart=&resource=&floorId|blockId  (7 daily totals)
router.get('/', async (req, res) => {
  const resource = readResource(req.query)
  const floorIds = await resolveFloorIds(req.user, req.query)
  const unit = UNITS[resource]
  if (req.query.view === 'daily') {
    const dayStart = readDayStart(req.query.date, startOfIstDay(new Date()))
    const rows = floorIds.length ? await hourlyTotals(floorIds, resource, dayStart, addDays(dayStart, 1)) : []
    const valueByHour = new Map(rows.map((row) => [row.hour, round2(row.total)]))
    const points = Array.from({ length: 24 }, (_, hour) => ({ hour, value: valueByHour.get(hour) ?? null }))
    return res.json({ view: 'daily', date: formatIstDay(dayStart), unit, points })
  }
  if (req.query.view === 'weekly') {
    const weekStart = readDayStart(req.query.weekStart, startOfIstWeek(new Date()))
    const rows = floorIds.length ? await dailyTotals(floorIds, resource, weekStart, addDays(weekStart, 7)) : []
    const valueByDay = new Map(rows.map((row) => [row.day, round2(row.total)]))
    const points = Array.from({ length: 7 }, (_, offset) => {
      const day = formatIstDay(addDays(weekStart, offset))
      return { day, value: valueByDay.get(day) ?? null }
    })
    return res.json({ view: 'weekly', weekStart: formatIstDay(weekStart), unit, points })
  }
  throw new HttpError(400, 'view must be daily or weekly')
})

// GET /api/trends/floors?blockId=&resource=&weekStart=  (all floors of a block side by side)
router.get('/floors', async (req, res) => {
  const resource = readResource(req.query)
  const floorIds = await resolveFloorIds(req.user, req.query)
  const weekStart = readDayStart(req.query.weekStart, startOfIstWeek(new Date()))
  const floors = await Floor.find({ _id: { $in: floorIds } }).populate('blockId', 'code').sort({ blockId: 1, floorNo: 1 })
  const rows = floorIds.length ? await floorDailyTotals(floorIds, resource, weekStart, addDays(weekStart, 7)) : []
  const dayLabels = Array.from({ length: 7 }, (_, offset) => formatIstDay(addDays(weekStart, offset)))
  const result = floors.map((floor) => {
    const floorRows = rows.filter((row) => row.floorId.equals(floor._id))
    const days = dayLabels.map((day) => ({ day, value: round2(floorRows.find((row) => row.day === day)?.total ?? 0) }))
    return {
      floorId: floor._id,
      floorLabel: `${floor.blockId.code}-${floor.floorNo}`,
      weekTotal: round2(days.reduce((sum, item) => sum + item.value, 0)),
      days,
    }
  })
  res.json({ weekStart: formatIstDay(weekStart), unit: UNITS[resource], floors: result })
})

export default router
