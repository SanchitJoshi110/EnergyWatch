import { hourOfDayAverages } from './consumptionQueries.js'
import { addDays, startOfIstDay } from './istTime.js'
import { PEAK_BAND_FACTOR, PEAK_MIN_DAYS, PEAK_TOP_HOURS_COUNT } from '../config/usageRules.js'

const HOURS_PER_DAY = 24
const DAYS_PER_WEEK = 7
const round2 = (number) => Math.round(number * 100) / 100

export async function detectPeakHours(floorIds, resource, periodDays, now = new Date()) {
  const from = addDays(startOfIstDay(now), -periodDays)
  const { byHour, byWeekdayHour, dayCount } = await hourOfDayAverages(floorIds, resource, from, now)
  if (dayCount < PEAK_MIN_DAYS) {
    return { hasEnoughData: false, message: 'Not enough data to detect peak hours' }
  }

  const hourlyAverages = Array(HOURS_PER_DAY).fill(null)
  byHour.forEach((row) => {
    hourlyAverages[row._id] = round2(row.average)
  })
  const availableAverages = hourlyAverages.filter((average) => average !== null)
  const overallHourlyAverage = availableAverages.reduce((sum, average) => sum + average, 0) / availableAverages.length

  // highest first; ties keep the earlier hour first
  const rankedHours = hourlyAverages
    .map((average, hour) => ({ hour, average }))
    .filter((entry) => entry.average !== null)
    .sort((first, second) => second.average - first.average || first.hour - second.hour)
  const peakBandHours = rankedHours
    .filter((entry) => entry.average >= PEAK_BAND_FACTOR * overallHourlyAverage)
    .map((entry) => entry.hour)
    .sort((first, second) => first - second)

  const heatmap = Array.from({ length: DAYS_PER_WEEK }, () => Array(HOURS_PER_DAY).fill(null)) // [Mon..Sun][hour]
  byWeekdayHour.forEach((row) => {
    heatmap[row._id.weekday - 1][row._id.hour] = round2(row.average)
  })

  return {
    hasEnoughData: true,
    peakHour: rankedHours[0],
    topHours: rankedHours.slice(0, PEAK_TOP_HOURS_COUNT),
    peakBandHours,
    overallHourlyAverage: round2(overallHourlyAverage),
    hourlyAverages,
    heatmap,
  }
}
