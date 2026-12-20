const DAY = 86400000
const number = new Intl.NumberFormat()
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })

export const formatNumber = number.format
export const formatDate = (iso) => date.format(Date.parse(iso))
export const formatMonthLabel = (value) => month.format(Date.parse(value + "-01"))
export const formatDateRange = (stay) =>
  `${formatDate(stay.startDate)} to ${stay.endDate ? formatDate(stay.endDate) : "Ongoing"}`

export function count(value, unit) {
  return `${formatNumber(value)} ${unit}${value === 1 ? "" : "s"}`
}

export function todayIso() {
  const now = new Date()
  return isoFromOrdinal(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY)
}

export function isIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && isoFromOrdinal(dateOrdinal(value)) === value
}

export function dateOrdinal(value) {
  return Date.parse(value) / DAY
}

export function isoFromOrdinal(ordinal) {
  return new Date(ordinal * DAY).toISOString().slice(0, 10)
}

export function compareDates(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

export function daysBetweenInclusive(start, end) {
  return Math.max(0, dateOrdinal(end) - dateOrdinal(start) + 1)
}

export function daysInYear(year) {
  return daysBetweenInclusive(`${year}-01-01`, `${year}-12-31`)
}

export function addMonths(value, offset) {
  const date = new Date(value + "-01")
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 7)
}
