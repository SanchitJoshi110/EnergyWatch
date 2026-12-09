export const IST_TIMEZONE = 'Asia/Kolkata'
export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * HOUR_MS
const IST_OFFSET_MS = 330 * 60 * 1000

export function addDays(date, dayCount) {
  return new Date(date.getTime() + dayCount * DAY_MS)
}

export function startOfHour(date) {
  return new Date(Math.floor(date.getTime() / HOUR_MS) * HOUR_MS)
}

export function startOfIstDay(date) {
  const istMs = date.getTime() + IST_OFFSET_MS
  return new Date(Math.floor(istMs / DAY_MS) * DAY_MS - IST_OFFSET_MS)
}

export function istHourOf(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).getUTCHours()
}

// Monday 00:00 IST of the week containing date
export function startOfIstWeek(date) {
  const dayStart = startOfIstDay(date)
  const istWeekday = new Date(dayStart.getTime() + IST_OFFSET_MS).getUTCDay()
  return addDays(dayStart, -((istWeekday + 6) % 7))
}

export function formatIstDay(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10)
}

// 'YYYY-MM-DD' -> 00:00 IST of that day, or null
export function parseIstDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const parsedDate = new Date(`${text}T00:00:00+05:30`)
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate
}

// ISO timestamp; no offset means IST. Returns null if invalid.
export function parseTimestamp(text) {
  if (typeof text !== 'string' || !text.trim()) return null
  const trimmedText = text.trim()
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(trimmedText)
  const parsedDate = new Date(hasOffset ? trimmedText : `${trimmedText.replace(' ', 'T')}+05:30`)
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate
}
