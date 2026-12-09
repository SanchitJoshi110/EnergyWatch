import Block from '../models/Block.js'
import Floor from '../models/Floor.js'
import Reading from '../models/Reading.js'
import { parseTimestamp, startOfHour } from './istTime.js'
import { RESOURCES, EXTREME_VALUE_MULTIPLIER } from '../config/usageRules.js'

export const CSV_REQUIRED_COLUMNS = ['blockCode', 'floorNo', 'resource', 'timestamp', 'value']
const NEEDS_CONFIRMATION_REASON = `Value is more than ${EXTREME_VALUE_MULTIPLIER}x the floor's previous maximum; confirm to save`

async function loadLookups() {
  const [blocks, floors] = await Promise.all([Block.find(), Floor.find()])
  const blocksByCode = new Map(blocks.map((block) => [block.code, block]))
  const floorsByKey = new Map(floors.map((floor) => [`${floor.blockId}:${floor.floorNo}`, floor]))
  return { blocksByCode, floorsByKey }
}

// Returns { reading } or { reason }
function validateRow(row, lookups, user, now) {
  const resource = String(row.resource ?? '').trim().toLowerCase()
  if (!RESOURCES.includes(resource)) return { reason: 'Resource must be electricity or water' }

  const valueText = String(row.value ?? '').trim()
  const value = Number(valueText)
  if (!valueText || !Number.isFinite(value)) return { reason: 'Value must be a number' }
  if (value < 0) return { reason: 'Value cannot be negative' }

  const parsedTimestamp = parseTimestamp(row.timestamp)
  if (!parsedTimestamp) return { reason: 'Timestamp is not a valid date and time' }
  if (parsedTimestamp > now) return { reason: 'Timestamp is in the future' }

  const block = lookups.blocksByCode.get(String(row.blockCode ?? '').trim().toUpperCase())
  if (!block) return { reason: 'Block code does not exist' }
  const floor = lookups.floorsByKey.get(`${block._id}:${Number(row.floorNo)}`)
  if (!floor || !floor.isActive) return { reason: 'Floor does not exist in this block' }
  const isBlockAssigned = user.blockIds.some((blockId) => blockId.equals(block._id))
  if (!isBlockAssigned) return { reason: 'You are not assigned to this block' }

  return {
    reading: { floorId: floor._id, blockId: block._id, resource, timestamp: startOfHour(parsedTimestamp), value },
  }
}

async function loadPreviousMaximums(readings) {
  const maxRows = await Reading.aggregate([
    { $match: { floorId: { $in: readings.map((reading) => reading.floorId) } } },
    { $group: { _id: { floorId: '$floorId', resource: '$resource' }, maxValue: { $max: '$value' } } },
  ])
  return new Map(maxRows.map((row) => [`${row._id.floorId}:${row._id.resource}`, row.maxValue]))
}

async function loadExistingKeys(readings) {
  if (readings.length === 0) return new Set()
  const timestamps = readings.map((reading) => reading.timestamp.getTime())
  const existing = await Reading.find({
    floorId: { $in: readings.map((reading) => reading.floorId) },
    timestamp: { $gte: new Date(Math.min(...timestamps)), $lte: new Date(Math.max(...timestamps)) },
  }).select('floorId resource timestamp')
  return new Set(existing.map(readingKey))
}

const readingKey = (reading) => `${reading.floorId}:${reading.resource}:${reading.timestamp.getTime()}`

// rows: [{ blockCode, floorNo, resource, timestamp, value }]
export async function saveReadingRows(rows, user, isConfirmed = false) {
  const now = new Date()
  const lookups = await loadLookups()
  const rejectedRows = []
  const validReadings = []
  rows.forEach((row, index) => {
    const result = validateRow(row, lookups, user, now)
    if (result.reason) rejectedRows.push({ rowNumber: index + 1, reason: result.reason, ...row })
    else validReadings.push({ ...result.reading, rowNumber: index + 1, row })
  })

  const previousMaximums = await loadPreviousMaximums(validReadings)
  const existingKeys = await loadExistingKeys(validReadings)
  const readingsToSave = []
  let duplicateCount = 0
  for (const candidate of validReadings) {
    const key = readingKey(candidate)
    const previousMax = previousMaximums.get(`${candidate.floorId}:${candidate.resource}`) ?? 0
    if (existingKeys.has(key)) {
      duplicateCount += 1
    } else if (!isConfirmed && previousMax > 0 && candidate.value > previousMax * EXTREME_VALUE_MULTIPLIER) {
      rejectedRows.push({
        rowNumber: candidate.rowNumber,
        reason: NEEDS_CONFIRMATION_REASON,
        needsConfirmation: true,
        ...candidate.row,
      })
    } else {
      existingKeys.add(key)
      const { rowNumber, row, ...reading } = candidate
      readingsToSave.push({ ...reading, enteredBy: user._id, isAlertChecked: false })
    }
  }

  const savedReadings = readingsToSave.length ? await Reading.insertMany(readingsToSave) : []
  return { savedReadings, duplicateCount, rejectedRows }
}
