import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fetchPeakHours, getErrorMessage } from '../services/energyWatchApi'
import { formatHourRange, formatNumber, RESOURCE_UNITS } from '../services/numberFormat'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const PERIOD_OPTIONS = [7, 14, 30]
const HEATMAP_GRID_STYLE = { gridTemplateColumns: 'repeat(25, minmax(0, 1fr))' }
const ACTIVE_RESOURCE = 'px-3 py-1.5 rounded-md text-label-md font-label-md bg-primary text-on-primary shadow-sm transition-all'
const IDLE_RESOURCE = 'px-3 py-1.5 rounded-md text-label-md font-label-md text-on-surface-variant hover:text-on-surface transition-all'
const ACTIVE_PERIOD = 'px-3 py-1.5 rounded-md text-label-md font-label-md bg-surface-container-lowest text-on-surface font-semibold shadow-sm transition-all'
const IDLE_PERIOD = 'px-3 py-1.5 rounded-md text-label-md font-label-md text-on-surface-variant hover:text-on-surface transition-all'

// five intensity steps relative to the highest cell, using the Stitch heatmap classes
function heatmapCellClass(value, maxValue) {
  if (value === null) return 'bg-surface-container-low border border-outline-variant/40'
  const ratio = value / maxValue
  if (ratio < 0.25) return 'bg-surface-container-low border border-outline-variant/40'
  if (ratio < 0.5) return 'bg-blue-200'
  if (ratio < 0.7) return 'bg-blue-400'
  if (ratio < 0.9) return 'bg-primary'
  return 'bg-primary-container'
}

export default function PeakHoursPage() {
  const { scopeParams, isScopeReady } = useOutletContext()
  const [resource, setResource] = useState('electricity')
  const [periodDays, setPeriodDays] = useState(7)
  const [peakResult, setPeakResult] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!isScopeReady) return
    setErrorMessage('')
    fetchPeakHours({ resource, days: periodDays, ...scopeParams })
      .then(setPeakResult)
      .catch((error) => setErrorMessage(getErrorMessage(error)))
  }, [resource, periodDays, scopeParams.floorId, scopeParams.blockId, isScopeReady]) // eslint-disable-line react-hooks/exhaustive-deps

  const unit = RESOURCE_UNITS[resource]
  const heatmapValues = peakResult?.hasEnoughData ? peakResult.heatmap.flat().filter((value) => value !== null) : []
  const maxHeatmapValue = Math.max(1, ...heatmapValues)

  return (
    <>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface-container-lowest p-4 rounded-xl border border-outline-variant shadow-sm">
        <div>
          <h1 className="text-headline-md font-headline-md text-on-surface">Peak Hours Analysis</h1>
          <p className="text-body-md font-body-md text-on-surface-variant">Identify high-demand intervals and optimize hostel utility consumption.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex bg-surface-container-low p-1 rounded-lg border border-outline-variant">
            {['electricity', 'water'].map((resourceName) => (
              <button key={resourceName} onClick={() => setResource(resourceName)} className={resource === resourceName ? ACTIVE_RESOURCE : IDLE_RESOURCE}>
                {resourceName === 'electricity' ? 'Electricity' : 'Water'}
              </button>
            ))}
          </div>
          <div className="inline-flex bg-surface-container-low p-1 rounded-lg border border-outline-variant">
            {PERIOD_OPTIONS.map((days) => (
              <button key={days} onClick={() => setPeriodDays(days)} className={periodDays === days ? ACTIVE_PERIOD : IDLE_PERIOD}>
                {days} Days
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMessage && <div role="alert" className="bg-error-container text-on-error-container rounded-xl p-space-lg">{errorMessage}</div>}
      {!peakResult && !errorMessage && <div className="text-on-surface-variant">Loading peak hours...</div>}
      {peakResult && !peakResult.hasEnoughData && (
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant shadow-sm text-on-surface-variant">{peakResult.message}</div>
      )}

      {peakResult?.hasEnoughData && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-gradient-to-br from-primary-container to-primary text-on-primary p-6 rounded-2xl shadow-md flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -right-8 -bottom-8 opacity-10">
                <span className="material-symbols-outlined" style={{ fontSize: '180px' }}>{resource === 'water' ? 'water_drop' : 'bolt'}</span>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="bg-white/20 text-white px-2.5 py-1 rounded-full text-label-sm font-label-sm tracking-wide uppercase">Last {periodDays} days</span>
                </div>
                <h2 className="text-headline-lg font-headline-lg text-white mb-2">
                  Peak {resource} hour: {formatHourRange(peakResult.peakHour.hour)}
                </h2>
                <p className="text-body-lg font-body-lg text-white/90 max-w-xl">
                  Average consumption peaks at <span className="font-bold underline">{formatNumber(peakResult.peakHour.average)} {unit}</span> in this hour.
                </p>
              </div>
              <div className="flex items-center gap-6 mt-6 pt-4 border-t border-white/20">
                <div>
                  <p className="text-label-sm font-label-sm text-white/70 uppercase">Average Hour</p>
                  <p className="text-title-md font-title-md text-white">{formatNumber(peakResult.overallHourlyAverage)} {unit}</p>
                </div>
                <div>
                  <p className="text-label-sm font-label-sm text-white/70 uppercase">Peak Band Hours</p>
                  <p className="text-title-md font-title-md text-white">{peakResult.peakBandHours.length} of 24</p>
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-title-md font-title-md text-on-surface font-bold">Top Three Peak Hours</h3>
                  <span className="text-label-sm font-label-sm text-on-surface-variant">Ranked by volume</span>
                </div>
                <div className="flex flex-col gap-3">
                  {peakResult.topHours.map((entry, index) => (
                    <div key={entry.hour} className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-outline-variant">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-label-md ${index === 0 ? 'bg-primary text-on-primary' : 'bg-surface-variant text-on-surface'}`}>{index + 1}</div>
                        <p className="text-label-lg font-label-lg text-on-surface font-semibold">{formatHourRange(entry.hour).replace('-', ' - ')}</p>
                      </div>
                      <p className={`text-label-lg font-label-lg font-bold ${index === 0 ? 'text-primary' : 'text-on-surface'}`}>{formatNumber(entry.average)} {unit}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h3 className="text-title-lg font-title-lg text-on-surface">Weekly Load Distribution Heatmap</h3>
                <p className="text-body-md font-body-md text-on-surface-variant">Average hourly consumption ({unit}) across Monday to Sunday. Amber ring = peak band.</p>
              </div>
              <div className="flex items-center gap-3 text-label-sm font-label-sm text-on-surface-variant">
                <span>Low</span>
                <div className="flex items-center gap-1">
                  <span className="w-4 h-4 rounded bg-surface-container-low border border-outline-variant"></span>
                  <span className="w-4 h-4 rounded bg-blue-200"></span>
                  <span className="w-4 h-4 rounded bg-blue-400"></span>
                  <span className="w-4 h-4 rounded bg-primary"></span>
                  <span className="w-4 h-4 rounded bg-primary-container"></span>
                </div>
                <span>High ({formatNumber(maxHeatmapValue, 0)} {unit})</span>
              </div>
            </div>
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[900px]">
                <div className="grid gap-1 mb-2 text-center text-label-sm font-label-sm text-on-surface-variant" style={HEATMAP_GRID_STYLE}>
                  <div className="text-left font-semibold">Day</div>
                  {Array.from({ length: 24 }, (_, hour) => <div key={hour}>{String(hour).padStart(2, '0')}</div>)}
                </div>
                <div className="flex flex-col gap-1.5">
                  {peakResult.heatmap.map((rowValues, weekdayIndex) => (
                    <div key={WEEKDAY_LABELS[weekdayIndex]} className="grid gap-1 items-center" style={HEATMAP_GRID_STYLE}>
                      <div className="text-label-md font-label-md font-semibold text-on-surface">{WEEKDAY_LABELS[weekdayIndex]}</div>
                      {rowValues.map((value, hour) => (
                        <div
                          key={hour}
                          className={`h-8 rounded ${heatmapCellClass(value, maxHeatmapValue)} ${peakResult.peakBandHours.includes(hour) ? 'ring-2 ring-amber-400' : ''}`}
                          title={`${WEEKDAY_LABELS[weekdayIndex]} ${String(hour).padStart(2, '0')}:00: ${value === null ? 'no data' : `${formatNumber(value, 2)} ${unit}`}`}
                        ></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
