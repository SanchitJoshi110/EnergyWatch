import mongoose from 'mongoose'
import { ROLES } from '../config/usageRules.js'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, required: true },
    blockIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Block' }],
    floorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor' },
    isActive: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export default mongoose.model('User', userSchema)
