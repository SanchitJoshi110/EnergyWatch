import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../services/energyWatchApi'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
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
      await login(email, password)
      navigate('/')
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen flex items-center justify-center p-margin">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-space-xl shadow-sm">
        <div className="text-center mb-space-xl">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-primary-container/10 text-primary mb-space-md">
            <span className="material-symbols-outlined text-2xl">speed</span>
          </div>
          <h1 className="font-headline-lg font-headline-lg-mobile text-primary">Energy Watch</h1>
          <p className="font-body-md text-on-surface-variant mt-space-xs">Hostel electricity and water usage monitoring</p>
        </div>
        <form className="space-y-space-md" onSubmit={handleLoginSubmit}>
          <div>
            <label htmlFor="login-email" className="block font-label-md text-on-surface mb-space-xs">Email Address</label>
            <input
              id="login-email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full px-space-md py-space-sm bg-surface-container-lowest border border-outline-variant rounded-lg font-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              placeholder="operator@hostel.com"
              required
              type="email"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block font-label-md text-on-surface mb-space-xs">Password</label>
            <div className="relative">
              <input
                id="login-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full px-space-md py-space-sm pr-10 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                placeholder="••••••••"
                required
                type={isPasswordVisible ? 'text' : 'password'}
              />
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors"
                onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                aria-label="Show or hide password"
                type="button"
              >
                <span className="material-symbols-outlined text-lg">{isPasswordVisible ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
          </div>
          {errorMessage && (
            <div role="alert" className="flex items-center gap-space-sm p-space-sm bg-error-container text-on-error-container rounded-lg font-body-sm">
              <span className="material-symbols-outlined text-lg">error</span>
              <span>{errorMessage}</span>
            </div>
          )}
          <button
            disabled={isSubmitting}
            className="w-full py-space-sm px-space-md bg-primary-container text-on-primary font-label-lg rounded-lg hover:bg-primary transition-colors active:scale-[0.98] disabled:opacity-60"
            type="submit"
          >
            {isSubmitting ? 'Signing in... (server may be waking up)' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
