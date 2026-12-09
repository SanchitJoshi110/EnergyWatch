import mongoose from 'mongoose'
import { RESOURCES } from '../config/usageRules.js'

const alertSchema = new mongoose.Schema(
  {
    floorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor', required: true },
    blockId: { type: mongoose.Schema.Types.ObjectId, ref: 'Block', required: true },
    resource: { type: String, enum: RESOURCES, required: true },
    rule: {
      type: String,
      enum: ['same-hour-spike', 'daily-total', 'night-leak', 'absolute-threshold'],
      required: true,
    },
    severity: { type: String, enum: ['medium', 'high'], required: true },
    status: { type: String, enum: ['open', 'acknowledged', 'resolved'], default: 'open' },
    observedValue: { type: Number, required: true },
    expectedValue: { type: Number, required: true },
    triggeredAt: { type: Date, required: true },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolutionNote: String,
    resolvedAt: Date,
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true },
)
alertSchema.index({ floorId: 1, status: 1, triggeredAt: -1 })
alertSchema.index({ blockId: 1, status: 1, triggeredAt: -1 })

export default mongoose.model('Alert', alertSchema)
