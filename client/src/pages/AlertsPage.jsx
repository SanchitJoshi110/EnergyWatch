import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { acknowledgeAlert, fetchAlerts, getErrorMessage, resolveAlert } from '../services/energyWatchApi'
import { formatNumber, RESOURCE_UNITS } from '../services/numberFormat'

const MIN_NOTE_LENGTH = 5
const SELECT_CLASS = 'bg-surface-container-low text-on-surface border border-outline-variant rounded-lg px-3 py-1.5 text-body-md focus:ring-2 focus:ring-primary focus:outline-none'
const RULE_DESCRIPTIONS = {
  'same-hour-spike': 'Usage is well above the usual level for this hour of the day.',
  'daily-total': "Today's total is more than 150% of the floor's 7-day average.",
  'night-leak': 'Water kept flowing overnight for three hours in a row: suspected leak or open tap.',
  'absolute-threshold': 'Reading is above the maximum limit set by the administrator.',
}
const SEVERITY_BADGE = { high: 'bg-red-100 text-red-700', medium: 'bg-amber-100 text-amber-800' }
const STATUS_BADGE = { open: 'bg-amber-100 text-amber-800', acknowledged: 'bg-blue-100 text-primary-container', resolved: 'bg-emerald-100 text-emerald-800' }
const STATUS_LABEL = { open: 'Active', acknowledged: 'Acknowledged', resolved: 'Resolved' }
const VALUE_COLOR = { high: 'text-error', medium: 'text-amber-700' }

function formatAlertTime(isoText) {
  return new Date(isoText).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
}

function getAverageResolutionMinutes(alerts) {
  const resolvedAlerts = alerts.filter((alert) => alert.status === 'resolved' && alert.resolvedAt)
  if (resolvedAlerts.length === 0) return null
  const totalMinutes = resolvedAlerts.reduce((sum, alert) => sum + (new Date(alert.resolvedAt) - new Date(alert.triggeredAt)) / 60000, 0)
  return totalMinutes / resolvedAlerts.length
}

function SummaryCard({ title, value, note, badgeClass, icon }) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <span className="text-label-md font-label-md text-on-surface-variant uppercase tracking-wider">{title}</span>
        <span className={`w-8 h-8 rounded-full flex items-center justify-center ${badgeClass}`}>
          <span className="material-symbols-outlined text-lg">{icon}</span>
        </span>
      </div>
      <div className="text-headline-md font-headline-md text-on-surface tabular-nums">{value}</div>
      <div className="text-body-sm text-on-surface-variant mt-1">{note}</div>
    </div>
  )
}

export default function AlertsPage() {
  const { user } = useAuth()
  const { scopeParams, isScopeReady } = useOutletContext()
  const canManageAlerts = user.role === 'warden' || user.role === 'admin'
  const [alerts, setAlerts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [resourceFilter, setResourceFilter] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [searchText, setSearchText] = useState('')
  const [alertToResolve, setAlertToResolve] = useState(null)
  const [resolutionNote, setResolutionNote] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (!isScopeReady) return
    setIsLoading(true)
    fetchAlerts({ ...scopeParams, status: statusFilter || undefined, resource: resourceFilter || undefined })
      .then((result) => {
        setAlerts(result)
        setErrorMessage('')
      })
      .catch((error) => setErrorMessage(getErrorMessage(error)))
      .finally(() => setIsLoading(false))
  }, [scopeParams.floorId, scopeParams.blockId, isScopeReady, statusFilter, resourceFilter, reloadCount]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleAcknowledgeClick(alertId) {
    try {
      await acknowledgeAlert(alertId)
      setReloadCount(reloadCount + 1)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  async function handleResolveConfirm() {
    try {
      await resolveAlert(alertToResolve._id, resolutionNote)
      setAlertToResolve(null)
      setResolutionNote('')
      setReloadCount(reloadCount + 1)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  const visibleAlerts = alerts.filter((alert) => {
    const location = `block ${alert.blockId.code} floor ${alert.floorId.floorNo} ${alert.rule}`.toLowerCase()
    return (!severityFilter || alert.severity === severityFilter) && location.includes(searchText.toLowerCase())
  })
  const notResolvedCount = alerts.filter((alert) => alert.status !== 'resolved').length
  const highCount = alerts.filter((alert) => alert.status !== 'resolved' && alert.severity === 'high').length
  const pendingCount = alerts.filter((alert) => alert.status === 'open').length
  const averageMinutes = getAverageResolutionMinutes(alerts)
  const isNoteTooShort = resolutionNote.trim().length < MIN_NOTE_LENGTH

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-lg font-headline-lg text-on-surface mb-1">System Alerts &amp; Incidents</h1>
          <p className="text-body-lg text-on-surface-variant">Monitor, investigate, and resolve utility consumption anomalies across all hostel blocks.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard title="Total Active Alerts" value={notResolvedCount} note="Open or acknowledged" badgeClass="bg-error-container text-error" icon="warning" />
        <SummaryCard title="High Severity Count" value={highCount} note="Requires immediate attention" badgeClass="bg-red-100 text-red-700" icon="error" />
        <SummaryCard title="Pending Acknowledgment" value={pendingCount} note="Not yet acknowledged" badgeClass="bg-amber-100 text-amber-700" icon="schedule" />
        <SummaryCard title="Avg Resolution Time" value={averageMinutes === null ? '-' : `${formatNumber(averageMinutes, 0)}m`} note="Resolved alerts in this list" badgeClass="bg-blue-100 text-primary-container" icon="timer" />
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 shadow-sm flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex flex-col gap-1">
            <label htmlFor="alert-status" className="text-label-sm font-label-sm text-on-surface-variant">Status</label>
            <select id="alert-status" className={SELECT_CLASS} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All Statuses</option>
              <option value="open">Active</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="alert-resource" className="text-label-sm font-label-sm text-on-surface-variant">Resource</label>
            <select id="alert-resource" className={SELECT_CLASS} value={resourceFilter} onChange={(event) => setResourceFilter(event.target.value)}>
              <option value="">All Resources</option>
              <option value="electricity">Electricity</option>
              <option value="water">Water</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="alert-severity" className="text-label-sm font-label-sm text-on-surface-variant">Severity</label>
            <select id="alert-severity" className={SELECT_CLASS} value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)}>
              <option value="">All Severities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
            </select>
          </div>
        </div>
        <div className="w-full lg:w-72 flex flex-col gap-1">
          <label htmlFor="alert-search" className="text-label-sm font-label-sm text-on-surface-variant">Search Incidents</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-on-surface-variant">
              <span className="material-symbols-outlined text-sm">search</span>
            </span>
            <input
              id="alert-search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              className="w-full bg-surface-container-low text-on-surface text-body-md rounded-lg pl-9 pr-4 py-1.5 border border-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Filter by block, floor, rule..."
              type="text"
            />
          </div>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="bg-error-container text-on-error-container rounded-lg p-4 flex items-center justify-between">
          <span>{errorMessage}</span>
          <button onClick={() => setReloadCount(reloadCount + 1)} className="px-4 py-2 bg-primary text-on-primary rounded-lg text-label-lg">Retry</button>
        </div>
      )}

      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
          <div className="flex items-center gap-3">
            <span className="text-title-md font-title-md text-on-surface">Alert Stream</span>
            <span className="bg-primary-container text-on-primary text-xs font-semibold px-2.5 py-0.5 rounded-full">{visibleAlerts.length} Total</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-on-surface-variant text-label-sm font-label-sm uppercase border-b border-outline-variant">
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Resource</th>
                <th className="py-3 px-4">Description / Issue</th>
                <th className="py-3 px-4">Observed vs Expected</th>
                <th className="py-3 px-4">Status</th>
                {canManageAlerts && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-body-md text-on-surface">
              {visibleAlerts.map((alert) => (
                <tr key={alert._id} className="hover:bg-surface-container-low/50 transition-colors">
                  <td className="py-4 px-4">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-label-sm font-label-sm ${SEVERITY_BADGE[alert.severity]}`}>
                      {alert.severity === 'high' ? 'High' : 'Medium'}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-body-sm text-on-surface-variant">{formatAlertTime(alert.triggeredAt)}</td>
                  <td className="py-4 px-4 font-medium">Block {alert.blockId.code}, Fl {alert.floorId.floorNo}</td>
                  <td className="py-4 px-4">
                    <div className={`flex items-center gap-1.5 font-medium ${alert.resource === 'water' ? 'text-teal-700' : 'text-primary-container'}`}>
                      <span className="material-symbols-outlined text-sm">{alert.resource === 'water' ? 'water_drop' : 'bolt'}</span>
                      {alert.resource === 'water' ? 'Water' : 'Electricity'}
                    </div>
                  </td>
                  <td className="py-4 px-4 max-w-xs">
                    <div className="font-medium">{RULE_DESCRIPTIONS[alert.rule]}</div>
                    {alert.resolutionNote && <div className="text-body-sm text-on-surface-variant">Note: {alert.resolutionNote}</div>}
                  </td>
                  <td className="py-4 px-4 tabular-nums">
                    <span className={`${VALUE_COLOR[alert.severity]} font-semibold`}>{formatNumber(alert.observedValue)} {RESOURCE_UNITS[alert.resource]}</span>{' '}
                    <span className="text-on-surface-variant">vs</span> {formatNumber(alert.expectedValue)} {RESOURCE_UNITS[alert.resource]}
                  </td>
                  <td className="py-4 px-4">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-label-sm font-label-sm ${STATUS_BADGE[alert.status]}`}>{STATUS_LABEL[alert.status]}</span>
                  </td>
                  {canManageAlerts && (
                    <td className="py-4 px-4 text-right">
                      {alert.status !== 'resolved' && (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            disabled={alert.status === 'acknowledged'}
                            onClick={() => handleAcknowledgeClick(alert._id)}
                            className="px-2.5 py-1 bg-surface-container-low hover:bg-surface-container border border-outline-variant rounded text-label-sm font-label-sm text-on-surface disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Acknowledge
                          </button>
                          <button onClick={() => setAlertToResolve(alert)} className="px-2.5 py-1 bg-primary-container text-on-primary hover:bg-primary rounded text-label-sm font-label-sm">Resolve</button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!isLoading && visibleAlerts.length === 0 && <div className="p-6 text-on-surface-variant">No alerts match these filters.</div>}
        </div>
      </div>

      {alertToResolve && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/60 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
              <h3 className="text-title-lg font-title-lg text-on-surface">Resolve Alert</h3>
              <button aria-label="Close" className="text-on-surface-variant hover:text-on-surface" onClick={() => setAlertToResolve(null)}>
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="bg-surface-container-low p-4 rounded-lg border border-outline-variant text-body-md flex flex-col gap-2">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Location:</span>
                  <span className="font-semibold text-on-surface">Block {alertToResolve.blockId.code}, Floor {alertToResolve.floorId.floorNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Issue:</span>
                  <span className="font-semibold text-error">{formatNumber(alertToResolve.observedValue)} {RESOURCE_UNITS[alertToResolve.resource]}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="resolution-note" className="text-label-lg font-label-lg text-on-surface">Resolution Notes &amp; Reference</label>
                <textarea
                  id="resolution-note"
                  value={resolutionNote}
                  onChange={(event) => setResolutionNote(event.target.value)}
                  className="w-full bg-surface-container-low text-on-surface text-body-md rounded-lg p-3 border border-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter notes or technician dispatch reference #..."
                  rows="4"
                ></textarea>
                <span className="text-body-sm text-on-surface-variant">At least {MIN_NOTE_LENGTH} characters are required.</span>
              </div>
            </div>
            <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant flex items-center justify-end gap-3">
              <button onClick={() => setAlertToResolve(null)} className="px-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg text-label-lg font-label-lg text-on-surface hover:bg-surface-container">Cancel</button>
              <button disabled={isNoteTooShort} onClick={handleResolveConfirm} className="px-4 py-2 bg-primary-container text-on-primary rounded-lg text-label-lg font-label-lg hover:bg-primary disabled:opacity-50">Confirm Resolution</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
