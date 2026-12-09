import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '../context/AuthContext'
import { fetchAlerts, fetchLeaderboard, fetchSummary, fetchTrends, getErrorMessage } from '../services/energyWatchApi'
import { formatNumber, formatPercentChange } from '../services/numberFormat'

const ELECTRICITY_COLOR = '#1d4ed8'
const WATER_COLOR = '#004e47'
const RESOURCE_CARD = {
  electricity: { title: "Today's Electricity", unit: 'kWh', icon: 'bolt', iconColor: 'text-primary' },
  water: { title: "Today's Water", unit: 'Litres', icon: 'water_drop', iconColor: 'text-tertiary' },
}

// negative change (using less) is good
function changeBadgeClass(percent) {
  return percent !== null && percent <= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
}

function getChallengeProgress(challenge) {
  const reductions = challenge.results.map((result) => result.reductionPercent).filter((value) => value != null)
  if (reductions.length === 0) return { progressPercent: 0, currentReduction: null }
  const currentReduction = reductions.reduce((sum, value) => sum + value, 0) / reductions.length
  return { progressPercent: Math.max(0, Math.min(100, (currentReduction / challenge.targetPercent) * 100)), currentReduction }
}

function getDaysRemaining(challenge) {
  const lastDayEnd = new Date(challenge.endDate).getTime() + 24 * 60 * 60 * 1000
  return Math.max(0, Math.ceil((lastDayEnd - Date.now()) / (24 * 60 * 60 * 1000)))
}

function ResourceCard({ resourceSummary }) {
  const card = RESOURCE_CARD[resourceSummary.resource]
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
      <div className="flex justify-between items-start">
        <div>
          <span className="text-label-md font-label-md text-on-surface-variant uppercase tracking-wider">{card.title}</span>
          <div className="text-headline-lg font-headline-lg text-on-background mt-1 tabular-nums">
            {formatNumber(resourceSummary.todayTotal)} <span className="text-title-lg font-title-lg font-normal text-on-surface-variant">{card.unit}</span>
          </div>
        </div>
        <div className={`p-3 bg-surface-container-low rounded-lg ${card.iconColor}`}>
          <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>{card.icon}</span>
        </div>
      </div>
      <div className="flex items-center justify-between mt-space-lg pt-space-md border-t border-outline-variant">
        <span className="text-body-sm text-on-surface-variant">
          Compared to yesterday same time · {formatNumber(resourceSummary.perResidentToday)} {card.unit}/resident
        </span>
        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm font-label-sm ${changeBadgeClass(resourceSummary.changeVsYesterdayPercent)}`}>
          <span className="material-symbols-outlined text-sm">
            {resourceSummary.changeVsYesterdayPercent !== null && resourceSummary.changeVsYesterdayPercent <= 0 ? 'trending_down' : 'trending_up'}
          </span>
          {formatPercentChange(resourceSummary.changeVsYesterdayPercent)}
        </span>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { scopeParams, isScopeReady } = useOutletContext()
  const [summary, setSummary] = useState(null)
  const [openAlerts, setOpenAlerts] = useState([])
  const [leaderboardEntries, setLeaderboardEntries] = useState([])
  const [hourlyPoints, setHourlyPoints] = useState([])
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!isScopeReady) return
    setErrorMessage('')
    Promise.all([
      fetchSummary(scopeParams),
      fetchAlerts({ status: 'open', ...scopeParams }),
      fetchLeaderboard({ week: 'current', resource: 'electricity' }),
      fetchTrends({ view: 'daily', resource: 'electricity', ...scopeParams }),
      fetchTrends({ view: 'daily', resource: 'water', ...scopeParams }),
    ])
      .then(([summaryResult, alerts, leaderboard, electricityTrend, waterTrend]) => {
        setSummary(summaryResult)
        setOpenAlerts(alerts)
        setLeaderboardEntries(leaderboard.entries)
        setHourlyPoints(
          electricityTrend.points.map((point, index) => ({
            hour: `${String(point.hour).padStart(2, '0')}:00`,
            electricity: point.value,
            water: waterTrend.points[index].value === null ? null : Math.round(waterTrend.points[index].value / 100),
          })),
        )
      })
      .catch((error) => setErrorMessage(getErrorMessage(error)))
  }, [scopeParams.floorId, scopeParams.blockId, isScopeReady]) // eslint-disable-line react-hooks/exhaustive-deps

  if (errorMessage) {
    return (
      <div role="alert" className="bg-error-container text-on-error-container rounded-xl p-space-lg">
        {errorMessage}
      </div>
    )
  }
  if (!summary) return <div className="text-on-surface-variant">Loading dashboard...</div>

  const rankedEntries = leaderboardEntries.filter((entry) => entry.rank !== null)
  const ownEntry = rankedEntries.find((entry) => entry.floorId === user.floor?._id)
  const topThreeEntries = rankedEntries.slice(0, 3)
  const activeChallenge = summary.activeChallenge
  const challengeProgress = activeChallenge ? getChallengeProgress(activeChallenge) : null
  const firstAlert = openAlerts[0]

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg shadow-sm">
        <div>
          <div className="text-label-sm font-label-sm text-secondary font-semibold uppercase tracking-wider mb-1">Live Operational Overview</div>
          <h1 className="text-headline-md font-headline-md text-on-background">Welcome back, {user.name}</h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            {summary.residentCount} residents in the selected area. Readings are entered hourly by wardens.
          </p>
        </div>
        <div className="flex items-center gap-space-md">
          <div className="bg-surface-container-low px-space-md py-space-sm rounded-lg border border-outline-variant text-right">
            <div className="text-label-sm font-label-sm text-on-surface-variant">System Status</div>
            <div className={`text-label-lg font-label-lg flex items-center gap-1 justify-end font-semibold ${summary.openAlertCount ? 'text-secondary' : 'text-tertiary'}`}>
              <span className={`w-2 h-2 rounded-full ${summary.openAlertCount ? 'bg-secondary' : 'bg-tertiary'}`}></span>
              {summary.openAlertCount ? `${summary.openAlertCount} open alerts` : 'All Meters Normal'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
        {summary.resources.map((resourceSummary) => (
          <ResourceCard key={resourceSummary.resource} resourceSummary={resourceSummary} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-lg">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg shadow-sm flex flex-col justify-between lg:col-span-2">
          <div>
            <div className="flex items-center justify-between mb-space-md">
              <h2 className="text-title-lg font-title-lg text-on-background flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary">warning</span> Active Alerts
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-label-sm font-label-sm bg-amber-100 text-amber-800">{openAlerts.length} Open</span>
            </div>
            {firstAlert ? (
              <div className="bg-amber-50/60 border border-amber-200 rounded-lg p-space-md flex items-start gap-space-md">
                <div className="p-2 bg-secondary-container text-on-secondary-container rounded-lg mt-0.5">
                  <span className="material-symbols-outlined">{firstAlert.resource === 'water' ? 'water_drop' : 'bolt'}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-label-lg font-label-lg text-on-background">
                      Block {firstAlert.blockId.code} - Floor {firstAlert.floorId.floorNo}: {firstAlert.rule.replace(/-/g, ' ')}
                    </h3>
                    <span className="text-body-sm text-on-surface-variant">{new Date(firstAlert.triggeredAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>
                  </div>
                  <p className="text-body-md text-on-surface-variant mt-1">
                    Observed {formatNumber(firstAlert.observedValue)} vs expected {formatNumber(firstAlert.expectedValue)} ({firstAlert.severity} severity).
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-body-md text-on-surface-variant">No open alerts. Usage is within normal limits.</p>
            )}
          </div>
          <div className="mt-space-lg pt-space-md border-t border-outline-variant flex items-center justify-between text-body-sm text-on-surface-variant">
            <span>{openAlerts.length > 1 ? `${openAlerts.length - 1} more open alerts.` : 'Alerts refresh every minute.'}</span>
            <Link className="text-primary font-medium hover:underline flex items-center gap-1" to="/alerts">
              View All Alerts <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-space-md">
              <h2 className="text-title-lg font-title-lg text-on-background flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">emoji_events</span> Challenges
              </h2>
            </div>
            {activeChallenge ? (
              <>
                <div className="text-label-lg font-label-lg text-on-background">{activeChallenge.name}</div>
                <p className="text-body-sm text-on-surface-variant mt-1">Target: reduce {activeChallenge.resource} use by {activeChallenge.targetPercent}%.</p>
                <div className="mt-space-lg">
                  <div className="flex justify-between text-label-md font-label-md mb-1">
                    <span className="text-on-surface-variant">Progress</span>
                    <span className="font-bold text-primary tabular-nums">{formatNumber(challengeProgress.progressPercent, 0)}% of target</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-3 rounded-full overflow-hidden">
                    <div className="bg-primary-container h-full rounded-full" style={{ width: `${challengeProgress.progressPercent}%` }}></div>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-body-md text-on-surface-variant">No active challenge right now.</p>
            )}
          </div>
          <div className="mt-space-lg pt-space-md border-t border-outline-variant flex items-center justify-between">
            <span className="text-body-sm text-on-surface-variant">{activeChallenge ? `${getDaysRemaining(activeChallenge)} days remaining` : ' '}</span>
            <Link className="text-label-md font-label-md text-primary font-semibold" to="/challenges">All challenges</Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-lg">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-space-md">
              <h2 className="text-title-lg font-title-lg text-on-background flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">leaderboard</span> Floor Ranking
              </h2>
              <span className="text-label-sm font-label-sm text-on-surface-variant">Out of {rankedEntries.length} floors</span>
            </div>
            <div className="bg-surface-container-low p-space-md rounded-xl border border-outline-variant text-center my-space-md">
              <div className="text-label-sm font-label-sm text-on-surface-variant uppercase">Your Floor Standing</div>
              <div className="text-headline-lg font-headline-lg text-primary my-1">
                {ownEntry ? `#${ownEntry.rank}` : '-'} <span className="text-title-md font-title-md text-on-surface-variant font-normal">Place</span>
              </div>
              <div className="text-body-sm text-tertiary font-medium">
                {ownEntry ? `${formatNumber(ownEntry.reductionPercent)}% reduction vs baseline` : 'Not ranked this week'}
              </div>
            </div>
            <div className="space-y-2 mt-space-md">
              {topThreeEntries.map((entry) => {
                const isOwnFloor = entry.floorId === user.floor?._id
                return (
                  <div key={entry.floorId} className={`flex items-center justify-between text-body-md py-1.5 border-b border-outline-variant/60 ${isOwnFloor ? 'bg-primary-fixed/30 px-2 rounded' : ''}`}>
                    <span className={`flex items-center gap-2 ${isOwnFloor ? 'font-bold text-primary' : 'font-medium'}`}>
                      <span className="w-5 text-center">{entry.rank}</span> {entry.floorLabel}{isOwnFloor ? ' (You)' : ''}
                    </span>
                    <span className={`tabular-nums ${isOwnFloor ? 'font-bold text-primary' : 'text-on-surface-variant'}`}>{formatNumber(entry.perCapitaUsage)} kWh/day</span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="mt-space-lg pt-space-md border-t border-outline-variant">
            <Link className="text-primary font-medium text-label-lg hover:underline flex items-center justify-center gap-1" to="/leaderboard">
              Full Leaderboard Breakdown <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg shadow-sm flex flex-col justify-between lg:col-span-2">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm mb-space-md">
              <div>
                <h2 className="text-title-lg font-title-lg text-on-background">Hourly Consumption Today</h2>
                <p className="text-body-sm text-on-surface-variant">Electricity (kWh) vs water (100 L)</p>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyPoints}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#c4c5d7" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={2} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="electricity" name="Electricity (kWh)" fill={ELECTRICITY_COLOR} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="water" name="Water (100 L)" fill={WATER_COLOR} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mt-space-lg pt-space-md border-t border-outline-variant flex items-center justify-between text-body-sm text-on-surface-variant">
            <span>Hours without a reading are shown as gaps.</span>
            <Link className="text-primary font-medium hover:underline flex items-center gap-1" to="/peak-hours">
              Peak hours <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
