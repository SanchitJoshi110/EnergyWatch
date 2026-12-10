import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../services/energyWatchApi'

const FEATURE_ROWS = [
  { icon: 'trending_up', text: 'Live usage trends across floors and blocks' },
  { icon: 'notifications_active', text: 'Abnormal usage alerts and anomaly detection' },
  { icon: 'schedule', text: 'Peak hour detection and hourly usage heatmaps' },
]
const INPUT_CLASS = 'w-full pl-10 pr-4 py-2 bg-surface border border-outline-variant rounded-lg font-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleLoginSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)
    try {
      await login(username, password)
      navigate('/')
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-surface text-on-surface font-body-md antialiased min-h-screen flex flex-col">
      <div className="min-h-screen flex flex-col md:flex-row w-full">
        <div className="w-full md:w-1/2 bg-gradient-to-br from-primary-container to-primary text-on-primary p-space-xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/5 pointer-events-none"></div>
          <div className="absolute bottom-12 -right-24 w-80 h-80 rounded-full bg-white/5 pointer-events-none"></div>
          <div className="relative z-10 flex items-center space-x-space-sm">
            <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center backdrop-blur-sm">
              <span className="material-symbols-outlined text-on-primary">bolt</span>
            </div>
            <span className="font-title-lg text-title-lg text-on-primary">Energy Watch</span>
          </div>
          <div className="relative z-10 my-auto py-space-xl">
            <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-primary mb-space-md">See every kilowatt and litre</h1>
            <p className="font-body-lg text-body-lg text-on-primary-container mb-space-xl max-w-md">Real-time hostel electricity and water monitoring platform designed for operational clarity and sustainability.</p>
            <div className="space-y-space-md">
              {FEATURE_ROWS.map((row) => (
                <div key={row.icon} className="flex items-center space-x-space-md">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-sm text-on-primary">{row.icon}</span>
                  </div>
                  <span className="font-body-md text-body-md text-on-primary">{row.text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative z-10 text-body-sm text-on-primary-container/80">Hostel Utility Monitor Platform · Secure Access</div>
        </div>

        <div className="w-full md:w-1/2 bg-surface-container-lowest flex items-center justify-center p-space-xl">
          <div className="w-full max-w-md bg-surface p-space-xl rounded-xl border border-outline-variant/30 shadow-sm">
            <div className="mb-space-xl">
              <h2 className="font-headline-md text-headline-md text-on-surface mb-space-xs">Welcome back</h2>
              <p className="font-body-md text-body-md text-on-surface-variant">Sign in to your account</p>
            </div>
            <form className="space-y-space-lg" onSubmit={handleLoginSubmit}>
              <div className="space-y-space-xs">
                <label className="block font-label-md text-label-md text-on-surface" htmlFor="username">Username</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-outline">
                    <span className="material-symbols-outlined text-lg">person</span>
                  </span>
                  <input className={INPUT_CLASS} id="username" name="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Enter your username" autoComplete="username" required type="text" />
                </div>
              </div>
              <div className="space-y-space-xs">
                <label className="block font-label-md text-label-md text-on-surface" htmlFor="password">Password</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-outline">
                    <span className="material-symbols-outlined text-lg">lock</span>
                  </span>
                  <input className={`${INPUT_CLASS} pr-10`} id="password" name="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" autoComplete="current-password" required type={isPasswordVisible ? 'text' : 'password'} />
                  <button className="absolute inset-y-0 right-0 pr-3 flex items-center text-outline hover:text-on-surface focus:outline-none" onClick={() => setIsPasswordVisible(!isPasswordVisible)} aria-label="Show or hide password" type="button">
                    <span className="material-symbols-outlined text-lg">{isPasswordVisible ? 'visibility_off' : 'visibility'}</span>
                  </button>
                </div>
              </div>
              {errorMessage && (
                <div role="alert" className="p-space-sm bg-error-container text-on-error-container rounded-lg font-body-sm text-body-sm flex items-center space-x-space-xs">
                  <span className="material-symbols-outlined text-sm">error</span>
                  <span>{errorMessage}</span>
                </div>
              )}
              <button disabled={isSubmitting} className="w-full py-2.5 px-4 bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg rounded-lg flex items-center justify-center space-x-space-sm transition-all active:scale-[0.98] shadow-sm disabled:opacity-60" type="submit">
                <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
                {!isSubmitting && <span className="material-symbols-outlined text-sm">arrow_forward</span>}
              </button>
            </form>
            <div className="mt-space-xl text-center">
              <p className="font-body-sm text-body-sm text-on-surface-variant">Energy Watch · INT252</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
