import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import mongoose from 'mongoose'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { errorHandler } from './middleware/errorHandler.js'
import { startScheduledJobs } from './jobs/scheduledJobs.js'
import authRoutes from './routes/authRoutes.js'
import structureRoutes from './routes/structureRoutes.js'
import userRoutes from './routes/userRoutes.js'
import settingsRoutes from './routes/settingsRoutes.js'
import readingRoutes from './routes/readingRoutes.js'
import trendRoutes from './routes/trendRoutes.js'
import summaryRoutes from './routes/summaryRoutes.js'
import peakHourRoutes from './routes/peakHourRoutes.js'
import alertRoutes from './routes/alertRoutes.js'

const app = express()
app.set('trust proxy', 1)
app.set('trust proxy', 1) // behind Render's proxy: real client ip for the login limit
app.use(cors({ origin: [process.env.CLIENT_URL, 'http://localhost:5173'].filter(Boolean), credentials: true }))
app.use(express.json())
app.use((req, res, next) => {
  req.body ??= {}
  next()
})
app.use(cookieParser())

app.get('/api/health', (req, res) => res.json({ isOk: true }))
app.use('/api/auth', authRoutes)
app.use('/api', structureRoutes)
app.use('/api/users', userRoutes)
app.use('/api/settings', settingsRoutes)
app.use('/api/readings', readingRoutes)
app.use('/api/trends', trendRoutes)
app.use('/api/summary', summaryRoutes)
app.use('/api/peak-hours', peakHourRoutes)
app.use('/api/alerts', alertRoutes)

// production: this one server also serves the built React client
const clientBuildFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist')
if (existsSync(clientBuildFolder)) {
  app.use(express.static(clientBuildFolder))
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(clientBuildFolder, 'index.html')))
}

app.use(errorHandler)

await mongoose.connect(process.env.MONGODB_URI)
startScheduledJobs()
app.listen(process.env.PORT || 5000, () => console.log('API running'))
