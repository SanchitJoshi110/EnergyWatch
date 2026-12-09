import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
})

export function getErrorMessage(error) {
  return error.response?.data?.message || 'Could not reach the server. Please try again.'
}

const getBody = (promise) => promise.then((response) => response.data)

export const loginUser = (email, password) => getBody(api.post('/auth/login', { email, password }))
export const logoutUser = () => getBody(api.post('/auth/logout'))
export const fetchCurrentUser = () => getBody(api.get('/auth/me'))

export const fetchBlocks = () => getBody(api.get('/blocks'))
export const fetchFloors = (params) => getBody(api.get('/floors', { params }))
export const createBlock = (body) => getBody(api.post('/blocks', body))
export const updateBlock = (id, body) => getBody(api.patch(`/blocks/${id}`, body))
export const createFloor = (body) => getBody(api.post('/floors', body))
export const updateFloor = (id, body) => getBody(api.patch(`/floors/${id}`, body))

export const fetchUsers = () => getBody(api.get('/users'))
export const createUser = (body) => getBody(api.post('/users', body))
export const updateUser = (id, body) => getBody(api.patch(`/users/${id}`, body))
export const fetchSettings = () => getBody(api.get('/settings'))
export const saveSettings = (body) => getBody(api.put('/settings', body))

export const fetchSummary = (scope) => getBody(api.get('/summary', { params: scope }))
export const fetchTrends = (params) => getBody(api.get('/trends', { params }))
export const fetchFloorTrends = (params) => getBody(api.get('/trends/floors', { params }))
export const fetchPeakHours = (params) => getBody(api.get('/peak-hours', { params }))

export const fetchAlerts = (params) => getBody(api.get('/alerts', { params }))
export const acknowledgeAlert = (id) => getBody(api.patch(`/alerts/${id}/acknowledge`))
export const resolveAlert = (id, note) => getBody(api.patch(`/alerts/${id}/resolve`, { note }))

export const fetchChallenges = (params) => getBody(api.get('/challenges', { params }))
export const createChallenge = (body) => getBody(api.post('/challenges', body))
export const joinChallenge = (id) => getBody(api.post(`/challenges/${id}/join`))
export const fetchLeaderboard = (params) => getBody(api.get('/leaderboard', { params }))

export const submitReading = (body) => getBody(api.post('/readings', body))
export const uploadReadingsCsv = (file, isConfirmed) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('isConfirmed', String(isConfirmed))
  return getBody(api.post('/readings/upload', formData))
}
