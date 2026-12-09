export const formatNumber = (number, fractionDigits = 1) =>
  number === null || number === undefined
    ? '-'
    : Number(number).toLocaleString('en-IN', { maximumFractionDigits: fractionDigits })

export const RESOURCE_UNITS = { electricity: 'kWh', water: 'L' }

export function formatPercentChange(percent) {
  if (percent === null || percent === undefined) return '-'
  return `${percent > 0 ? '+' : ''}${percent}%`
}

export function formatHourRange(hour) {
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(hour)}:00-${pad((hour + 1) % 24)}:00`
}
