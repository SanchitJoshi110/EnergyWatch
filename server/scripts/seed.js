// npm run seed          -> remove old sample data, create new sample data
// npm run seed -- --clear -> only remove sample data
import 'dotenv/config'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Block from '../models/Block.js'
import Floor from '../models/Floor.js'
import Reading from '../models/Reading.js'
import Alert from '../models/Alert.js'
import Challenge from '../models/Challenge.js'
import { checkReading } from '../services/alertService.js'
import { createChallenge } from '../services/challengeService.js'
import { addDays, startOfHour, startOfIstDay, istHourOf, formatIstDay, HOUR_MS } from '../services/istTime.js'
import { BCRYPT_COST } from '../config/usageRules.js'

const SAMPLE_PASSWORD = 'Password@123'
const HISTORY_DAYS = 42
const BLOCK_CODES = ['A', 'B']
const FLOOR_COUNT_PER_BLOCK = 4
const ELECTRICITY_KWH_PER_RESIDENT_BY_HOUR = [
  0.03, 0.02, 0.02, 0.02, 0.02, 0.03, 0.05, 0.07, 0.06, 0.05, 0.05, 0.05,
  0.06, 0.06, 0.05, 0.05, 0.06, 0.08, 0.1, 0.13, 0.16, 0.18, 0.14, 0.07,
]
const WATER_LITRES_PER_RESIDENT_BY_HOUR = [
  1, 0.5, 0.5, 0.5, 0.8, 2, 6, 8, 5, 2, 1.5, 1.5, 2, 2, 1.5, 1.5, 2, 3, 4, 4, 3, 2, 1.5, 1,
]

// repeatable pseudo-random numbers (same seed data every run)
function createRandom(seedNumber) {
  let state = seedNumber
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

async function clearSampleData() {
  for (const model of [Reading, Alert, Challenge, User, Floor, Block]) {
    await model.deleteMany({ isSample: true })
  }
}

async function createStructure() {
  const passwordHash = await bcrypt.hash(SAMPLE_PASSWORD, BCRYPT_COST)
  const sampleUser = (name, email, role, extra = {}) => ({ name, email, passwordHash, role, isSample: true, ...extra })
  await User.create(sampleUser('Sample Admin', 'admin@energywatch.test', 'admin'))

  const floors = []
  for (const [blockIndex, code] of BLOCK_CODES.entries()) {
    const block = await Block.create({ code, name: `Block ${code}`, isSample: true })
    await User.create(sampleUser(`Warden ${code}`, `warden.${code.toLowerCase()}@energywatch.test`, 'warden', { blockIds: [block._id] }))
    for (let floorNo = 1; floorNo <= FLOOR_COUNT_PER_BLOCK; floorNo += 1) {
      const residentCount = 24 + blockIndex * 4 + floorNo * 2
      const floor = await Floor.create({ blockId: block._id, floorNo, residentCount, isSample: true })
      floors.push({ floor, block })
      await User.create(
        sampleUser(`Resident ${code}${floorNo}`, `resident.${code.toLowerCase()}${floorNo}@energywatch.test`, 'resident', { floorId: floor._id }),
      )
    }
  }
  return floors
}

function buildReadings(floors, now) {
  const random = createRandom(2026)
  const firstHour = addDays(startOfIstDay(now), -HISTORY_DAYS)
  const lastHour = startOfHour(now)
  const readings = []
  for (const { floor, block } of floors) {
    for (let hourStart = firstHour; hourStart <= lastHour; hourStart = new Date(hourStart.getTime() + HOUR_MS)) {
      const hourIst = istHourOf(hourStart)
      const noise = () => 0.9 + random() * 0.2
      const baseReadings = {
        electricity: ELECTRICITY_KWH_PER_RESIDENT_BY_HOUR[hourIst] * floor.residentCount * noise(),
        water: WATER_LITRES_PER_RESIDENT_BY_HOUR[hourIst] * floor.residentCount * noise(),
      }
      for (const [resource, value] of Object.entries(baseReadings)) {
        readings.push({
          floorId: floor._id,
          blockId: block._id,
          resource,
          timestamp: hourStart,
          value: Math.round(value * 100) / 100,
          isAlertChecked: true,
          isSample: true,
        })
      }
    }
  }
  return readings
}

// Plant a night-time water leak (B-3, last night) and an evening electricity spike (A-2, last 2 hours)
function plantAnomalies(readings, floors, now) {
  const leakFloor = floors.find(({ block, floor }) => block.code === 'B' && floor.floorNo === 3).floor
  const spikeFloor = floors.find(({ block, floor }) => block.code === 'A' && floor.floorNo === 2).floor
  const lastNightStart = startOfIstDay(now)
  const lastHour = startOfHour(now).getTime()
  for (const reading of readings) {
    const isLeak = reading.floorId.equals(leakFloor._id) && reading.resource === 'water'
    const isNightHour = reading.timestamp >= lastNightStart && istHourOf(reading.timestamp) >= 1 && istHourOf(reading.timestamp) < 5
    if (isLeak && isNightHour) reading.value = 400
    const isSpike = reading.floorId.equals(spikeFloor._id) && reading.resource === 'electricity'
    if (isSpike && lastHour - reading.timestamp.getTime() < 2 * HOUR_MS) reading.value = Math.round(reading.value * 2.5 * 100) / 100
  }
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI)
  await clearSampleData()
  if (process.argv.includes('--clear')) {
    console.log('Sample data removed')
    return mongoose.disconnect()
  }

  const now = new Date()
  const floors = await createStructure()
  const readings = buildReadings(floors, now)
  plantAnomalies(readings, floors, now)
  await Reading.insertMany(readings, { ordered: false })

  const recentReadings = await Reading.find({ timestamp: { $gte: addDays(now, -2) }, isSample: true }).sort({ timestamp: 1 })
  for (const reading of recentReadings) await checkReading(reading)

  const wardenA = await User.findOne({ email: 'warden.a@energywatch.test' })
  const blockAFloorIds = floors.filter(({ block }) => block.code === 'A').map(({ floor }) => floor._id)
  await createChallenge(
    {
      name: 'Switch Off Week',
      resource: 'electricity',
      targetPercent: 10,
      startDate: formatIstDay(now),
      endDate: formatIstDay(addDays(now, 6)),
      floorIds: blockAFloorIds,
      isSample: true,
    },
    wardenA,
    blockAFloorIds,
  )

  console.log(`Sample data created: ${readings.length} readings, ${await Alert.countDocuments({ isSample: true })} alerts`)
  console.log(`Logins (password ${SAMPLE_PASSWORD}): admin@energywatch.test, warden.a@energywatch.test, resident.a1@energywatch.test`)
  return mongoose.disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
