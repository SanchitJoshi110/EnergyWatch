import Floor from '../models/Floor.js'
import Challenge from '../models/Challenge.js'
import Leaderboard from '../models/Leaderboard.js'
import { dailyTotals } from './consumptionQueries.js'
import { addDays } from './istTime.js'
import { BASELINE_WEEKS, BASELINE_MIN_DAYS, LEADERBOARD_MIN_DATA_PERCENT } from '../config/usageRules.js'

const HOURS_PER_WEEK = 7 * 24
const round2 = (number) => Math.round(number * 100) / 100
const sumTotals = (days) => days.reduce((sum, day) => sum + day.total, 0)

async function computeFloorEntry(floor, weekStart, resource) {
  const weekDays = await dailyTotals([floor._id], resource, weekStart, addDays(weekStart, 7))
  const baselineDays = await dailyTotals([floor._id], resource, addDays(weekStart, -BASELINE_WEEKS * 7), weekStart)
  const readingCount = weekDays.reduce((sum, day) => sum + day.readingCount, 0)
  const coveragePercent = round2((readingCount / HOURS_PER_WEEK) * 100)

  const perCapitaUsage = weekDays.length ? round2(sumTotals(weekDays) / weekDays.length / floor.residentCount) : null
  const baselinePerCapita =
    baselineDays.length >= BASELINE_MIN_DAYS ? round2(sumTotals(baselineDays) / baselineDays.length / floor.residentCount) : null
  const canCompare = perCapitaUsage !== null && baselinePerCapita
  const reductionPercent = canCompare ? round2(((baselinePerCapita - perCapitaUsage) / baselinePerCapita) * 100) : null

  return {
    floorId: floor._id,
    blockId: floor.blockId._id,
    floorLabel: `${floor.blockId.code}-${floor.floorNo}`,
    perCapitaUsage,
    baselinePerCapita,
    reductionPercent,
    coveragePercent,
    isInsufficient: coveragePercent < LEADERBOARD_MIN_DATA_PERCENT || reductionPercent === null,
  }
}

// Highest reduction first; ties -> lower per-capita use. Insufficient floors last, unranked.
export function rankEntries(entries) {
  const rankedEntries = entries
    .filter((entry) => !entry.isInsufficient)
    .sort((first, second) => second.reductionPercent - first.reductionPercent || first.perCapitaUsage - second.perCapitaUsage)
  rankedEntries.forEach((entry, index) => {
    entry.rank = index + 1
  })
  const unrankedEntries = entries
    .filter((entry) => entry.isInsufficient)
    .map((entry) => ({ ...entry, rank: null }))
    .sort((first, second) => first.floorLabel.localeCompare(second.floorLabel))
  return [...rankedEntries, ...unrankedEntries]
}

async function computeRankedWeek(weekStart, resource) {
  const floors = await Floor.find({ isActive: true, residentCount: { $gt: 0 } }).populate('blockId', 'code')
  const entries = []
  for (const floor of floors) entries.push(await computeFloorEntry(floor, weekStart, resource))
  return rankEntries(entries)
}

async function loadSeasonPoints(resource) {
  const challenges = await Challenge.find({ isFinalized: true }).select('results')
  const pointsByFloorId = new Map()
  for (const challenge of challenges) {
    for (const result of challenge.results.filter((item) => item.resource === resource)) {
      const key = String(result.floorId)
      pointsByFloorId.set(key, (pointsByFloorId.get(key) ?? 0) + result.points)
    }
  }
  return pointsByFloorId
}

async function buildWeekEntries(weekStart, resource) {
  const currentEntries = await computeRankedWeek(weekStart, resource)
  const previousEntries = await computeRankedWeek(addDays(weekStart, -7), resource)
  const previousRankByFloorId = new Map(previousEntries.map((entry) => [String(entry.floorId), entry.rank]))
  const pointsByFloorId = await loadSeasonPoints(resource)
  return currentEntries.map((entry) => {
    const previousRank = previousRankByFloorId.get(String(entry.floorId))
    const hasMovement = entry.rank !== null && previousRank
    return {
      ...entry,
      rankChange: hasMovement ? previousRank - entry.rank : null,
      points: pointsByFloorId.get(String(entry.floorId)) ?? 0,
    }
  })
}

export async function storeLeaderboard(weekStart, resource) {
  const entries = await buildWeekEntries(weekStart, resource)
  return Leaderboard.findOneAndUpdate({ weekStart, resource }, { entries }, { upsert: true, new: true })
}

export async function getWeeklyLeaderboard(weekStart, resource) {
  const stored = await Leaderboard.findOne({ weekStart, resource }).lean()
  if (stored) return stored.entries
  return buildWeekEntries(weekStart, resource)
}

export function getChallengeLeaderboard(challenge, resource) {
  const entries = challenge.results
    .filter((result) => result.resource === resource)
    .map((result) => ({
      floorId: result.floorId,
      floorLabel: result.floorLabel,
      perCapitaUsage: result.actualPerCapita ?? null,
      baselinePerCapita: result.baselinePerCapita,
      reductionPercent: result.reductionPercent ?? null,
      isInsufficient: result.reductionPercent == null,
      points: result.points,
      rankChange: null,
    }))
  return rankEntries(entries)
}
