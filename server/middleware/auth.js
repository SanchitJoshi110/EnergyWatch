import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { HttpError } from './httpError.js'

export async function requireAuth(req, res, next) {
  const token = req.cookies?.token
  if (!token) throw new HttpError(401, 'Login required')
  let tokenPayload
  try {
    tokenPayload = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    throw new HttpError(401, 'Session expired, please log in again')
  }
  const user = await User.findById(tokenPayload.userId)
  if (!user || !user.isActive) throw new HttpError(401, 'Login required')
  req.user = user
  next()
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw new HttpError(403, 'You do not have access to this action')
    }
    next()
  }
}
