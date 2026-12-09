import cron from 'node-cron'
import Reading from '../models/Reading.js'
import { checkReading } from '../services/alertService.js'
import { evaluateAllChallenges } from '../services/challengeService.js'
import { storeLeaderboard } from '../services/leaderboardService.js'
import { addDays, startOfIstWeek } from '../services/istTime.js'
import { RESOURCES } from '../config/usageRules.js'

const UNCHECKED_BATCH_SIZE = 500
const CRON_OPTIONS = { timezone: 'Asia/Kolkata' }

// A failing job is logged and retried at its next run; it never blocks reading entry
function scheduleSafely(jobName, cronExpression, jobFunction) {
  cron.schedule(
    cronExpression,
    async () => {
      try {
        await jobFunction()
      } catch (error) {
        console.error(`Job "${jobName}" failed, will retry at next run:`, error.message)
      }
    },
    CRON_OPTIONS,
  )
}

export async function checkUncheckedReadings() {
  const uncheckedReadings = await Reading.find({ isAlertChecked: false })
    .sort({ timestamp: 1 })
    .limit(UNCHECKED_BATCH_SIZE)
  const checkedIds = []
  for (const reading of uncheckedReadings) {
    try {
      await checkReading(reading)
      checkedIds.push(reading._id)
    } catch (error) {
      console.error('Alert check failed for reading', reading._id, error.message)
    }
  }
  if (checkedIds.length) await Reading.updateMany({ _id: { $in: checkedIds } }, { isAlertChecked: true })
}

async function refreshWeeklyLeaderboards() {
  const finishedWeekStart = addDays(startOfIstWeek(new Date()), -7)
  for (const resource of RESOURCES) await storeLeaderboard(finishedWeekStart, resource)
}

export function startScheduledJobs() {
  scheduleSafely('alert-check', '* * * * *', checkUncheckedReadings) // every minute
  scheduleSafely('challenge-evaluation', '10 0 * * *', evaluateAllChallenges) // nightly 00:10 IST
  scheduleSafely('leaderboard-refresh', '30 0 * * 1', refreshWeeklyLeaderboards) // Monday 00:30 IST
}
