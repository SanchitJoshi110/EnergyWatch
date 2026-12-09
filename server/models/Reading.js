import mongoose from 'mongoose'
import { RESOURCES } from '../config/usageRules.js'

const readingSchema = new mongoose.Schema(
  {
    floorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor', required: true },
    blockId: { type: mongoose.Schema.Types.ObjectId, ref: 'Block', required: true },
    resource: { type: String, enum: RESOURCES, required: true },
    timestamp: { type: Date, required: true }, // start of the hour, UTC
    value: { type: Number, required: true, min: 0 }, // kWh or litres
    isAlertChecked: { type: Boolean, default: false },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isSample: { type: Boolean, default: false },
    editLog: [
      {
        oldValue: Number,
        newValue: Number,
        editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        editedAt: Date,
      },
    ],
  },
  { timestamps: true },
)
readingSchema.index({ floorId: 1, resource: 1, timestamp: 1 }, { unique: true })
readingSchema.index({ blockId: 1, resource: 1, timestamp: 1 })
readingSchema.index({ isAlertChecked: 1 })

export default mongoose.model('Reading', readingSchema)
