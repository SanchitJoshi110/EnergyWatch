import { Router } from 'express'
import Alert from '../models/Alert.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { resolveFloorIds, getAllowedFloorIds } from '../services/accessScope.js'
import { RESOURCES, RESOLVE_NOTE_MIN_LENGTH } from '../config/usageRules.js'

const router = Router()
router.use(requireAuth)

// GET /api/alerts?status=&resource=&floorId=&blockId=
router.get('/', async (req, res) => {
  const { status, resource } = req.query
  const floorIds = await resolveFloorIds(req.user, req.query)
  const filter = { floorId: { $in: floorIds } }
  if (status) filter.status = status
  if (RESOURCES.includes(resource)) filter.resource = resource
  const alerts = await Alert.find(filter)
    .sort({ triggeredAt: -1 })
    .limit(200)
    .populate('floorId', 'floorNo')
    .populate('blockId', 'code')
  res.json(alerts)
})

async function loadAlertInScope(req) {
  const alert = await Alert.findById(req.params.id)
  if (!alert) throw new HttpError(404, 'Alert not found')
  const allowedFloorIds = await getAllowedFloorIds(req.user)
  if (!allowedFloorIds.some((floorId) => floorId.equals(alert.floorId))) {
    throw new HttpError(403, 'This alert is outside your blocks')
  }
  if (alert.status === 'resolved') throw new HttpError(400, 'Alert is already resolved')
  return alert
}

router.patch('/:id/acknowledge', requireRole('warden', 'admin'), async (req, res) => {
  const alert = await loadAlertInScope(req)
  alert.status = 'acknowledged'
  alert.acknowledgedBy = req.user._id
  res.json(await alert.save())
})

router.patch('/:id/resolve', requireRole('warden', 'admin'), async (req, res) => {
  const resolutionNote = typeof req.body.note === 'string' ? req.body.note.trim() : ''
  if (resolutionNote.length < RESOLVE_NOTE_MIN_LENGTH) {
    throw new HttpError(400, `Add a note of at least ${RESOLVE_NOTE_MIN_LENGTH} characters to resolve`)
  }
  const alert = await loadAlertInScope(req)
  alert.status = 'resolved'
  alert.resolvedBy = req.user._id
  alert.resolvedAt = new Date()
  alert.resolutionNote = resolutionNote
  res.json(await alert.save())
})

export default router
