import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fetchFloorTrends, fetchTrends, getErrorMessage } from '../services/energyWatchApi'
import { formatNumber, RESOURCE_UNITS } from '../services/numberFormat'

const RESOURCE_BUTTONS = [
  { resource: 'electricity', label: 'Electricity', icon: 'bolt' },
  { resource: 'water', label: 'Water', icon: 'water_drop' },
]
const ACTIVE_PILL = 'px-3 py-1.5 rounded-md font-label-md bg-primary text-on-primary transition-all duration-200 flex items-center gap-1.5'
const IDLE_PILL = 'px-3 py-1.5 rounded-md font-label-md text-on-surface-variant hover:text-on-surface transition-all duration-200 flex items-center gap-1.5'
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getIstToday() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
}

// Monday (IST) of the week containing the given YYYY-MM-DD date
function getWeekStart(dateText) {
  const date = new Date(`${dateText}T00:00:00Z`)
  const daysSinceMonday = (date.getUTCDay() + 6) % 7
  return new Date(date.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-4 py-12">
      <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant">
        <span className="material-symbols-outlined text-3xl">search_off</span>
      </div>
      <div className="max-w-sm">
        <h3 className="font-headline-sm text-headline-sm">No readings for this period</h3>
        <p className="font-body-md text-on-surface-variant mt-1">There is no utility data for the selected date or filters. Try a different day.</p>
      </div>
    </div>
  )
}

export default function TrendsPage() {
  const { scopeParams, isScopeReady } = useOutletContext()
  const [resource, setResource] = useState('electricity')
  const [dateText, setDateText] = useState(getIstToday())
  const [dailyTrend, setDailyTrend] = useState(null)
  const [weeklyTrend, setWeeklyTrend] = useState(null)
  const [floorTrend, setFloorTrend] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (!isScopeReady || !dateText) return
    setErrorMessage('')
    const weekStart = getWeekStart(dateText)
    Promise.all([
      fetchTrends({ view: 'daily', date: dateText, resource, ...scopeParams }),
      fetchTrends({ view: 'weekly', weekStart, resource, ...scopeParams }),
      fetchFloorTrends({ weekStart, resource, ...scopeParams }),
    ])
      .then(([daily, weekly, floors]) => {
        setDailyTrend(daily)
        setWeeklyTrend(weekly)
        setFloorTrend(floors)
      })
      .catch((error) => setErrorMessage(getErrorMessage(error)))
  }, [resource, dateText, scopeParams.floorId, scopeParams.blockId, isScopeReady, reloadCount]) // eslint-disable-line react-hooks/exhaustive-deps

  const unit = RESOURCE_UNITS[resource]
  const dailyPoints = dailyTrend?.points.map((point) => ({ ...point, label: `${String(point.hour).padStart(2, '0')}:00` })) ?? []
  const weeklyPoints = weeklyTrend?.points.map((point, index) => ({ ...point, label: WEEKDAY_LABELS[index] })) ?? []
  const hasDailyData = dailyPoints.some((point) => point.value !== null)
  const weeklyValues = weeklyPoints.map((point) => point.value).filter((value) => value !== null)
  const weekTotal = weeklyValues.reduce((sum, value) => sum + value, 0)
  const peakDay = weeklyPoints.reduce((best, point) => ((point.value ?? -1) > (best?.value ?? -1) ? point : best), null)
  const floors = floorTrend?.floors ?? []
  const averageFloorTotal = floors.length ? floors.reduce((sum, floor) => sum + floor.weekTotal, 0) / floors.length : 0

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline-lg text-headline-lg">Utility Trends</h2>
          <p className="font-body-md text-on-surface-variant">Detailed breakdown and temporal analysis of consumption across facilities.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-surface-container p-1 rounded-lg border border-outline-variant">
            {RESOURCE_BUTTONS.map((button) => (
              <button key={button.resource} onClick={() => setResource(button.resource)} className={resource === button.resource ? ACTIVE_PILL : IDLE_PILL}>
                <span className="material-symbols-outlined text-sm">{button.icon}</span> {button.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-lg border border-outline-variant">
            <span className="material-symbols-outlined text-on-surface-variant text-sm">calendar_today</span>
            <input
              aria-label="Date"
              className="bg-transparent border-0 p-0 font-label-md text-on-surface focus:ring-0"
              type="date"
              max={getIstToday()}
              value={dateText}
              onChange={(event) => setDateText(event.target.value)}
            />
          </div>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="bg-error-container text-on-error-container rounded-xl p-space-lg flex items-center justify-between">
          <span>{errorMessage}</span>
          <button onClick={() => setReloadCount(reloadCount + 1)} className="px-4 py-2 bg-primary text-on-primary rounded-lg font-label-lg">Retry</button>
        </div>
      )}

      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-headline-sm text-headline-sm">Hourly {resource === 'water' ? 'Water (Litres)' : 'Electricity'} Consumption</h3>
            <p className="font-body-sm text-on-surface-variant">Load profile across 24 hours (00:00 - 23:00), gaps mean no reading</p>
          </div>
        </div>
        {dailyTrend && !hasDailyData ? (
          <EmptyState />
        ) : (
          <div className="relative h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyPoints}>
                <defs>
                  <linearGradient id="dailyGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#c4c5d7" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={3} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => [`${formatNumber(value, 2)} ${unit}`, 'Usage']} />
                <Area type="monotone" dataKey="value" stroke="#1d4ed8" strokeWidth={3} fill="url(#dailyGradient)" connectNulls={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-headline-sm text-headline-sm">Weekly Daily Totals</h3>
              <p className="font-body-sm text-on-surface-variant">Week starting {weeklyTrend?.weekStart}</p>
            </div>
            <span className="font-label-md text-primary bg-primary-fixed px-2.5 py-1 rounded-full">
              Avg: {formatNumber(weeklyValues.length ? weekTotal / weeklyValues.length : 0, 0)} {unit}/day
            </span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#c4c5d7" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => [`${formatNumber(value, 1)} ${unit}`, 'Total']} />
                <Bar dataKey="value" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-between text-xs text-on-surface-variant px-1">
            <span>Total Week: {formatNumber(weekTotal, 0)} {unit}</span>
            {peakDay?.value ? <span className="text-secondary font-medium">{peakDay.label} Peak Recorded</span> : null}
          </div>
        </section>

        <section className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-headline-sm text-headline-sm">Block &amp; Floor Comparison</h3>
              <p className="font-body-sm text-on-surface-variant">Week total across {floors.length} floors</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 overflow-y-auto max-h-56 pr-1">
            {floors.map((floor) => {
              const percentVsAverage = averageFloorTotal ? ((floor.weekTotal - averageFloorTotal) / averageFloorTotal) * 100 : 0
              return (
                <div key={floor.floorId} className="flex items-center justify-between p-2.5 rounded-lg border border-outline-variant hover:bg-surface-container-low transition-all">
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-on-surface-variant">layers</span>
                    <p className="font-title-md text-title-md">Floor {floor.floorLabel}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-title-md text-title-md tabular-nums">{formatNumber(floor.weekTotal, 0)} {unit}</p>
                    <span className={`font-label-sm ${percentVsAverage > 10 ? 'text-secondary' : 'text-on-surface-variant'}`}>
                      {percentVsAverage > 0 ? '+' : ''}{formatNumber(percentVsAverage)}% vs avg
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </>
  )
}
