import { Router } from 'express'
import multer from 'multer'
import { parse } from 'csv-parse/sync'
import Reading from '../models/Reading.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { resolveFloorIds } from '../services/accessScope.js'
import { checkReading } from '../services/alertService.js'
import { saveReadingRows, CSV_REQUIRED_COLUMNS } from '../services/readingService.js'
import { addDays, parseIstDate } from '../services/istTime.js'
import Floor from '../models/Floor.js'
import { CSV_MAX_BYTES, RESOURCES, READING_EDIT_WINDOW_HOURS } from '../config/usageRules.js'

const router = Router()
router.use(requireAuth)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: CSV_MAX_BYTES },
  fileFilter: (req, file, callback) => {
    const isCsv = file.originalname.toLowerCase().endsWith('.csv')
    callback(isCsv ? null : new HttpError(400, 'Only CSV files are accepted'), isCsv)
  },
})

async function checkReadingSafely(reading) {
  try {
    await checkReading(reading)
    await Reading.updateOne({ _id: reading._id }, { isAlertChecked: true })
  } catch (error) {
    console.error('Alert check failed, retry by scheduled job:', error.message)
  }
}

router.get('/', async (req, res) => {
  const { resource, from, to } = req.query
  if (!RESOURCES.includes(resource)) throw new HttpError(400, 'resource must be electricity or water')
  const floorIds = await resolveFloorIds(req.user, req.query)
  const fromDate = from ? new Date(from) : addDays(new Date(), -1)
  const toDate = to ? new Date(to) : new Date()
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) throw new HttpError(400, 'Invalid from/to date')
  const readings = await Reading.find({ floorId: { $in: floorIds }, resource, timestamp: { $gte: fromDate, $lte: toDate } })
    .sort({ timestamp: 1 })
    .limit(2000)
  res.json(readings)
})

router.post('/', requireRole('warden'), async (req, res) => {
  const { floorId, resource, date, hour, value, isConfirmed } = req.body
  const floor = await Floor.findById(floorId).populate('blockId', 'code')
  if (!floor) throw new HttpError(400, 'Floor does not exist')
  if (!parseIstDate(date) || !Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new HttpError(400, 'Date must be YYYY-MM-DD and hour 0-23')
  }
  const row = {
    blockCode: floor.blockId.code,
    floorNo: floor.floorNo,
    resource,
    timestamp: `${date}T${String(hour).padStart(2, '0')}:00:00+05:30`,
    value,
  }
  const { savedReadings, duplicateCount, rejectedRows } = await saveReadingRows([row], req.user, Boolean(isConfirmed))
  if (rejectedRows[0]?.needsConfirmation) {
    throw new HttpError(409, rejectedRows[0].reason, { needsConfirmation: true })
  }
  if (rejectedRows[0]) throw new HttpError(400, rejectedRows[0].reason)
  if (duplicateCount) throw new HttpError(409, 'A reading already exists for this floor, resource and hour')
  await checkReadingSafely(savedReadings[0])
  res.status(201).json(savedReadings[0])
})

router.post('/upload', requireRole('warden'), upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Attach a CSV file in the "file" field')
  let rows
  try {
    rows = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true })
  } catch {
    throw new HttpError(400, 'File could not be read as CSV')
  }
  const missingColumns = CSV_REQUIRED_COLUMNS.filter((column) => !(rows[0] && column in rows[0]))
  if (rows.length === 0 || missingColumns.length) {
    throw new HttpError(400, `CSV must have rows and the columns: ${CSV_REQUIRED_COLUMNS.join(', ')}`)
  }
  const isConfirmed = req.body.isConfirmed === 'true'
  const { savedReadings, duplicateCount, rejectedRows } = await saveReadingRows(rows, req.user, isConfirmed)
  // alert checks for bulk uploads run in the scheduled job (isAlertChecked = false)
  res.status(201).json({
    savedCount: savedReadings.length,
    duplicateCount,
    rejectedCount: rejectedRows.length,
    rejectedRows,
  })
})

router.patch('/:id', requireRole('warden'), async (req, res) => {
  const reading = await Reading.findById(req.params.id)
  if (!reading) throw new HttpError(404, 'Reading not found')
  if (!req.user.blockIds.some((blockId) => blockId.equals(reading.blockId))) {
    throw new HttpError(403, 'You are not assigned to this block')
  }
  const ageHours = (Date.now() - reading.createdAt.getTime()) / 3600000
  if (ageHours > READING_EDIT_WINDOW_HOURS) {
    throw new HttpError(400, `Readings can only be corrected within ${READING_EDIT_WINDOW_HOURS} hours`)
  }
  const { value } = req.body
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new HttpError(400, 'Value must be a non-negative number')

  reading.editLog.push({ oldValue: reading.value, newValue: value, editedBy: req.user._id, editedAt: new Date() })
  reading.value = value
  reading.isAlertChecked = false
  await reading.save()
  await checkReadingSafely(reading)
  res.json(reading)
})

export default router
