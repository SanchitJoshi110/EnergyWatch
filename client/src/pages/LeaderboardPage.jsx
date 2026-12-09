import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchChallenges, fetchLeaderboard, getErrorMessage } from '../services/energyWatchApi'
import { formatNumber, RESOURCE_UNITS } from '../services/numberFormat'

const PODIUM_STYLES = [
  { rank: 2, order: 'order-2 md:order-1', label: '#2 Silver', iconColor: 'text-slate-500', card: 'bg-surface border border-outline-variant p-space-lg rounded-xl flex flex-col gap-space-md relative shadow-sm' },
  { rank: 1, order: 'order-1 md:order-2', label: '#1 Champion', iconColor: '', card: 'bg-surface border-2 border-primary-container p-space-lg rounded-xl flex flex-col gap-space-md relative shadow-md bg-gradient-to-b from-surface to-surface-container-low -mt-4' },
  { rank: 3, order: 'order-3', label: '#3 Bronze', iconColor: 'text-amber-700', card: 'bg-surface border border-outline-variant p-space-lg rounded-xl flex flex-col gap-space-md relative shadow-sm' },
]

function ReductionText({ reductionPercent }) {
  const isReduced = reductionPercent > 0
  const displayedPercent = -reductionPercent
  return (
    <span className={isReduced ? 'text-emerald-600' : 'text-red-600'}>
      {displayedPercent > 0 ? '+' : ''}{formatNumber(displayedPercent)}%
    </span>
  )
}

function RankChange({ rankChange }) {
  if (!rankChange) {
    return <span className="flex items-center gap-1 text-slate-500 font-medium text-label-md"><span className="material-symbols-outlined text-sm">remove</span> 0</span>
  }
  const isImproved = rankChange > 0
  return (
    <span className={`flex items-center gap-1 font-medium text-label-md ${isImproved ? 'text-emerald-600' : 'text-red-600'}`}>
      <span className="material-symbols-outlined text-sm">{isImproved ? 'trending_up' : 'trending_down'}</span> {isImproved ? '+' : ''}{rankChange}
    </span>
  )
}

function PodiumCard({ entry, style, resource }) {
  const unit = RESOURCE_UNITS[resource]
  return (
    <div className={`${style.card} ${style.order}`}>
      <div className={`absolute -top-4 left-1/2 -translate-x-1/2 px-space-md py-1 rounded-full text-label-sm font-label-sm flex items-center gap-space-xs ${style.rank === 1 ? 'bg-primary-container text-on-primary-container shadow' : 'bg-surface-container-highest text-on-surface border border-outline-variant'}`}>
        <span className={`material-symbols-outlined text-sm ${style.iconColor}`} style={{ fontVariationSettings: "'FILL' 1" }}>{style.rank === 1 ? 'workspace_premium' : 'military_tech'}</span>
        {style.label}
      </div>
      <div className="flex justify-between items-start mt-2">
        <h3 className="text-headline-sm font-headline-sm text-on-background">{entry.floorLabel}</h3>
        <span className="p-space-sm bg-surface-container rounded-lg text-primary">
          <span className="material-symbols-outlined">{resource === 'water' ? 'water_drop' : 'bolt'}</span>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-space-md py-space-xs border-y border-outline-variant">
        <div>
          <p className="text-label-sm font-label-sm text-on-surface-variant">Per-Resident</p>
          <p className="text-title-lg font-title-lg tabular-nums">{formatNumber(entry.perCapitaUsage)} {unit}</p>
        </div>
        <div>
          <p className="text-label-sm font-label-sm text-on-surface-variant">Reduction</p>
          <p className="text-title-lg font-title-lg tabular-nums font-bold"><ReductionText reductionPercent={entry.reductionPercent} /></p>
        </div>
      </div>
      <div className="flex justify-between items-center">
        <span className="text-label-md font-label-md text-on-surface-variant">Challenge Points</span>
        <span className="text-headline-sm font-headline-sm text-primary tabular-nums">{entry.points} pts</span>
      </div>
    </div>
  )
}

export default function LeaderboardPage() {
  const { user } = useAuth()
  const [period, setPeriod] = useState('current')
  const [resource, setResource] = useState('electricity')
  const [challengeToShow, setChallengeToShow] = useState(null)
  const [leaderboardEntries, setLeaderboardEntries] = useState([])
  const [searchText, setSearchText] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    fetchChallenges()
      .then((challenges) => setChallengeToShow(challenges.find((challenge) => challenge.status !== 'upcoming') || null))
      .catch(() => setChallengeToShow(null))
  }, [])

  useEffect(() => {
    setIsLoading(true)
    const params = period === 'challenge' ? { challengeId: challengeToShow._id, resource } : { week: period, resource }
    fetchLeaderboard(params)
      .then((result) => {
        setLeaderboardEntries(result.entries)
        setErrorMessage('')
      })
      .catch((error) => setErrorMessage(getErrorMessage(error)))
      .finally(() => setIsLoading(false))
  }, [period, resource, reloadCount]) // eslint-disable-line react-hooks/exhaustive-deps

  const rankedEntries = leaderboardEntries.filter((entry) => !entry.isInsufficient)
  const unrankedEntries = leaderboardEntries.filter((entry) => entry.isInsufficient)
  const visibleRankedEntries = rankedEntries.filter((entry) => entry.floorLabel.toLowerCase().includes(searchText.toLowerCase()))
  const unit = RESOURCE_UNITS[resource]
  const periodButtonClass = (isSelected) =>
    isSelected
      ? 'flex-1 md:flex-initial px-space-md py-space-sm rounded-md bg-surface text-primary shadow-sm text-label-lg font-label-lg transition-all'
      : 'flex-1 md:flex-initial px-space-md py-space-sm rounded-md text-on-surface-variant hover:text-on-surface text-label-lg font-label-lg transition-all'
  const resourceButtonClass = (isSelected) =>
    isSelected
      ? 'flex-1 md:flex-initial px-space-md py-space-sm rounded-md bg-primary-container text-on-primary-container text-label-lg font-label-lg flex items-center justify-center gap-space-xs shadow-sm'
      : 'flex-1 md:flex-initial px-space-md py-space-sm rounded-md text-on-surface-variant hover:text-on-surface text-label-lg font-label-lg flex items-center justify-center gap-space-xs'

  return (
    <>
      <section className="flex flex-col gap-space-xs">
        <h1 className="text-headline-lg font-headline-lg text-on-background">Utility Leaderboard &amp; Rankings</h1>
        <p className="text-body-lg font-body-lg text-on-surface-variant">Track floor conservation performance, reduction percentages, and challenge points.</p>
      </section>

      <section className="flex flex-col md:flex-row justify-between items-start md:items-center gap-space-md bg-surface border border-outline-variant p-space-md rounded-xl">
        <div className="flex items-center bg-surface-container p-1 rounded-lg w-full md:w-auto">
          <button className={periodButtonClass(period === 'current')} onClick={() => setPeriod('current')}>Current Week</button>
          <button className={periodButtonClass(period === 'previous')} onClick={() => setPeriod('previous')}>Previous Week</button>
          {challengeToShow && (
            <button className={`${periodButtonClass(period === 'challenge')} flex items-center justify-center gap-space-xs`} onClick={() => setPeriod('challenge')}>
              <span className="material-symbols-outlined text-sm">emoji_events</span>
              Challenge: {challengeToShow.name}
            </button>
          )}
        </div>
        <div className="flex items-center bg-surface-container p-1 rounded-lg w-full md:w-auto justify-end">
          <button className={resourceButtonClass(resource === 'electricity')} onClick={() => setResource('electricity')}>
            <span className="material-symbols-outlined text-sm">bolt</span>
            Electricity
          </button>
          <button className={resourceButtonClass(resource === 'water')} onClick={() => setResource('water')}>
            <span className="material-symbols-outlined text-sm">water_drop</span>
            Water
          </button>
        </div>
      </section>

      {errorMessage && (
        <div role="alert" className="bg-error-container text-on-error-container rounded-lg p-4 flex items-center justify-between">
          <span>{errorMessage}</span>
          <button onClick={() => setReloadCount(reloadCount + 1)} className="px-4 py-2 bg-primary text-on-primary rounded-lg text-label-lg">Retry</button>
        </div>
      )}

      {!isLoading && rankedEntries.length >= 3 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-space-lg items-end pt-space-md">
          {PODIUM_STYLES.map((style) => (
            <PodiumCard key={style.rank} entry={rankedEntries[style.rank - 1]} style={style} resource={resource} />
          ))}
        </section>
      )}

      <section className="bg-surface border border-outline-variant rounded-xl overflow-hidden shadow-sm">
        <div className="p-space-lg border-b border-outline-variant flex flex-col md:flex-row justify-between items-start md:items-center gap-space-md">
          <div>
            <h3 className="text-title-lg font-title-lg text-on-background">All Active Floors</h3>
            <p className="text-body-sm text-on-surface-variant">Ranked by reduction against each floor's own baseline.</p>
          </div>
          <div className="relative flex-1 md:w-64 md:flex-none w-full">
            <span className="absolute inset-y-0 left-0 flex items-center pl-space-sm pointer-events-none text-on-surface-variant">
              <span className="material-symbols-outlined text-sm">search</span>
            </span>
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              aria-label="Search block or floor"
              className="w-full bg-surface-container border border-outline-variant rounded-lg pl-9 pr-space-md py-1.5 text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Search block or floor..."
              type="text"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-on-surface-variant text-label-sm font-label-sm border-b border-outline-variant">
                <th className="p-space-md">Rank</th>
                <th className="p-space-md">Block &amp; Floor</th>
                <th className="p-space-md">Per-Resident Usage</th>
                <th className="p-space-md">Reduction %</th>
                <th className="p-space-md">Points</th>
                <th className="p-space-md">Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-body-md font-body-md">
              {visibleRankedEntries.map((entry) => {
                const isMyFloor = entry.floorId === user.floorId
                return (
                  <tr key={entry.floorId} className={isMyFloor ? 'bg-surface-container-low border-l-4 border-primary hover:bg-surface-container transition-colors' : 'hover:bg-surface-container transition-colors'}>
                    <td className="p-space-md font-bold tabular-nums">{entry.rank}</td>
                    <td className="p-space-md font-medium text-on-background">
                      {entry.floorLabel}
                      {isMyFloor && <span className="ml-2 bg-primary-container text-on-primary-container px-2 py-0.5 rounded text-label-sm font-label-sm">(You)</span>}
                    </td>
                    <td className="p-space-md tabular-nums">{formatNumber(entry.perCapitaUsage)} {unit}</td>
                    <td className="p-space-md tabular-nums font-medium"><ReductionText reductionPercent={entry.reductionPercent} /></td>
                    <td className="p-space-md tabular-nums font-bold text-primary">{entry.points}</td>
                    <td className="p-space-md"><RankChange rankChange={entry.rankChange} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!isLoading && visibleRankedEntries.length === 0 && <div className="p-6 text-on-surface-variant">No ranked floors to show for this period.</div>}
        </div>
      </section>

      {unrankedEntries.length > 0 && (
        <section className="bg-surface border border-outline-variant rounded-xl p-space-lg flex flex-col gap-space-md shadow-sm">
          <div>
            <h3 className="text-title-lg font-title-lg text-on-background flex items-center gap-space-sm">
              <span className="material-symbols-outlined text-amber-600">info</span>
              Unranked Floors
            </h3>
            <p className="text-body-sm text-on-surface-variant">Floors with less than 80% of readings entered this period are left out of the ranking.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md pt-space-xs">
            {unrankedEntries.map((entry) => (
              <div key={entry.floorId} className="bg-surface-container-low border border-outline-variant p-space-md rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-space-md">
                  <div className="p-space-sm bg-surface-container rounded-lg text-slate-600">
                    <span className="material-symbols-outlined">swipe_up</span>
                  </div>
                  <div>
                    <h4 className="text-title-md font-title-md text-on-background">{entry.floorLabel}</h4>
                    <p className="text-body-sm text-on-surface-variant">{formatNumber(entry.coveragePercent, 0)}% of readings entered</p>
                  </div>
                </div>
                <span className="px-space-sm py-1 bg-surface-container text-on-surface-variant rounded-md text-label-sm font-label-sm">Insufficient Data</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
