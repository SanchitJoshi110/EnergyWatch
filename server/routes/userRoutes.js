import { Router } from 'express'
import bcrypt from 'bcrypt'
import User from '../models/User.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { BCRYPT_COST, ROLES } from '../config/usageRules.js'

const router = Router()
const MIN_PASSWORD_LENGTH = 8
router.use(requireAuth, requireRole('admin'))

function assertValidPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  }
}

router.get('/', async (req, res) => {
  res.json(await User.find().select('-passwordHash').sort({ role: 1, name: 1 }))
})

router.post('/', async (req, res) => {
  const { name, email, password, role, blockIds, floorId } = req.body
  if (!ROLES.includes(role)) throw new HttpError(400, 'Invalid role')
  assertValidPassword(password)
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
  const user = await User.create({ name, email, passwordHash, role, blockIds, floorId })
  res.status(201).json({ ...user.toObject(), passwordHash: undefined })
})

router.patch('/:id', async (req, res) => {
  const { name, role, blockIds, floorId, isActive, password } = req.body
  if (role !== undefined && !ROLES.includes(role)) throw new HttpError(400, 'Invalid role')
  const changes = { name, role, blockIds, floorId, isActive }
  if (password !== undefined) {
    assertValidPassword(password)
    changes.passwordHash = await bcrypt.hash(password, BCRYPT_COST)
  }
  const user = await User.findByIdAndUpdate(req.params.id, changes, { new: true, omitUndefined: true }).select('-passwordHash')
  if (!user) throw new HttpError(404, 'User not found')
  res.json(user)
})

export default router
