import mongoose from 'mongoose'
import Challenge from '../models/Challenge.js'
import Floor from '../models/Floor.js'
import { dailyTotals } from './consumptionQueries.js'
import { addDays, startOfIstDay, parseIstDate, DAY_MS } from './istTime.js'
import { HttpError } from '../middleware/httpError.js'
import {
  RESOURCES,
  BASELINE_WEEKS,
  BASELINE_MIN_DAYS,
  CHALLENGE_MIN_TARGET_PERCENT,
  CHALLENGE_MAX_TARGET_PERCENT,
  CHALLENGE_MIN_DAYS,
  CHALLENGE_MAX_DAYS,
  POINTS_TARGET_MET,
  POINTS_EXCEEDED_BONUS,
  EXCEEDED_BONUS_MARGIN_PERCENT_POINTS,
} from '../config/usageRules.js'

const round2 = (number) => Math.round(number * 100) / 100
const sumTotals = (days) => days.reduce((sum, day) => sum + day.total, 0)

export function computeStatus(challenge, now = new Date()) {
  const todayStart = startOfIstDay(now)
  if (todayStart < challenge.startDate) return 'upcoming'
  if (todayStart > challenge.endDate) return 'completed'
  return 'active'
}

// Average daily use per resident over the 4 weeks before startDate; null if < 7 days of data
async function calculateBaseline(floor, resource, startDate) {
  const days = await dailyTotals([floor._id], resource, addDays(startDate, -BASELINE_WEEKS * 7), startDate)
  if (days.length < BASELINE_MIN_DAYS) return null
  return {
    perCapita: round2(sumTotals(days) / days.length / floor.residentCount),
    isProvisional: days.length < BASELINE_WEEKS * 7,
  }
}

async function buildInitialResults(floors, resource, startDate) {
  const resources = resource === 'both' ? RESOURCES : [resource]
  const results = []
  const floorsWithoutHistory = []
  for (const floor of floors) {
    for (const resourceName of resources) {
      const baseline = await calculateBaseline(floor, resourceName, startDate)
      if (!baseline) floorsWithoutHistory.push(floor.label)
      else {
        results.push({
          floorId: floor._id,
          floorLabel: floor.label,
          resource: resourceName,
          baselinePerCapita: baseline.perCapita,
          isBaselineProvisional: baseline.isProvisional,
        })
      }
    }
  }
  if (floorsWithoutHistory.length) {
    throw new HttpError(400, `Less than ${BASELINE_MIN_DAYS} days of readings for: ${[...new Set(floorsWithoutHistory)].join(', ')}`)
  }
  return results
}

function validateChallengeInput(input, now) {
  const { name, resource, targetPercent } = input
  if (typeof name !== 'string' || !name.trim()) throw new HttpError(400, 'Challenge name is required')
  if (![...RESOURCES, 'both'].includes(resource)) throw new HttpError(400, 'Resource must be electricity, water or both')
  const isTargetValid =
    typeof targetPercent === 'number' &&
    targetPercent >= CHALLENGE_MIN_TARGET_PERCENT &&
    targetPercent <= CHALLENGE_MAX_TARGET_PERCENT
  if (!isTargetValid) {
    throw new HttpError(400, `Target must be between ${CHALLENGE_MIN_TARGET_PERCENT}% and ${CHALLENGE_MAX_TARGET_PERCENT}%`)
  }

  const startDate = parseIstDate(input.startDate)
  const endDate = parseIstDate(input.endDate)
  if (!startDate || !endDate) throw new HttpError(400, 'Start and end dates must be YYYY-MM-DD')
  if (endDate < startDate) throw new HttpError(400, 'End date is before start date')
  if (startDate < startOfIstDay(now)) throw new HttpError(400, 'Start date cannot be in the past')
  const lengthDays = (endDate - startDate) / DAY_MS + 1
  if (lengthDays < CHALLENGE_MIN_DAYS || lengthDays > CHALLENGE_MAX_DAYS) {
    throw new HttpError(400, `Challenge must last ${CHALLENGE_MIN_DAYS} to ${CHALLENGE_MAX_DAYS} days`)
  }
  if (!Array.isArray(input.floorIds) || input.floorIds.length === 0) {
    throw new HttpError(400, 'Select at least one floor')
  }
  if (!input.floorIds.every((floorId) => mongoose.isValidObjectId(floorId))) {
    throw new HttpError(400, 'Invalid floor id')
  }
  return { name: name.trim(), description: input.description ?? '', resource, targetPercent, startDate, endDate }
}

async function assertNoOverlap(floorIds, resource, startDate, endDate) {
  const overlapping = await Challenge.findOne({
    floorIds: { $in: floorIds },
    resource: { $in: resource === 'both' ? [...RESOURCES, 'both'] : [resource, 'both'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  })
  if (overlapping) throw new HttpError(409, `Overlaps with challenge "${overlapping.name}" for the same floor and resource`)
}

export async function createChallenge(input, creator, allowedFloorIds, now = new Date()) {
  const fields = validateChallengeInput(input, now)
  const allowedIdTexts = new Set(allowedFloorIds.map(String))
  if (!input.floorIds.every((floorId) => allowedIdTexts.has(String(floorId)))) {
    throw new HttpError(403, 'You can only include floors of your assigned blocks')
  }
  const floors = await Floor.find({ _id: { $in: input.floorIds }, isActive: true }).populate('blockId', 'code')
  if (floors.length !== input.floorIds.length) throw new HttpError(400, 'One or more floors do not exist')
  const floorsWithLabel = floors.map((floor) => ({
    _id: floor._id,
    residentCount: floor.residentCount,
    label: `${floor.blockId.code}-${floor.floorNo}`,
  }))
  if (floorsWithLabel.some((floor) => floor.residentCount === 0)) {
    throw new HttpError(400, 'Floors with zero residents cannot take part')
  }

  await assertNoOverlap(input.floorIds, fields.resource, fields.startDate, fields.endDate)
  const results = await buildInitialResults(floorsWithLabel, fields.resource, fields.startDate)
  return Challenge.create({
    ...fields,
    floorIds: input.floorIds,
    results,
    status: computeStatus(fields, now),
    createdBy: creator._id,
    isSample: Boolean(input.isSample),
  })
}

export function calculatePoints(reductionPercent, targetPercent) {
  if (reductionPercent === null || reductionPercent < targetPercent) return 0
  const hasExceededTarget = reductionPercent >= targetPercent + EXCEEDED_BONUS_MARGIN_PERCENT_POINTS
  return POINTS_TARGET_MET + (hasExceededTarget ? POINTS_EXCEEDED_BONUS : 0)
}

async function refreshResult(result, challenge, residentCount, windowEnd) {
  const days = await dailyTotals([result.floorId], result.resource, challenge.startDate, windowEnd)
  if (days.length === 0 || !result.baselinePerCapita) return
  result.actualPerCapita = round2(sumTotals(days) / days.length / residentCount)
  result.reductionPercent = round2(
    ((result.baselinePerCapita - result.actualPerCapita) / result.baselinePerCapita) * 100,
  )
}

// Uses complete days only (before today) so a partial day does not distort progress
export async function updateChallengeProgress(challenge, now = new Date()) {
  challenge.status = computeStatus(challenge, now)
  if (challenge.status !== 'upcoming') {
    const windowEnd = new Date(Math.min(startOfIstDay(now).getTime(), addDays(challenge.endDate, 1).getTime()))
    const floors = await Floor.find({ _id: { $in: challenge.floorIds } }).select('residentCount')
    const residentCountById = new Map(floors.map((floor) => [String(floor._id), floor.residentCount]))
    for (const result of challenge.results) {
      await refreshResult(result, challenge, residentCountById.get(String(result.floorId)), windowEnd)
    }
  }
  if (challenge.status === 'completed' && !challenge.isFinalized) {
    for (const result of challenge.results) {
      const reduction = result.reductionPercent ?? null
      const isAchieved = reduction !== null && reduction >= challenge.targetPercent
      result.outcome = isAchieved ? 'achieved' : 'missed'
      result.points = calculatePoints(reduction, challenge.targetPercent)
    }
    challenge.isFinalized = true
  }
  return challenge.save()
}

export async function evaluateAllChallenges(now = new Date()) {
  const openChallenges = await Challenge.find({ isFinalized: false })
  for (const challenge of openChallenges) await updateChallengeProgress(challenge, now)
  return openChallenges.length
}

// [{ floorLabel, resource, days: [{ day, perCapita }] }] for the progress chart
export async function getChallengeDailySeries(challenge, now = new Date()) {
  const windowEnd = new Date(Math.min(now.getTime(), addDays(challenge.endDate, 1).getTime()))
  const floors = await Floor.find({ _id: { $in: challenge.floorIds } }).select('residentCount')
  const residentCountById = new Map(floors.map((floor) => [String(floor._id), floor.residentCount]))
  const series = []
  for (const result of challenge.results) {
    const days = await dailyTotals([result.floorId], result.resource, challenge.startDate, windowEnd)
    const residentCount = residentCountById.get(String(result.floorId))
    series.push({
      floorLabel: result.floorLabel,
      resource: result.resource,
      days: days.map((day) => ({ day: day.day, perCapita: round2(day.total / residentCount) })),
    })
  }
  return series
}
