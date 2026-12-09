import mongoose from 'mongoose'

const floorSchema = new mongoose.Schema(
  {
    blockId: { type: mongoose.Schema.Types.ObjectId, ref: 'Block', required: true },
    floorNo: { type: Number, required: true, min: 0 },
    residentCount: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true },
)
floorSchema.index({ blockId: 1, floorNo: 1 }, { unique: true })

export default mongoose.model('Floor', floorSchema)
