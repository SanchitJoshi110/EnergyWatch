import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import rateLimit from 'express-rate-limit'
import User from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { JWT_EXPIRY_HOURS, LOGIN_MAX_FAILED_ATTEMPTS_PER_MINUTE } from '../config/usageRules.js'

const router = Router()
const IS_PRODUCTION = process.env.NODE_ENV === 'production'
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PRODUCTION,
  sameSite: 'lax', // client and api share one origin
}

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: LOGIN_MAX_FAILED_ATTEMPTS_PER_MINUTE,
  skipSuccessfulRequests: true,
  handler: (req, res) => res.status(429).json({ message: 'Too many attempts. Try again in a minute.' }),
})

async function describeUser(user) {
  await user.populate([{ path: 'blockIds', select: 'code name' }, { path: 'floorId', populate: { path: 'blockId', select: 'code name' } }])
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    blocks: user.blockIds,
    floor: user.floorId,
  }
}

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body
  const user =
    typeof email === 'string' && typeof password === 'string'
      ? await User.findOne({ email: email.toLowerCase().trim() })
      : null
  const isPasswordCorrect = user && user.isActive && (await bcrypt.compare(password, user.passwordHash))
  if (!isPasswordCorrect) throw new HttpError(401, 'Invalid username or password')

  const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: `${JWT_EXPIRY_HOURS}h`,
  })
  res.cookie('token', token, { ...COOKIE_OPTIONS, maxAge: JWT_EXPIRY_HOURS * 60 * 60 * 1000 })
  res.json({ user: await describeUser(user) })
})

router.post('/logout', (req, res) => {
  res.clearCookie('token', COOKIE_OPTIONS)
  res.json({ isOk: true })
})

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await describeUser(req.user) })
})

export default router
