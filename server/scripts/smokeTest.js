// Runs seed + server against an in-memory MongoDB, then checks the main API routes.
import { MongoMemoryServer } from 'mongodb-memory-server'
import { spawn } from 'node:child_process'

const TEST_PORT = 5055
const API_URL = `http://localhost:${TEST_PORT}/api`
const mongoServer = await MongoMemoryServer.create()
const environment = { ...process.env, MONGODB_URI: mongoServer.getUri('energywatch'), JWT_SECRET: 'smoke-test-secret', PORT: String(TEST_PORT) }
let failureCount = 0

function check(name, isPassing, detail = '') {
  if (!isPassing) failureCount += 1
  console.log(`${isPassing ? 'PASS' : 'FAIL'} ${name} ${isPassing ? '' : detail}`)
}

async function call(method, path, cookie, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    body: body && JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}

async function login(email) {
  const result = await call('POST', '/auth/login', null, { email, password: 'Password@123' })
  return result.cookie
}

const seedExitCode = await new Promise((resolve) => {
  spawn('node', ['scripts/seed.js'], { env: environment, stdio: 'ignore' }).on('exit', resolve)
})
check('seed runs', seedExitCode === 0, seedExitCode)
const serverProcess = spawn('node', ['index.js'], { env: environment, stdio: ['ignore', 'inherit', 'inherit'] })
for (let attempt = 0; attempt < 30; attempt += 1) {
  const isUp = await fetch(`${API_URL}/summary`).then(() => true, () => false)
  if (isUp) break
  await new Promise((resolve) => setTimeout(resolve, 1000))
}

try {
  const noCookie = await call('GET', '/summary')
  check('unauthenticated is 401', noCookie.status === 401, noCookie.status)
  const badLogin = await call('POST', '/auth/login', null, { email: 'admin@energywatch.test', password: 'wrong' })
  check('bad password is 401', badLogin.status === 401, badLogin.status)

  const adminCookie = await login('admin@energywatch.test')
  const wardenCookie = await login('warden.a@energywatch.test')
  const residentCookie = await login('resident.a1@energywatch.test')
  check('three logins give cookies', Boolean(adminCookie && wardenCookie && residentCookie))

  const blocks = await call('GET', '/blocks', adminCookie)
  const floors = await call('GET', '/floors', adminCookie)
  check('admin sees 2 blocks, 8 floors', blocks.body?.length === 2 && floors.body?.length === 8, `${blocks.body?.length}/${floors.body?.length}`)
  const wardenBlocks = await call('GET', '/blocks', wardenCookie)
  check('warden sees only own block', wardenBlocks.body?.length === 1, wardenBlocks.body?.length)

  const summary = await call('GET', '/summary', residentCookie)
  check('resident summary', summary.status === 200 && summary.body.resources, JSON.stringify(summary.body).slice(0, 200))
  const adminSummary = await call('GET', '/summary', adminCookie)
  check('admin summary', adminSummary.status === 200, adminSummary.status)

  const floorId = floors.body[0]._id
  const trendsDaily = await call('GET', `/trends?view=daily&resource=electricity&floorId=${floorId}`, adminCookie)
  check('daily trend has 24 points', trendsDaily.body?.points?.length === 24, JSON.stringify(trendsDaily.body).slice(0, 200))
  const trendsWeekly = await call('GET', `/trends?view=weekly&resource=water&floorId=${floorId}`, adminCookie)
  check('weekly trend has 7 points', trendsWeekly.body?.points?.length === 7, JSON.stringify(trendsWeekly.body).slice(0, 200))
  const floorTrends = await call('GET', '/trends/floors?resource=electricity', adminCookie)
  check('floor trends', floorTrends.status === 200, JSON.stringify(floorTrends.body).slice(0, 200))

  const peak = await call('GET', `/peak-hours?resource=electricity&days=7&floorId=${floorId}`, adminCookie)
  check('peak hours', peak.body?.hasEnoughData === true && peak.body.heatmap?.length === 7, JSON.stringify(peak.body).slice(0, 200))

  const alerts = await call('GET', '/alerts', adminCookie)
  check('alerts exist from planted anomalies', alerts.status === 200 && alerts.body.length > 0, alerts.body?.length)
  const residentAlerts = await call('GET', '/alerts', residentCookie)
  check('resident alerts scoped', residentAlerts.status === 200 && residentAlerts.body.length <= alerts.body.length)
  const alertId = alerts.body?.[0]?._id
  const shortNote = await call('PATCH', `/alerts/${alertId}/resolve`, wardenCookie, { note: 'ab' })
  check('short note rejected', shortNote.status === 400, shortNote.status)
  const residentAck = await call('PATCH', `/alerts/${alertId}/acknowledge`, residentCookie, { note: 'hello there' })
  check('resident cannot acknowledge', residentAck.status === 403, residentAck.status)
  const ack = await call('PATCH', `/alerts/${alertId}/acknowledge`, adminCookie, { note: 'looking into it' })
  check('admin acknowledges', ack.status === 200, `${ack.status} ${JSON.stringify(ack.body)}`)
  const resolved = await call('PATCH', `/alerts/${alertId}/resolve`, adminCookie, { note: 'fixed the tap' })
  check('admin resolves', resolved.status === 200, `${resolved.status} ${JSON.stringify(resolved.body)}`)

  const wardenFloors = await call('GET', '/floors', wardenCookie)
  const wardenFloorId = wardenFloors.body[0]._id
  const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const reading = { floorId: wardenFloorId, resource: 'water', date: yesterday, hour: 3, value: 12 }
  const first = await call('POST', '/readings', wardenCookie, reading)
  const second = await call('POST', '/readings', wardenCookie, reading)
  check('reading saved or duplicate handled', [200, 201, 409].includes(first.status) && [200, 201, 409].includes(second.status), `${first.status} ${second.status} ${JSON.stringify(first.body)}`)
  const negative = await call('POST', '/readings', wardenCookie, { ...reading, hour: 4, value: -5 })
  check('negative reading rejected', negative.status === 400, negative.status)
  const future = await call('POST', '/readings', wardenCookie, { ...reading, date: '2099-01-01', hour: 5 })
  check('future reading rejected', future.status === 400, future.status)
  const residentReading = await call('POST', '/readings', residentCookie, { ...reading, hour: 6 })
  check('resident cannot enter reading', residentReading.status === 403, residentReading.status)
  const huge = await call('POST', '/readings', wardenCookie, { ...reading, hour: 7, value: 9999999 })
  check('extreme value needs confirmation', huge.status === 409, `${huge.status} ${JSON.stringify(huge.body)}`)

  const challenges = await call('GET', '/challenges', residentCookie)
  check('challenges list', challenges.status === 200 && challenges.body.length >= 1, JSON.stringify(challenges.body).slice(0, 200))
  const challengeId = challenges.body?.[0]?._id
  const join = await call('POST', `/challenges/${challengeId}/join`, residentCookie)
  check('resident joins challenge', join.status === 200 || join.status === 201, `${join.status} ${JSON.stringify(join.body)}`)

  const leaderboard = await call('GET', '/leaderboard?week=current&resource=electricity', residentCookie)
  check('leaderboard', leaderboard.status === 200 && Array.isArray(leaderboard.body.entries), JSON.stringify(leaderboard.body).slice(0, 200))
  const settings = await call('GET', '/settings', adminCookie)
  check('admin settings', settings.status === 200, settings.status)
  const settingsForbidden = await call('GET', '/settings', residentCookie)
  check('resident settings forbidden', settingsForbidden.status === 403, settingsForbidden.status)
  const users = await call('GET', '/users', adminCookie)
  check('admin lists users', users.status === 200 && users.body.length >= 3, users.status)

  const logout = await call('POST', '/auth/logout', adminCookie)
  check('logout', logout.status === 200 || logout.status === 204, logout.status)
} finally {
  serverProcess.kill()
  await mongoServer.stop()
}
console.log(failureCount === 0 ? 'ALL PASSED' : `${failureCount} FAILED`)
process.exit(failureCount === 0 ? 0 : 1)
