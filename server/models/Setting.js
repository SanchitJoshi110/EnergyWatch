import mongoose from 'mongoose'
import {
  SPIKE_STD_DEV_MULTIPLIER,
  SPIKE_MEAN_PERCENT,
  DEFAULT_NIGHT_LEAK_LITRES_PER_HOUR,
  DEFAULT_ABSOLUTE_MAX_ELECTRICITY_KWH_PER_HOUR,
  DEFAULT_ABSOLUTE_MAX_WATER_LITRES_PER_HOUR,
} from '../config/usageRules.js'

// Single document (key 'main'): admin-editable alert thresholds
const settingSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true },
  spikeStdDevMultiplier: { type: Number, default: SPIKE_STD_DEV_MULTIPLIER, min: 0 },
  spikeMeanPercent: { type: Number, default: SPIKE_MEAN_PERCENT, min: 100 },
  nightLeakLitresPerHour: { type: Number, default: DEFAULT_NIGHT_LEAK_LITRES_PER_HOUR, min: 0 },
  absoluteMaxElectricityKwhPerHour: {
    type: Number,
    default: DEFAULT_ABSOLUTE_MAX_ELECTRICITY_KWH_PER_HOUR,
    min: 0,
  },
  absoluteMaxWaterLitresPerHour: {
    type: Number,
    default: DEFAULT_ABSOLUTE_MAX_WATER_LITRES_PER_HOUR,
    min: 0,
  },
})

export default mongoose.model('Setting', settingSchema)
