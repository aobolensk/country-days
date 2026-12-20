import { formatDate } from "./dates.js"
import { openEditor } from "./editor.js"
import { count, formatNumber, statusLabel, t } from "./i18n.js"
import { renderVisitHistory } from "./map.js"
import { countryFlag, countryInitials, countryName, normalizeCountryKey, TRAVEL_AREAS } from "./places.js"
import { buildCountryList, filterCountries } from "./stays.js"
import { byId, element } from "./ui.js"

export function setupCountries() {
  const search = byId("countrySearch")
  const area = byId("countryArea")
  const sort = byId("countrySort")
  const buttons = document.querySelectorAll("[data-visit]")
  const list = byId("countryList")
  let status = "all"
  let countries = []
  let rows = new Map()

  for (const { name } of TRAVEL_AREAS) area.add(new Option(name, name))
  search.addEventListener("input", applyFilters)
  area.addEventListener("change", applyFilters)
  sort.addEventListener("change", applyFilters)
  for (const button of buttons) {
    button.addEventListener("click", () => {
      status = button.dataset.visit
      applyFilters()
    })
  }
  byId("clearCountryFilters").addEventListener("click", () => {
    search.value = ""
    area.value = ""
    status = "all"
    applyFilters()
  })

  function applyFilters() {
    const panel = list.closest(".ledger")
    if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView()
    render()
  }

  function render() {
    const selected = TRAVEL_AREAS.find((item) => item.name === area.value)
    const items = selected ? countries.filter((item) => selected.members.has(normalizeCountryKey(item.country))) : countries
    renderProgress(items.filter((item) => item.code))
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(status === button.dataset.visit))
    }
    const matches = filterCountries(items, { search: search.value, status, sort: sort.value })
    byId("countryResults").textContent = formatNumber(matches.length)
    byId("noCountries").hidden = matches.length > 0
    list.replaceChildren(...matches.map((item) => rows.get(item)))
  }

  return (stays) => {
    const expanded = new Set([...rows].filter(([, row]) => row.open).map(([item]) => item.country))
    countries = buildCountryList(stays)
    rows = new Map(countries.map((item) => [item, renderCountry(item, expanded.has(item.country))]))
    render()
  }
}

function renderProgress(items) {
  const visited = items.filter((item) => item.visits.length).length
  const planned = items.filter((item) => !item.visits.length && item.upcoming.length).length
  const percent = 100 * visited / items.length
  byId("visitedCount").textContent = t("{visited} of {total} visited", { visited, total: items.length })
  byId("visitedPercent").textContent = `${formatNumber(Math.round(percent * 10) / 10)}%`
  byId("plannedCount").textContent = t("First visits planned: {total}", { total: planned })
  byId("remainingCount").textContent = t("{total} remaining", { total: items.length - visited - planned })
  byId("visitedBar").style.width = `${percent}%`
  byId("plannedBar").style.width = `${100 * planned / items.length}%`
}

function renderCountry(item, expanded) {
  const row = byId("countryRow").content.firstElementChild.cloneNode(true)
  const { country, visits, days, currentCount, upcoming } = item
  row.querySelector(".flag").textContent = countryFlag(country) || countryInitials(country)
  const name = row.querySelector(".country-name")
  const label = countryName(country)
  name.textContent = label
  if (!item.code) name.append(element("span", "badge", t("Custom")))
  const status = currentCount ? "current" : visits.length ? "visited" : upcoming.length ? "upcoming" : "unvisited"
  const pill = row.querySelector(".status-pill")
  pill.textContent = statusLabel(status)
  pill.classList.add("status-" + status)
  const last = currentCount ? t("Ongoing") : item.last ? formatDate(item.last) : ""
  const next = upcoming.length ? formatDate(upcoming[0].startDate) : ""
  const metrics = row.querySelector(".country-metrics")
  const labels = [count(visits.length, "visit"), count(days, "day"),
    last && t("Last visit {date}", { date: last }), next && t("Next visit {date}", { date: next })]
  for (const value of [formatNumber(visits.length), formatNumber(days), last, next]) {
    metrics.append(element("span", value ? "" : "muted-text", value || "-"))
  }
  row.querySelector("summary").setAttribute("aria-label", [label, pill.textContent, ...labels].filter(Boolean).join(", "))
  if (visits.length || upcoming.length) {
    const summary = visits.length ? labels.slice(0, 2) : []
    if (last && !currentCount) summary.push(labels[2])
    if (next) summary.push(labels[3])
    for (const text of summary) metrics.append(element("span", "mobile-metric", text))
  }
  row.addEventListener("toggle", () => row.append(renderDetails(item)), { once: true })
  row.open = expanded
  return row
}

function renderDetails(item) {
  const details = byId("countryDetails").content.firstElementChild.cloneNode(true)
  const add = details.querySelector("button")
  add.disabled = byId("addStayButton").disabled
  add.addEventListener("click", () => openEditor(null, undefined, item.country))
  const link = details.querySelector("a")
  if (item.code) link.href = `#map/${item.code}`
  else link.hidden = true
  const stats = details.querySelector("dl")
  if (item.visits.length) {
    stats.append(element("dt", "", t("First visit")), element("dd", "", formatDate(item.first)),
      element("dt", "", t("Last visit")), element("dd", "", item.currentCount ? t("Ongoing") : formatDate(item.last)),
      element("dt", "", t("Longest stay")), element("dd", "", count(item.longest, "day")))
  } else {
    stats.hidden = true
    details.querySelector("h3").hidden = true
  }
  renderVisitHistory(item, details.querySelector("ul"), details.querySelector(".map-stay-list"), openEditor)
  return details
}
