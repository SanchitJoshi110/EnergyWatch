import { createContext, useContext, useEffect, useState } from 'react'
import { fetchCurrentUser, loginUser, logoutUser } from '../services/energyWatchApi'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoadingUser, setIsLoadingUser] = useState(true)

  useEffect(() => {
    fetchCurrentUser()
      .then((response) => setUser(response.user))
      .catch(() => setUser(null))
      .finally(() => setIsLoadingUser(false))
  }, [])

  async function login(email, password) {
    const response = await loginUser(email, password)
    setUser(response.user)
  }

  async function logout() {
    await logoutUser()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, isLoadingUser, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
