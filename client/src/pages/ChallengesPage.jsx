import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { createChallenge, fetchChallenges, fetchFloors, getErrorMessage, joinChallenge } from '../services/energyWatchApi'
import { formatNumber } from '../services/numberFormat'

const STATUS_BADGE = { upcoming: 'bg-blue-100 text-primary-container', active: 'bg-emerald-100 text-emerald-800', completed: 'bg-surface-container text-on-surface-variant' }
const INPUT_CLASS = 'w-full bg-surface-container-low border border-outline-variant rounded-lg px-3 py-2 text-body-md focus:ring-2 focus:ring-primary'
const EMPTY_FORM = { name: '', resource: 'electricity', targetPercent: 10, startDate: '', endDate: '', floorIds: [] }

function formatDay(isoText) {
  return new Date(isoText).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })
}

function ChallengeCard({ challenge, canJoin, onJoin }) {
  const isJoinable = canJoin && challenge.status !== 'completed' && !challenge.isJoinedByMe
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-title-md font-title-md text-on-surface">{challenge.name}</h3>
        <span className={`text-label-sm px-2.5 py-0.5 rounded-full capitalize ${STATUS_BADGE[challenge.status]}`}>{challenge.status}</span>
      </div>
      <div className="text-body-sm text-on-surface-variant">
        {formatDay(challenge.startDate)} to {formatDay(challenge.endDate)} · {challenge.resource} · target {challenge.targetPercent}% reduction
      </div>
      <div className="text-body-sm text-on-surface-variant">{challenge.joinedCount} residents joined · {challenge.results.length} floors</div>
      {challenge.status === 'completed' && (
        <ul className="divide-y divide-outline-variant text-body-md">
          {challenge.results.map((result) => (
            <li key={`${result.floorId}-${result.resource}`} className="py-1.5 flex justify-between">
              <span>{result.floorLabel}</span>
              <span className="tabular-nums">{formatNumber(result.reductionPercent)}% · {result.points} pts</span>
            </li>
          ))}
        </ul>
      )}
      {challenge.isJoinedByMe && <span className="text-label-md text-emerald-700 flex items-center gap-1"><span className="material-symbols-outlined text-sm">check_circle</span>You joined</span>}
      {isJoinable && <button onClick={() => onJoin(challenge._id)} className="self-start px-4 py-2 bg-primary-container text-on-primary rounded-lg text-label-lg hover:bg-primary">Join challenge</button>}
    </div>
  )
}

export default function ChallengesPage() {
  const { user } = useAuth()
  const canCreate = user.role === 'warden' || user.role === 'admin'
  const [challenges, setChallenges] = useState([])
  const [floors, setFloors] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [message, setMessage] = useState({ text: '', isError: false })
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    fetchChallenges()
      .then(setChallenges)
      .catch((error) => setMessage({ text: getErrorMessage(error), isError: true }))
  }, [reloadCount])

  useEffect(() => {
    if (canCreate) fetchFloors().then(setFloors).catch(() => setFloors([]))
  }, [canCreate])

  async function handleJoin(challengeId) {
    try {
      await joinChallenge(challengeId)
      setMessage({ text: 'You joined the challenge.', isError: false })
      setReloadCount(reloadCount + 1)
    } catch (error) {
      setMessage({ text: getErrorMessage(error), isError: true })
    }
  }

  async function handleChallengeSubmit(event) {
    event.preventDefault()
    try {
      await createChallenge({ ...form, targetPercent: Number(form.targetPercent) })
      setMessage({ text: 'Challenge created.', isError: false })
      setForm(EMPTY_FORM)
      setIsFormOpen(false)
      setReloadCount(reloadCount + 1)
    } catch (error) {
      setMessage({ text: getErrorMessage(error), isError: true })
    }
  }

  function handleFloorToggle(floorId) {
    const isSelected = form.floorIds.includes(floorId)
    setForm({ ...form, floorIds: isSelected ? form.floorIds.filter((id) => id !== floorId) : [...form.floorIds, floorId] })
  }

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-lg font-headline-lg text-on-surface mb-1">Saving Challenges</h1>
          <p className="text-body-lg text-on-surface-variant">Cut usage against your floor's own 4-week baseline. Meet the target to earn points.</p>
        </div>
        {canCreate && (
          <button onClick={() => setIsFormOpen(!isFormOpen)} className="self-start px-4 py-2 bg-primary text-on-primary rounded-lg text-label-lg flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">add</span>
            New Challenge
          </button>
        )}
      </div>

      {message.text && (
        <div role="alert" className={`rounded-lg p-4 ${message.isError ? 'bg-error-container text-on-error-container' : 'bg-emerald-100 text-emerald-800'}`}>{message.text}</div>
      )}

      {isFormOpen && (
        <form onSubmit={handleChallengeSubmit} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="challenge-name" className="block text-label-md text-on-surface-variant mb-1">Name</label>
            <input id="challenge-name" className={INPUT_CLASS} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </div>
          <div>
            <label htmlFor="challenge-resource" className="block text-label-md text-on-surface-variant mb-1">Resource</label>
            <select id="challenge-resource" className={INPUT_CLASS} value={form.resource} onChange={(event) => setForm({ ...form, resource: event.target.value })}>
              <option value="electricity">Electricity</option>
              <option value="water">Water</option>
              <option value="both">Both</option>
            </select>
          </div>
          <div>
            <label htmlFor="challenge-target" className="block text-label-md text-on-surface-variant mb-1">Target reduction (5-50%)</label>
            <input id="challenge-target" className={INPUT_CLASS} type="number" min="5" max="50" value={form.targetPercent} onChange={(event) => setForm({ ...form, targetPercent: event.target.value })} required />
          </div>
          <div>
            <label htmlFor="challenge-start" className="block text-label-md text-on-surface-variant mb-1">Start date</label>
            <input id="challenge-start" className={INPUT_CLASS} type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} required />
          </div>
          <div>
            <label htmlFor="challenge-end" className="block text-label-md text-on-surface-variant mb-1">End date (7-30 days long)</label>
            <input id="challenge-end" className={INPUT_CLASS} type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} required />
          </div>
          <fieldset className="md:col-span-3">
            <legend className="block text-label-md text-on-surface-variant mb-1">Floors</legend>
            <div className="flex flex-wrap gap-3">
              {floors.map((floor) => (
                <label key={floor._id} className="flex items-center gap-2 border border-outline-variant rounded-lg px-3 py-1.5 text-body-md cursor-pointer">
                  <input type="checkbox" checked={form.floorIds.includes(floor._id)} onChange={() => handleFloorToggle(floor._id)} />
                  Floor {floor.floorNo}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="bg-primary text-on-primary px-4 py-2 rounded-lg text-label-lg">Create Challenge</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {challenges.map((challenge) => (
          <ChallengeCard key={challenge._id} challenge={challenge} canJoin={user.role === 'resident'} onJoin={handleJoin} />
        ))}
      </div>
      {challenges.length === 0 && <div className="text-on-surface-variant">No challenges yet.</div>}
    </>
  )
}
