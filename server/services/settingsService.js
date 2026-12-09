import Setting from '../models/Setting.js'

export function getSettings() {
  return Setting.findOneAndUpdate(
    { key: 'main' },
    { $setOnInsert: { key: 'main' } },
    { upsert: true, new: true },
  )
}
