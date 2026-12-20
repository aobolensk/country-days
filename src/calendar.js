import { addMonths, dateOrdinal, formatDate, formatMonthLabel, isoFromOrdinal, todayIso } from "./dates.js"
import { count, locale, t } from "./i18n.js"
import { compareCountries, countryFlag, countryInitials, countryName } from "./places.js"
import { openEditor } from "./editor.js"
import { byId, element } from "./ui.js"

export function setupCalendar() {
  let month = todayIso().slice(0, 7)
  let year = ""
  let stays = []
  byId("prevMonthButton").addEventListener("click", () => move(-1))
  byId("nextMonthButton").addEventListener("click", () => move(1))
  byId("todayMonthButton").addEventListener("click", () => {
    month = todayIso().slice(0, 7)
    render()
  })

  function move(offset) {
    month = addMonths(month, offset)
    render()
  }

  function render() {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
    byId("weekdays").replaceChildren(...Array.from({ length: 7 }, (_, i) =>
      element("span", "", weekday.format(Date.UTC(2024, 0, 1 + i)))))
    const today = todayIso()
    const label = formatMonthLabel(month)
    byId("calendarMonthLabel").textContent = label
    byId("prevMonthButton").disabled = month === year + "-01" || month === "0000-01"
    byId("nextMonthButton").disabled = month === year + "-12" || month === "9999-12"
    byId("todayMonthButton").disabled = !today.startsWith(year)
    const first = month + "-01"
    const start = dateOrdinal(first) - (new Date(first).getUTCDay() + 6) % 7
    const places = new Set()
    let logged = 0
    const cells = Array.from({ length: 42 }, (_, index) => {
      const ordinal = start + index
      if (ordinal < dateOrdinal("0000-01-01") || ordinal > dateOrdinal("9999-12-31")) return element("span")
      const iso = isoFromOrdinal(ordinal)
      const current = iso.startsWith(month)
      const countries = new Set()
      if (iso.startsWith(year)) {
        for (const stay of stays) {
          if (iso >= stay.startDate && (!stay.endDate || iso <= stay.endDate)) {
            countries.add(stay.country)
            if (current) places.add(stay.country)
          }
        }
      }
      if (current && countries.size) logged++
      const day = element("button", "calendar-day")
      day.classList.toggle("outside-month", !current)
      if (iso === today) day.setAttribute("aria-current", "date")
      const names = [...countries].sort(compareCountries)
      const flags = element("span", "calendar-flags")
      for (const name of names.slice(0, 3)) {
        flags.append(element("span", "", countryFlag(name) || countryInitials(name)))
      }
      if (names.length > 3) flags.append(`+${names.length - 3}`)
      day.title = `${formatDate(iso)}, ${names.map(countryName).join(", ") || t("no stay")}`
      day.setAttribute("aria-label", day.title)
      day.append(element("span", "day-number", Number(iso.slice(8))), flags)
      day.addEventListener("click", () => openEditor(null, iso))
      return day
    })
    byId("calendarGrid").replaceChildren(...cells)
    byId("calendarSummary").textContent = logged
      ? t("{days} across {places} in {month}.", { days: count(logged, "day"), places: count(places.size, "place"), month: label })
      : t("No stays in {month}.", { month: label })
  }

  return (records, selectedYear) => {
    if (selectedYear !== year) {
      year = selectedYear
      month = todayIso().startsWith(year) ? todayIso().slice(0, 7) : year + "-01"
    }
    stays = records
    render()
  }
}
