import { Router } from 'express'
import mongoose from 'mongoose'
import Challenge from '../models/Challenge.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { getAllowedFloorIds } from '../services/accessScope.js'
import { createChallenge, getChallengeDailySeries } from '../services/challengeService.js'

const router = Router()
router.use(requireAuth)

function describeChallenge(challenge, userId) {
  const { joinedUserIds, ...fields } = challenge
  return {
    ...fields,
    joinedCount: joinedUserIds.length,
    isJoinedByMe: joinedUserIds.some((joinedId) => joinedId.equals(userId)),
  }
}

async function loadVisibleChallenge(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid challenge id')
  const challenge = await Challenge.findById(req.params.id)
  if (!challenge) throw new HttpError(404, 'Challenge not found')
  const allowedFloorIds = await getAllowedFloorIds(req.user)
  const isVisible = challenge.floorIds.some((floorId) => allowedFloorIds.some((allowed) => allowed.equals(floorId)))
  if (!isVisible && req.user.role !== 'admin') throw new HttpError(403, 'This challenge is outside your floors')
  return challenge
}

// GET /api/challenges?status=upcoming|active|completed
router.get('/', async (req, res) => {
  const allowedFloorIds = await getAllowedFloorIds(req.user)
  const filter = req.user.role === 'admin' ? {} : { floorIds: { $in: allowedFloorIds } }
  if (req.query.status) filter.status = req.query.status
  const challenges = await Challenge.find(filter).sort({ startDate: -1 }).lean()
  res.json(challenges.map((challenge) => describeChallenge(challenge, req.user._id)))
})

router.post('/', requireRole('warden', 'admin'), async (req, res) => {
  const allowedFloorIds = await getAllowedFloorIds(req.user)
  res.status(201).json(await createChallenge(req.body, req.user, allowedFloorIds))
})

router.get('/:id', async (req, res) => {
  const challenge = await loadVisibleChallenge(req)
  const dailySeries = await getChallengeDailySeries(challenge)
  res.json({ ...describeChallenge(challenge.toObject(), req.user._id), dailySeries })
})

router.post('/:id/join', requireRole('resident'), async (req, res) => {
  const challenge = await loadVisibleChallenge(req)
  if (challenge.status === 'completed') throw new HttpError(400, 'This challenge has ended')
  const isOwnFloorIncluded = challenge.floorIds.some((floorId) => floorId.equals(req.user.floorId))
  if (!isOwnFloorIncluded) throw new HttpError(400, 'Your floor is not part of this challenge')
  await Challenge.updateOne({ _id: challenge._id }, { $addToSet: { joinedUserIds: req.user._id } })
  res.json({ isJoined: true })
})

export default router
