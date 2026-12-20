import { dateOrdinal, daysBetweenInclusive, daysInYear, formatDate, formatDateRange, todayIso } from "./dates.js"
import { count, formatNumber, statusLabel, t } from "./i18n.js"
import { compareCountries, countryFlag, countryInitials, countryLabel, countryName, normalizeCountryKey, placeCode } from "./places.js"
import { buildAreaTotals, buildCountryTotals, buildStats, buildYearTotals, clipStayToYear, coveredDays,
  daysForStay, filterStays, findDateGaps, getStayStatus } from "./stays.js"
import { openEditor } from "./editor.js"
import { byId, element, showToast } from "./ui.js"

const groups = { country: buildCountryTotals, area: buildAreaTotals, year: buildYearTotals }
const pageSize = 8

export function setupDashboard(removeStay) {
  const search = byId("searchInput")
  const status = byId("statusFilter")
  const sort = byId("sortSelect")
  let year = ""
  let group = "country"
  let limit = pageSize
  let records = []
  let clipped = []
  let gaps = []

  search.addEventListener("input", renderTable)
  status.addEventListener("change", renderTable)
  sort.addEventListener("change", renderTable)
  byId("clearFilters").addEventListener("click", () => {
    search.value = ""
    status.value = "all"
    renderTable()
  })
  for (const button of document.querySelectorAll("[data-group]")) {
    button.addEventListener("click", () => {
      group = button.dataset.group
      limit = pageSize
      renderBreakdown()
    })
  }
  byId("showMore").addEventListener("click", () => {
    limit += pageSize
    renderBreakdown()
  })

  function renderBreakdown() {
    for (const button of document.querySelectorAll("[data-group]")) {
      button.setAttribute("aria-pressed", String(group === button.dataset.group))
    }
    const items = groups[group](clipped)
    const max = year ? daysInYear(year) : Math.max(1, ...items.map((item) => item.days))
    byId("breakdownEmpty").hidden = items.length > 0
    byId("barList").replaceChildren(...items.slice(0, limit).map((item) => renderBar(item, max)))
    byId("showMore").hidden = items.length <= limit
  }

  function renderTable() {
    const rows = filterStays(records, { year, search: search.value, status: status.value, sort: sort.value })
    byId("stayCount").textContent = formatNumber(rows.length)
    byId("emptyState").hidden = records.length > 0
    byId("noMatches").hidden = !records.length || rows.length > 0
    const list = document.createDocumentFragment()
    rows.forEach((stay, index) => {
      list.append(renderStay(stay, removeStay))
      const next = rows[index + 1]
      if (!next) return
      const gap = gaps.find(({ previous, next: after }) => {
        if (sort.value === "newest") return stay.startDate >= after.startDate && next.startDate < after.startDate
        if (sort.value === "oldest") return stay.startDate < after.startDate && next.startDate >= after.startDate
        return (previous === stay && after === next) || (previous === next && after === stay)
      })
      if (gap) {
        list.append(element("p", "date-gap-warning", t("Date gap of {days} from {dates}", {
          days: count(gap.days, "day"), dates: formatDateRange(gap)
        })))
      }
    })
    byId("staysTableBody").replaceChildren(list)
  }

  return (stays, selectedYear) => {
    if (year !== selectedYear) limit = pageSize
    year = selectedYear
    records = []
    clipped = []
    for (const stay of stays) {
      const part = clipStayToYear(stay, year)
      if (part) {
        records.push(stay)
        clipped.push(part)
      }
    }
    gaps = findDateGaps(records)
    renderStats(stays, clipped, year)
    renderPreview(clipped)
    renderBreakdown()
    renderTable()
  }
}

function renderStats(stays, clipped, year) {
  const today = todayIso()
  const stats = buildStats(stays, today)
  const { currentCountries, nextStay, topCountries, countriesThisYear } = stats
  byId("countryCount").textContent = formatNumber(year
    ? new Set(clipped.map((stay) => stay.country)).size : stats.uniqueCountries)
  byId("countryDetail").textContent = t("{stays} recorded", { stays: count(clipped.length, "stay") })
  byId("dayCount").textContent = formatNumber(coveredDays(clipped, today))
  byId("yearDetail").textContent = year ? t("of {days} days in {year}", { days: daysInYear(year), year })
    : t("{countries} this year", { countries: count(countriesThisYear, "country") })
  const top = byId("topCountries")
  top.hidden = Boolean(year) || !topCountries.length
  top.replaceChildren(...topCountries.map(({ label, days }) => element("li", "", `${countryLabel(label)} - ${count(days, "day")}`)))
  byId("thisYear").tabIndex = top.hidden ? -1 : 0
  byId("currentStay").textContent = currentCountries.map(countryLabel).join(", ") || "-"
  const current = stays.find((stay) => getStayStatus(stay, today) === "current")
  byId("currentDetail").textContent = current ? t("Since {date}", { date: formatDate(current.startDate) }) : t("No active stay")
  byId("nextStay").textContent = nextStay ? countryLabel(nextStay.country) : "-"
  const next = byId("nextDetail")
  next.textContent = t("No upcoming stays")
  next.removeAttribute("title")
  if (nextStay) {
    const until = dateOrdinal(nextStay.startDate) - dateOrdinal(today)
    next.textContent = t("{date} (in {days})", { date: formatDate(nextStay.startDate), days: count(until, "day") })
    next.title = t("{total} upcoming", { total: stats.upcomingCount })
    if (nextStay.endDate) next.title += ", " + t("{days} planned next", { days: count(daysForStay(nextStay), "day") })
  }
}

function renderPreview(stays) {
  const countries = new Map()
  for (const stay of stays) {
    const code = placeCode(stay.country)
    if (!code || countries.get(code) === "visited") continue
    countries.set(code, getStayStatus(stay) === "upcoming" ? "upcoming" : "visited")
  }
  const shapes = []
  for (const [code, status] of countries) {
    const shape = document.createElementNS("http://www.w3.org/2000/svg", "use")
    shape.setAttribute("href", `icons/world.svg#${code}`)
    shape.setAttribute("class", status)
    shapes.push(shape)
  }
  byId("mapCountries").replaceChildren(...shapes)
}

function renderBar(item, max) {
  const row = element(item.area ? "details" : "div", "bar-row")
  const header = element("div", "bar-header")
  const label = item.country ? countryLabel(item.country)
    : item.area ? `${item.area.emoji} ${t(item.label)}` : item.label
  let total = count(item.days, "day")
  if (item.area) {
    const percent = Math.round(100 * item.visited.size / item.area.members.size)
    total += " (" + t("{percent}% visited", { percent }) + ")"
  }
  header.append(element("span", "", label), element("strong", "", total))
  const track = element("div", "bar-track")
  const fill = element("div", "bar-fill")
  fill.style.width = `${100 * item.days / max}%`
  track.append(fill)
  if (item.area) {
    const summary = element("summary")
    summary.append(header, track)
    const list = element("ul", "members")
    list.setAttribute("aria-label", t("{area} members", { area: t(item.label) }))
    for (const name of [...item.area.memberNames].sort(compareCountries)) {
      const visited = item.visited.has(normalizeCountryKey(name))
      const member = element("li", visited ? "visited" : "", countryLabel(name))
      if (visited) member.setAttribute("aria-label", t("{name}, visited", { name: countryName(name) }))
      list.append(member)
    }
    row.append(summary, list)
  } else {
    row.append(header, track)
  }
  return row
}

function renderStay(stay, removeStay) {
  const row = byId("stayRow").content.firstElementChild.cloneNode(true)
  const name = countryName(stay.country)
  const status = getStayStatus(stay)
  row.querySelector(".flag").textContent = countryFlag(stay.country) || countryInitials(stay.country)
  row.querySelector("h3").textContent = name
  row.querySelector("h3").dataset.flag = countryFlag(stay.country)
  const pill = row.querySelector(".status-pill")
  pill.classList.add(`status-${status}`)
  pill.textContent = statusLabel(status)
  row.querySelector(".stay-dates span:first-child").textContent = formatDate(stay.startDate)
  row.querySelector(".stay-dates span:last-child").textContent = stay.endDate
    ? formatDate(stay.endDate) : status === "upcoming" ? t("No end date") : t("Ongoing")
  row.querySelector(".stay-notes").textContent = stay.notes || ""
  const duration = row.querySelector(".duration span")
  const days = daysForStay(stay)
  duration.textContent = days ? count(days, "day") : t("Open end")
  if (status === "current" && stay.endDate) {
    const elapsed = daysBetweenInclusive(stay.startDate, todayIso())
    const progress = row.querySelector("progress")
    progress.value = Math.round(elapsed / days * 100)
    progress.hidden = false
    progress.setAttribute("aria-label", t("{name} stay progress", { name }))
    duration.textContent = t("{elapsed} of {days} ({percent}%)", { elapsed, days: count(days, "day"), percent: progress.value })
  }

  const edit = row.querySelector(".edit")
  const remove = row.querySelector(".delete")
  edit.title = t("Edit {name} stay", { name })
  remove.title = t("Delete {name} stay", { name })
  edit.setAttribute("aria-label", edit.title)
  remove.setAttribute("aria-label", remove.title)
  edit.addEventListener("click", () => openEditor(stay))
  remove.addEventListener("click", async () => {
    if (!window.confirm(t("Delete {name} from {date}?", { name, date: formatDate(stay.startDate) }))) return
    try {
      await removeStay(stay)
      showToast(t("Stay deleted."))
    } catch (error) {
      showToast(t(error.message || "Could not delete the stay."))
    }
  })
  return row
}
