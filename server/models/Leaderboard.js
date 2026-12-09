import mongoose from 'mongoose'
import { RESOURCES } from '../config/usageRules.js'

const entrySchema = new mongoose.Schema(
  {
    floorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor' },
    blockId: { type: mongoose.Schema.Types.ObjectId, ref: 'Block' },
    floorLabel: String,
    perCapitaUsage: Number,
    baselinePerCapita: Number,
    reductionPercent: Number,
    coveragePercent: Number,
    isInsufficient: Boolean,
    points: Number,
    rank: Number,
    rankChange: Number, // positive = moved up
  },
  { _id: false },
)

const leaderboardSchema = new mongoose.Schema(
  {
    weekStart: { type: Date, required: true }, // Monday 00:00 IST
    resource: { type: String, enum: RESOURCES, required: true },
    entries: [entrySchema],
  },
  { timestamps: true },
)
leaderboardSchema.index({ weekStart: 1, resource: 1 }, { unique: true })

export default mongoose.model('Leaderboard', leaderboardSchema)
