import mongoose from 'mongoose'
import { RESOURCES } from '../config/usageRules.js'

const resultSchema = new mongoose.Schema(
  {
    floorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor', required: true },
    floorLabel: { type: String, required: true },
    resource: { type: String, enum: RESOURCES, required: true },
    baselinePerCapita: Number, // average daily use per resident
    isBaselineProvisional: { type: Boolean, default: false },
    actualPerCapita: Number,
    reductionPercent: Number,
    outcome: { type: String, enum: ['pending', 'achieved', 'missed'], default: 'pending' },
    points: { type: Number, default: 0 },
  },
  { _id: false },
)

const challengeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    resource: { type: String, enum: [...RESOURCES, 'both'], required: true },
    targetPercent: { type: Number, required: true },
    startDate: { type: Date, required: true }, // 00:00 IST of first day
    endDate: { type: Date, required: true }, // 00:00 IST of last day (inclusive)
    floorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Floor' }],
    status: { type: String, enum: ['upcoming', 'active', 'completed'], default: 'upcoming' },
    results: [resultSchema],
    joinedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isFinalized: { type: Boolean, default: false },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export default mongoose.model('Challenge', challengeSchema)
