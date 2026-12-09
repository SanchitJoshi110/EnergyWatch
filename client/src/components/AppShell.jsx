import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchAlerts, fetchBlocks, fetchFloors } from '../services/energyWatchApi'

const ALERT_POLL_INTERVAL_MS = 60 * 1000
const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: 'dashboard' },
  { path: '/trends', label: 'Trends', icon: 'trending_up' },
  { path: '/peak-hours', label: 'Peak Hours', icon: 'schedule' },
  { path: '/alerts', label: 'Alerts', icon: 'warning' },
  { path: '/challenges', label: 'Challenges', icon: 'emoji_events' },
  { path: '/leaderboard', label: 'Leaderboard', icon: 'leaderboard' },
  { path: '/readings', label: 'Readings', icon: 'speed', roles: ['warden'] },
  { path: '/admin', label: 'Administration', icon: 'admin_panel_settings', roles: ['admin'] },
]
const ACTIVE_LINK = 'bg-primary-container text-on-primary-container font-bold rounded-lg px-space-md py-space-sm flex items-center gap-space-md text-label-lg font-label-lg active:scale-0.98 transition-transform'
const IDLE_LINK = 'text-on-surface-variant hover:bg-surface-variant rounded-lg px-space-md py-space-sm flex items-center gap-space-md text-label-lg font-label-lg hover:text-primary transition-colors active:scale-0.98 transition-transform'

// scope value: 'floor:<id>' or 'block:<id>'
function scopeToParams(scopeValue) {
  if (!scopeValue) return {}
  const [kind, id] = scopeValue.split(':')
  return kind === 'floor' ? { floorId: id } : { blockId: id }
}

function buildScopeOptions(user, blocks, floors) {
  const blockCodeById = new Map(blocks.map((block) => [block._id, block.code]))
  const floorOptions = floors.map((floor) => ({
    value: `floor:${floor._id}`,
    label: `Block ${blockCodeById.get(floor.blockId)} - Floor ${floor.floorNo}`,
  }))
  if (user.role === 'resident') return floorOptions
  const blockOptions = blocks.map((block) => ({ value: `block:${block._id}`, label: `Block ${block.code} - All floors` }))
  return [...blockOptions, ...floorOptions]
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [scopeOptions, setScopeOptions] = useState([])
  const [scopeValue, setScopeValue] = useState('')
  const [openAlertCount, setOpenAlertCount] = useState(0)

  useEffect(() => {
    Promise.all([fetchBlocks(), fetchFloors()]).then(([blocks, floors]) => {
      const options = buildScopeOptions(user, blocks, floors)
      setScopeOptions(options)
      const ownFloorOption = options.find((option) => option.value === `floor:${user.floor?._id}`)
      setScopeValue((ownFloorOption || options[0])?.value || '')
    })
  }, [user])

  useEffect(() => {
    function refreshAlertCount() {
      if (document.hidden) return
      fetchAlerts({ status: 'open', ...scopeToParams(scopeValue) })
        .then((alerts) => setOpenAlertCount(alerts.length))
        .catch(() => {})
    }
    if (!scopeValue) return undefined
    refreshAlertCount()
    const timerId = setInterval(refreshAlertCount, ALERT_POLL_INTERVAL_MS)
    return () => clearInterval(timerId)
  }, [scopeValue])

  async function handleLogoutClick() {
    await logout()
    navigate('/login')
  }

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role))
  const roleLabel = { resident: 'Resident', warden: 'Warden', admin: 'Administrator' }[user.role]

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-surface dark:bg-surface text-primary dark:text-inverse-primary border-b border-outline-variant dark:border-outline fixed top-0 left-0 right-0 z-50 flex justify-between items-center w-full px-margin py-space-sm">
        <div className="flex items-center gap-space-md">
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Menu" className="md:hidden text-on-surface-variant hover:text-primary transition-colors">
            <span className="material-symbols-outlined">menu</span>
          </button>
          <div className="text-headline-sm font-headline-sm font-extrabold text-primary dark:text-inverse-primary flex items-center gap-space-sm">
            <span className="material-symbols-outlined text-primary-container" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
            Energy Watch
          </div>
          <div className="hidden lg:flex items-center gap-space-sm ml-space-xl">
            <select
              aria-label="Block and floor"
              value={scopeValue}
              onChange={(event) => setScopeValue(event.target.value)}
              className="bg-surface-container-low text-on-surface text-label-lg font-label-lg rounded-lg border border-outline-variant px-space-md py-1.5 focus:ring-2 focus:ring-primary focus:outline-none"
            >
              {scopeOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-space-md">
          <NavLink to="/alerts" aria-label="Alerts" className="relative p-2 rounded-full hover:bg-surface-variant transition-colors text-on-surface-variant">
            <span className="material-symbols-outlined">notifications</span>
            {openAlertCount > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-error rounded-full"></span>}
          </NavLink>
          <div className="flex items-center gap-space-sm pl-space-sm border-l border-outline-variant">
            <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-bold border border-outline-variant">
              {user.name.charAt(0)}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-label-lg font-label-lg text-on-surface">{user.name}</div>
              <div className="text-label-sm font-label-sm text-on-surface-variant">{roleLabel}</div>
            </div>
          </div>
        </div>
      </header>
      <div className="flex flex-1 pt-[65px]">
        <aside className={`${isMenuOpen ? 'flex' : 'hidden'} md:flex flex-col justify-between h-[calc(100vh-65px)] w-[240px] fixed left-0 top-[65px] bg-surface-container-low dark:bg-surface-container-low border-r border-outline-variant dark:border-outline p-margin z-40`}>
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm px-space-md py-space-sm mb-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center font-bold">HO</div>
              <div>
                <div className="text-title-lg font-title-lg font-bold text-primary dark:text-inverse-primary">Energy Watch</div>
                <div className="text-label-sm font-label-sm text-on-surface-variant">Hostel Operations</div>
              </div>
            </div>
            <nav className="flex flex-col gap-1">
              {visibleNavItems.map((item) => (
                <NavLink key={item.path} to={item.path} end={item.path === '/'} onClick={() => setIsMenuOpen(false)} className={({ isActive }) => (isActive ? ACTIVE_LINK : IDLE_LINK)}>
                  <span className="material-symbols-outlined">{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="pt-space-md border-t border-outline-variant">
            <button onClick={handleLogoutClick} className="w-full bg-primary text-on-primary rounded-lg py-2.5 px-space-md text-label-lg font-label-lg hover:bg-primary-container transition-colors shadow-sm flex items-center justify-center gap-space-sm">
              <span className="material-symbols-outlined text-sm">logout</span>
              Log out
            </button>
          </div>
        </aside>
        <main className="flex-1 md:ml-[240px] p-margin flex flex-col gap-space-xl max-w-7xl mx-auto w-full">
          <Outlet context={{ scopeParams: scopeToParams(scopeValue), scopeValue, isScopeReady: Boolean(scopeValue) }} />
        </main>
      </div>
    </div>
  )
}
