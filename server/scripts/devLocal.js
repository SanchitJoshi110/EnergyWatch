// npm run dev:local -> in-memory MongoDB + seed + API on port 5000 (data is lost when stopped)
import { MongoMemoryServer } from 'mongodb-memory-server'
import { spawn } from 'node:child_process'

const mongoServer = await MongoMemoryServer.create()
const environment = { ...process.env, MONGODB_URI: mongoServer.getUri('energywatch'), JWT_SECRET: 'local-dev-secret', PORT: '5000', CLIENT_URL: 'http://localhost:5173' }
await new Promise((resolve) => spawn('node', ['scripts/seed.js'], { env: environment, stdio: 'ignore' }).on('exit', resolve))
const serverProcess = spawn('node', ['index.js'], { env: environment, stdio: 'inherit' })
process.on('SIGINT', async () => {
  serverProcess.kill()
  await mongoServer.stop()
  process.exit(0)
})
