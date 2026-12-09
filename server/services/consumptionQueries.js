import Reading from '../models/Reading.js'
import { IST_TIMEZONE } from './istTime.js'

const DAY_FORMAT = '%Y-%m-%d'

function matchReadings(floorIds, resource, from, to) {
  return { $match: { floorId: { $in: floorIds }, resource, timestamp: { $gte: from, $lt: to } } }
}

export function percentChange(currentValue, previousValue) {
  if (!previousValue) return null
  return Math.round(((currentValue - previousValue) / previousValue) * 1000) / 10
}

export async function sumReadings(floorIds, resource, from, to) {
  const [totalRow] = await Reading.aggregate([
    matchReadings(floorIds, resource, from, to),
    { $group: { _id: null, total: { $sum: '$value' } } },
  ])
  return totalRow ? totalRow.total : 0
}

// [{ day: 'YYYY-MM-DD' (IST), total, readingCount }]
export function dailyTotals(floorIds, resource, from, to) {
  return Reading.aggregate([
    matchReadings(floorIds, resource, from, to),
    {
      $group: {
        _id: { $dateToString: { format: DAY_FORMAT, date: '$timestamp', timezone: IST_TIMEZONE } },
        total: { $sum: '$value' },
        readingCount: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, day: '$_id', total: 1, readingCount: 1 } },
  ])
}

// [{ hour (IST 0-23), total }] summed over all given floors and days
export function hourlyTotals(floorIds, resource, from, to) {
  return Reading.aggregate([
    matchReadings(floorIds, resource, from, to),
    {
      $group: {
        _id: { $hour: { date: '$timestamp', timezone: IST_TIMEZONE } },
        total: { $sum: '$value' },
      },
    },
    { $project: { _id: 0, hour: '$_id', total: 1 } },
  ])
}

// [{ floorId, day, total }]
export function floorDailyTotals(floorIds, resource, from, to) {
  return Reading.aggregate([
    matchReadings(floorIds, resource, from, to),
    {
      $group: {
        _id: {
          floorId: '$floorId',
          day: { $dateToString: { format: DAY_FORMAT, date: '$timestamp', timezone: IST_TIMEZONE } },
        },
        total: { $sum: '$value' },
      },
    },
    { $project: { _id: 0, floorId: '$_id.floorId', day: '$_id.day', total: 1 } },
    { $sort: { day: 1 } },
  ])
}

// Block-level use per timestamp first, then averaged by hour and by weekday+hour
export async function hourOfDayAverages(floorIds, resource, from, to) {
  const [facetResult] = await Reading.aggregate([
    matchReadings(floorIds, resource, from, to),
    { $group: { _id: '$timestamp', total: { $sum: '$value' } } },
    {
      $project: {
        total: 1,
        parts: { $dateToParts: { date: '$_id', timezone: IST_TIMEZONE, iso8601: true } },
        day: { $dateToString: { format: DAY_FORMAT, date: '$_id', timezone: IST_TIMEZONE } },
      },
    },
    {
      $facet: {
        byHour: [{ $group: { _id: '$parts.hour', average: { $avg: '$total' } } }],
        byWeekdayHour: [
          {
            $group: {
              _id: { weekday: '$parts.isoDayOfWeek', hour: '$parts.hour' },
              average: { $avg: '$total' },
            },
          },
        ],
        days: [{ $group: { _id: '$day' } }],
      },
    },
  ])
  return {
    byHour: facetResult.byHour,
    byWeekdayHour: facetResult.byWeekdayHour,
    dayCount: facetResult.days.length,
  }
}
