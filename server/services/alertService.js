import Reading from '../models/Reading.js'
import Alert from '../models/Alert.js'
import { getSettings } from './settingsService.js'
import { dailyTotals } from './consumptionQueries.js'
import { addDays, startOfIstDay, istHourOf, HOUR_MS } from './istTime.js'
import {
  SAME_HOUR_HISTORY_DAYS,
  MIN_HISTORY_DAYS,
  HIGH_SEVERITY_MEAN_PERCENT,
  DAILY_TOTAL_PERCENT,
  DAILY_TOTAL_HISTORY_DAYS,
  NIGHT_LEAK_START_HOUR_IST,
  NIGHT_LEAK_END_HOUR_IST,
  NIGHT_LEAK_CONSECUTIVE_HOURS,
} from '../config/usageRules.js'

const average = (numbers) => numbers.reduce((sum, number) => sum + number, 0) / numbers.length

function standardDeviation(numbers, meanValue) {
  return Math.sqrt(average(numbers.map((number) => (number - meanValue) ** 2)))
}

function severityFor(observedValue, expectedValue) {
  return observedValue > (expectedValue * HIGH_SEVERITY_MEAN_PERCENT) / 100 ? 'high' : 'medium'
}

function absoluteThresholdFindings(reading, settings) {
  const maxAllowedValue =
    reading.resource === 'electricity'
      ? settings.absoluteMaxElectricityKwhPerHour
      : settings.absoluteMaxWaterLitresPerHour
  if (!maxAllowedValue || reading.value <= maxAllowedValue) return []
  return [
    {
      rule: 'absolute-threshold',
      severity: severityFor(reading.value, maxAllowedValue),
      observedValue: reading.value,
      expectedValue: maxAllowedValue,
    },
  ]
}

async function sameHourFindings(reading, settings) {
  const history = await Reading.find({
    floorId: reading.floorId,
    resource: reading.resource,
    timestamp: { $gte: addDays(reading.timestamp, -SAME_HOUR_HISTORY_DAYS), $lt: reading.timestamp },
  }).select('timestamp value')
  const sameHourValues = history
    .filter((past) => past.timestamp.getUTCHours() === reading.timestamp.getUTCHours())
    .map((past) => past.value)
  if (sameHourValues.length < MIN_HISTORY_DAYS) return []

  const meanValue = average(sameHourValues)
  if (meanValue <= 0) return []
  const spikeLimit = Math.min(
    meanValue + settings.spikeStdDevMultiplier * standardDeviation(sameHourValues, meanValue),
    (meanValue * settings.spikeMeanPercent) / 100,
  )
  if (reading.value <= spikeLimit) return []
  return [
    {
      rule: 'same-hour-spike',
      severity: severityFor(reading.value, meanValue),
      observedValue: reading.value,
      expectedValue: meanValue,
    },
  ]
}

async function dailyTotalFindings(reading) {
  const dayStart = startOfIstDay(reading.timestamp)
  const [todayRow] = await dailyTotals([reading.floorId], reading.resource, dayStart, addDays(dayStart, 1))
  const previousDays = await dailyTotals(
    [reading.floorId],
    reading.resource,
    addDays(dayStart, -DAILY_TOTAL_HISTORY_DAYS),
    dayStart,
  )
  if (!todayRow || previousDays.length < DAILY_TOTAL_HISTORY_DAYS) return []
  const sevenDayAverage = average(previousDays.map((day) => day.total))
  if (todayRow.total <= (sevenDayAverage * DAILY_TOTAL_PERCENT) / 100) return []
  return [
    {
      rule: 'daily-total',
      severity: severityFor(todayRow.total, sevenDayAverage),
      observedValue: todayRow.total,
      expectedValue: sevenDayAverage,
    },
  ]
}

async function nightLeakFindings(reading, settings) {
  if (reading.resource !== 'water') return []
  const hourIst = istHourOf(reading.timestamp)
  const firstHourNeeded = NIGHT_LEAK_START_HOUR_IST + NIGHT_LEAK_CONSECUTIVE_HOURS - 1
  if (hourIst < firstHourNeeded || hourIst >= NIGHT_LEAK_END_HOUR_IST) return []

  const windowStart = new Date(reading.timestamp.getTime() - (NIGHT_LEAK_CONSECUTIVE_HOURS - 1) * HOUR_MS)
  const recentReadings = await Reading.find({
    floorId: reading.floorId,
    resource: 'water',
    timestamp: { $gte: windowStart, $lte: reading.timestamp },
  }).select('value')
  const isLeakSuspected =
    recentReadings.length === NIGHT_LEAK_CONSECUTIVE_HOURS &&
    recentReadings.every((recent) => recent.value > settings.nightLeakLitresPerHour)
  if (!isLeakSuspected) return []
  return [
    {
      rule: 'night-leak',
      severity: 'high',
      observedValue: reading.value,
      expectedValue: settings.nightLeakLitresPerHour,
    },
  ]
}

// One non-resolved alert per floor + resource + rule; repeats update it
function saveAlert(reading, finding) {
  return Alert.findOneAndUpdate(
    { floorId: reading.floorId, resource: reading.resource, rule: finding.rule, status: { $ne: 'resolved' } },
    {
      $set: {
        blockId: reading.blockId,
        severity: finding.severity,
        observedValue: finding.observedValue,
        expectedValue: finding.expectedValue,
        triggeredAt: reading.timestamp,
        isSample: reading.isSample,
      },
      $setOnInsert: { status: 'open' },
    },
    { upsert: true },
  )
}

export async function checkReading(reading) {
  const settings = await getSettings()
  const findings = [
    ...absoluteThresholdFindings(reading, settings),
    ...(await sameHourFindings(reading, settings)),
    ...(await dailyTotalFindings(reading)),
    ...(await nightLeakFindings(reading, settings)),
  ]
  for (const finding of findings) await saveAlert(reading, finding)
  return findings.length
}
