import mongoose from 'mongoose'
import Floor from '../models/Floor.js'
import { HttpError } from '../middleware/httpError.js'

// Floors the user may see: resident = own floor, warden = assigned blocks, admin = all
export async function getAllowedFloorIds(user) {
  if (user.role === 'resident') return user.floorId ? [user.floorId] : []
  const floorFilter = { isActive: true }
  if (user.role === 'warden') floorFilter.blockId = { $in: user.blockIds }
  const floors = await Floor.find(floorFilter).select('_id')
  return floors.map((floor) => floor._id)
}

export async function resolveFloorIds(user, { floorId, blockId } = {}) {
  const allowedFloorIds = await getAllowedFloorIds(user)
  const allowedFloorIdTexts = new Set(allowedFloorIds.map(String))
  if (floorId) {
    if (!mongoose.isValidObjectId(floorId)) throw new HttpError(400, 'Invalid floorId')
    if (!allowedFloorIdTexts.has(String(floorId))) {
      throw new HttpError(403, 'You cannot view this floor')
    }
    return [new mongoose.Types.ObjectId(floorId)]
  }
  if (blockId) {
    if (!mongoose.isValidObjectId(blockId)) throw new HttpError(400, 'Invalid blockId')
    const floors = await Floor.find({ blockId, _id: { $in: allowedFloorIds } }).select('_id')
    return floors.map((floor) => floor._id)
  }
  return allowedFloorIds
}
