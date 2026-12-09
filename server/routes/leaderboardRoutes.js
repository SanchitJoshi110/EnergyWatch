import { Router } from 'express'
import mongoose from 'mongoose'
import Challenge from '../models/Challenge.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { getWeeklyLeaderboard, getChallengeLeaderboard } from '../services/leaderboardService.js'
import { addDays, startOfIstWeek, parseIstDate, formatIstDay } from '../services/istTime.js'
import { RESOURCES } from '../config/usageRules.js'

const router = Router()
router.use(requireAuth)

function readWeekStart(weekParam = 'current') {
  const currentWeekStart = startOfIstWeek(new Date())
  if (weekParam === 'current') return currentWeekStart
  if (weekParam === 'previous') return addDays(currentWeekStart, -7)
  const requestedDate = parseIstDate(weekParam)
  if (!requestedDate) throw new HttpError(400, 'week must be current, previous or YYYY-MM-DD')
  return startOfIstWeek(requestedDate)
}

// GET /api/leaderboard?week=current|previous|YYYY-MM-DD&resource=&blockId=
// GET /api/leaderboard?challengeId=&resource=
router.get('/', async (req, res) => {
  const { resource, blockId, challengeId } = req.query
  if (!RESOURCES.includes(resource)) throw new HttpError(400, 'resource must be electricity or water')

  if (challengeId) {
    if (!mongoose.isValidObjectId(challengeId)) throw new HttpError(400, 'Invalid challengeId')
    const challenge = await Challenge.findById(challengeId)
    if (!challenge) throw new HttpError(404, 'Challenge not found')
    return res.json({ challengeId, resource, entries: getChallengeLeaderboard(challenge, resource) })
  }

  const weekStart = readWeekStart(req.query.week)
  let entries = await getWeeklyLeaderboard(weekStart, resource)
  if (blockId) entries = entries.filter((entry) => String(entry.blockId) === blockId)
  res.json({ weekStart: formatIstDay(weekStart), resource, entries })
})

export default router
