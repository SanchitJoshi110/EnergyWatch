import { Router } from 'express'
import mongoose from 'mongoose'
import Block from '../models/Block.js'
import Floor from '../models/Floor.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/httpError.js'
import { getAllowedFloorIds } from '../services/accessScope.js'

const router = Router()
router.use(requireAuth)

router.get('/blocks', async (req, res) => {
  const filter = {}
  if (req.user.role === 'warden') filter._id = { $in: req.user.blockIds }
  if (req.user.role === 'resident') {
    const ownFloor = await Floor.findById(req.user.floorId)
    filter._id = ownFloor?.blockId
  }
  if (req.user.role !== 'admin') filter.isActive = true
  res.json(await Block.find(filter).sort({ code: 1 }))
})

router.post('/blocks', requireRole('admin'), async (req, res) => {
  const { code, name } = req.body
  res.status(201).json(await Block.create({ code, name }))
})

router.patch('/blocks/:id', requireRole('admin'), async (req, res) => {
  const { name, isActive } = req.body
  const block = await Block.findByIdAndUpdate(req.params.id, { name, isActive }, { new: true, omitUndefined: true })
  if (!block) throw new HttpError(404, 'Block not found')
  res.json(block)
})

router.get('/floors', async (req, res) => {
  const filter = {}
  if (req.user.role !== 'admin') filter._id = { $in: await getAllowedFloorIds(req.user) }
  if (req.query.blockId) {
    if (!mongoose.isValidObjectId(req.query.blockId)) throw new HttpError(400, 'Invalid blockId')
    filter.blockId = req.query.blockId
  }
  res.json(await Floor.find(filter).sort({ blockId: 1, floorNo: 1 }))
})

router.post('/floors', requireRole('admin'), async (req, res) => {
  const { blockId, floorNo, residentCount } = req.body
  res.status(201).json(await Floor.create({ blockId, floorNo, residentCount }))
})

router.patch('/floors/:id', requireRole('admin'), async (req, res) => {
  const { residentCount, isActive } = req.body
  const floor = await Floor.findByIdAndUpdate(req.params.id, { residentCount, isActive }, { new: true, omitUndefined: true, runValidators: true })
  if (!floor) throw new HttpError(404, 'Floor not found')
  res.json(floor)
})

export default router
