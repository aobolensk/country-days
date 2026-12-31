import { compareDates, dateOrdinal, daysBetweenInclusive, formatDateRange,
  isIsoDate, isoFromOrdinal, todayIso } from "./dates.js"
import { compareNames, count, formatNumber, t } from "./i18n.js"
import { canonicalPlaceName, compareCountries, countryLabel, matchesCountry, normalizeCountryKey, placeCode,
  PLACE_NAMES, TRAVEL_AREAS } from "./places.js"

export function validateRecord({ country, startDate, endDate }) {
  if (!country) return t("Country is required.")
  if (!isIsoDate(startDate)) return t("Enter a valid start date.")
  if (endDate && !isIsoDate(endDate)) return t("Enter a valid end date.")
  if (endDate && endDate < startDate) return t("End date cannot be before the start date.")
  return ""
}

export function getStayStatus(stay, today = todayIso()) {
  if (stay.startDate > today) return "upcoming"
  return stay.endDate && stay.endDate < today ? "past" : "current"
}

export function daysForStay(stay, today = todayIso()) {
  return daysBetweenInclusive(stay.startDate, stay.endDate || today)
}

// A future stay without an end date appears in its start year but contributes no days yet.
function lastDate(stay, today) {
  return stay.endDate || (stay.startDate > today ? stay.startDate : today)
}

export function getAvailableYears(stays, today = todayIso()) {
  const years = new Set()
  for (const stay of stays) {
    const first = Number(stay.startDate.slice(0, 4))
    const last = Number(lastDate(stay, today).slice(0, 4))
    for (let year = first; year <= last; year++) {
      years.add(String(year).padStart(4, "0"))
    }
  }
  return [...years].sort().reverse()
}

export function clipStayToYear(stay, year, today = todayIso()) {
  if (!year) return stay
  const start = year + "-01-01"
  const end = year + "-12-31"
  const last = lastDate(stay, today)
  if (stay.startDate > end || last < start) return null
  return {
    ...stay,
    startDate: stay.startDate < start ? start : stay.startDate,
    endDate: !stay.endDate && stay.startDate > today ? "" : last > end ? end : last
  }
}

// Merge covered ranges before counting so transfers and overlapping stays share a day.
function coveredRanges(stays, today) {
  const ranges = []
  for (const stay of [...stays].sort((a, b) => compareDates(a.startDate, b.startDate))) {
    const start = dateOrdinal(stay.startDate)
    const end = dateOrdinal(stay.endDate || today)
    if (end < start) continue
    const previous = ranges.at(-1)
    if (previous && start <= previous.end + 1) {
      previous.end = Math.max(end, previous.end)
    } else {
      ranges.push({ start, end })
    }
  }
  return ranges
}

export function coveredDays(stays, today = todayIso()) {
  return coveredRanges(stays, today).reduce((total, { start, end }) => total + end - start + 1, 0)
}

export function buildYearTotals(stays, today = todayIso()) {
  const totals = new Map()
  for (const range of coveredRanges(stays, today)) {
    let start = range.start
    while (start <= range.end) {
      const year = isoFromOrdinal(start).slice(0, 4)
      const end = Math.min(range.end, dateOrdinal(year + "-12-31"))
      totals.set(year, (totals.get(year) || 0) + end - start + 1)
      start = end + 1
    }
  }
  return [...totals].reverse().map(([label, days]) => ({ label, days }))
}

function byDays(a, b) {
  if (a.days !== b.days) return b.days - a.days
  return a.area ? compareNames(t(a.label), t(b.label)) : compareCountries(a.label, b.label)
}

const placeKey = (stay) => normalizeCountryKey(canonicalPlaceName(stay.country))

// Count the shared date once for the two stays on either side of a day trip.
function countryDayCounter(stays) {
  const destinations = new Map()
  const departures = new Map()
  for (const stay of stays) {
    if (!stay.endDate) continue
    const country = placeKey(stay)
    const key = stay.endDate + country
    if (!departures.has(key) || stay.startDate < stay.endDate) departures.set(key, stay)
    if (stay.startDate !== stay.endDate) continue
    if (!destinations.has(stay.startDate)) destinations.set(stay.startDate, [])
    destinations.get(stay.startDate).push(country)
  }
  return (stay, days) => {
    const country = placeKey(stay)
    const departure = departures.get(stay.startDate + country)
    if (!days || !departure || departure === stay) return days
    const dayTrip = destinations.get(stay.startDate)?.some((place) => place !== country)
    return stay.returnDate === stay.startDate || dayTrip ? days - 1 : days
  }
}

export function buildCountryTotals(stays, today = todayIso()) {
  const totals = new Map()
  const countDays = countryDayCounter(stays)
  for (const stay of stays) {
    const country = canonicalPlaceName(stay.country)
    const days = countDays(stay, daysForStay(stay, today))
    totals.set(country, (totals.get(country) || 0) + days)
  }
  return [...totals].map(([country, days]) => ({ label: country, country, days }))
    .filter((item) => item.days > 0).sort(byDays)
}

function emptyPlace(country, code) {
  return { country, code, visits: [], upcoming: [], currentCount: 0, days: 0, longest: 0, first: "", last: "" }
}

export function buildPlaceVisits(stays, today = todayIso()) {
  const totals = new Map()
  const countDays = countryDayCounter(stays)
  for (const stay of stays) {
    const code = placeCode(stay.country)
    const key = code || normalizeCountryKey(stay.country)
    if (!totals.has(key)) totals.set(key, emptyPlace(PLACE_NAMES.get(code) || stay.country, code))
    const item = totals.get(key)
    const status = getStayStatus(stay, today)
    if (status === "upcoming") {
      item.upcoming.push(stay)
      continue
    }
    const end = status === "current" ? today : stay.endDate
    const days = daysBetweenInclusive(stay.startDate, end)
    item.visits.push(stay)
    if (status === "current") item.currentCount++
    item.days += countDays(stay, days)
    item.longest = Math.max(item.longest, days)
    if (!item.first || stay.startDate < item.first) item.first = stay.startDate
    if (end > item.last) item.last = end
  }
  for (const item of totals.values()) {
    item.upcoming.sort((a, b) => compareDates(a.startDate, b.startDate))
  }
  return totals
}

export function buildCountryList(stays, today = todayIso()) {
  const totals = buildPlaceVisits(stays, today)
  for (const [code, country] of PLACE_NAMES) {
    if (!totals.has(code)) totals.set(code, emptyPlace(country, code))
  }
  return [...totals.values()]
}

export function filterCountries(items, { search, status, sort }) {
  const query = normalizeCountryKey(canonicalPlaceName(search))
  const matches = {
    all: () => true,
    visited: (item) => item.visits.length,
    upcoming: (item) => item.upcoming.length,
    unvisited: (item) => !item.visits.length && !item.upcoming.length
  }
  const order = {
    country: byCountry,
    days: (a, b) => b.days - a.days,
    visits: (a, b) => b.visits.length - a.visits.length,
    recent: (a, b) => compareDates(b.last, a.last)
      || compareDates(a.upcoming[0]?.startDate || "~", b.upcoming[0]?.startDate || "~")
  }
  return items.filter((item) => matches[status](item) && matchesCountry(item.country, query))
    .sort((a, b) => order[sort](a, b) || byCountry(a, b))
}

export function buildAreaTotals(stays, today = todayIso()) {
  return TRAVEL_AREAS.map((area) => {
    const members = stays.filter((stay) => area.members.has(normalizeCountryKey(stay.country)))
    const visited = new Set(members.filter((stay) => stay.startDate <= today)
      .map((stay) => normalizeCountryKey(stay.country)))
    return { label: area.name, area, visited, days: coveredDays(members, today) }
  }).sort(byDays)
}

export function buildStats(stays, today = todayIso()) {
  const current = new Set()
  const upcoming = []
  const thisYear = new Map()
  const first = today.slice(0, 4) + "-01-01"
  for (const stay of stays) {
    const status = getStayStatus(stay, today)
    if (status === "upcoming") {
      upcoming.push(stay)
      continue
    }
    if (status === "current") current.add(stay.country)
    if (stay.endDate && stay.endDate < first) continue
    if (!thisYear.has(stay.country)) thisYear.set(stay.country, [])
    thisYear.get(stay.country).push({
      startDate: stay.startDate < first ? first : stay.startDate,
      endDate: status === "current" ? today : stay.endDate
    })
  }
  return {
    uniqueCountries: new Set(stays.map((stay) => stay.country)).size,
    currentCountries: [...current],
    nextStay: upcoming.sort((a, b) => compareDates(a.startDate, b.startDate))[0],
    upcomingCount: upcoming.length,
    countriesThisYear: thisYear.size,
    topCountries: [...thisYear].map(([label, visits]) => ({ label, days: coveredDays(visits, today) }))
      .sort(byDays).slice(0, 3)
  }
}

function endOrdinal(stay) {
  return stay.endDate ? dateOrdinal(stay.endDate) : Infinity
}

export function findOverlapWarnings(record, currentId, stays) {
  const start = dateOrdinal(record.startDate)
  const end = endOrdinal(record)
  const warnings = []
  for (const stay of stays) {
    if (currentId != null && currentId === stay.id) continue
    const days = Math.min(end, endOrdinal(stay)) - Math.max(start, dateOrdinal(stay.startDate)) + 1
    if (days > 1) warnings.push({ stay, days })
  }
  return warnings.sort((a, b) => b.days - a.days || compareDates(a.stay.startDate, b.stay.startDate))
}

export function buildOverlapWarningMessage(
  overlaps,
  introduction = t("This stay overlaps an existing stay by more than one day, so totals may double count days."),
  question = t("Save anyway?")
) {
  const shown = overlaps.slice(0, 3).map((overlap) => {
    const duration = Number.isFinite(overlap.days)
      ? t("{days} overlap", { days: count(overlap.days, "day") })
      : t("open-ended overlap")
    return `- ${countryLabel(overlap.stay.country)}, ${formatDateRange(overlap.stay)} (${duration})`
  })
  if (overlaps.length > shown.length) {
    shown.push("- " + t("More overlapping stays: {total}", { total: formatNumber(overlaps.length - shown.length) }))
  }
  return [introduction, "", ...shown, "", question].join("\n")
}

const byCountry = (a, b) => compareCountries(a.country, b.country)

// The surrounding stay ends and resumes on the day of each excursion.
export function findDayTripSplits(stays, today = todayIso()) {
  const ordered = [...stays].sort((a, b) => compareDates(a.startDate, b.startDate))
  const splits = new Map()
  for (const [index, stay] of ordered.entries()) {
    const end = lastDate(stay, today)
    let startDate = stay.startDate
    const parts = []
    for (let i = index + 1; i < ordered.length; i++) {
      const trip = ordered[i]
      if (trip.startDate >= end) break
      if (trip.startDate !== trip.endDate || trip.startDate === startDate) continue
      if (placeKey(trip) === placeKey(stay)) continue
      parts.push({ startDate, endDate: trip.startDate })
      startDate = trip.startDate
    }
    if (!parts.length) continue
    parts.push({ startDate, endDate: stay.endDate })
    splits.set(stay, parts)
  }
  return splits
}

export function filterStays(stays, { search, status, sort, year }, today = todayIso()) {
  const query = search.trim().toLowerCase()
  const byDate = (a, b) => compareDates(a.startDate, b.startDate)
    || compareDates(lastDate(a, today), lastDate(b, today))
  const duration = (stay) => daysForStay(clipStayToYear(stay, year, today), today)
  const order = {
    newest: (a, b) => byDate(b, a) || byCountry(a, b),
    oldest: (a, b) => byDate(a, b) || byCountry(a, b),
    country: (a, b) => byCountry(a, b) || byDate(b, a),
    days: (a, b) => duration(b) - duration(a) || byDate(b, a)
  }
  return stays.filter((stay) => (!query || matchesCountry(stay.country, query)
    || stay.notes?.toLowerCase().includes(query)) && (status === "all" || getStayStatus(stay, today) === status))
    .sort(order[sort])
}

export function findDateGaps(stays) {
  const ordered = [...stays].sort((a, b) => compareDates(a.startDate, b.startDate) || byCountry(a, b))
  const gaps = []
  let previous
  let end = -Infinity
  for (const stay of ordered) {
    const start = dateOrdinal(stay.startDate)
    if (previous && start > end + 1) {
      gaps.push({ previous, next: stay, startDate: isoFromOrdinal(end + 1),
        endDate: isoFromOrdinal(start - 1), days: start - end - 1 })
    }
    if (endOrdinal(stay) > end) {
      end = endOrdinal(stay)
      previous = stay
    }
  }
  return gaps
}
