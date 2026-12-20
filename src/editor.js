import { compareNames, t } from "./i18n.js"
import { countryFlag, countryName, normalizeCountryKey, normalizeText, parseCountryName, PLACES } from "./places.js"
import { buildOverlapWarningMessage, findOverlapWarnings, getStayStatus, validateRecord } from "./stays.js"
import { byId, element, showToast } from "./ui.js"

const dialog = byId("stayDialog")
const country = byId("countryInput")
const suggestions = byId("countrySuggestions")
const start = byId("startDateInput")
const end = byId("endDateInput")
const notes = byId("notesInput")
const message = byId("formMessage")
const submit = byId("submitButton")
let editing
let suggestedStart = ""
let active = -1

export function setupEditor(getStays, save) {
  function close() {
    if (!submit.disabled) dialog.close()
  }
  byId("cancelEditButton").addEventListener("click", close)
  byId("closeDialog").addEventListener("click", close)
  dialog.addEventListener("cancel", (event) => {
    if (submit.disabled || !suggestions.hidden) event.preventDefault()
    hideSuggestions()
  })
  country.addEventListener("input", () => suggest(getStays()))
  country.addEventListener("click", () => suggest(getStays()))
  country.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && active >= 0) {
      event.preventDefault()
      choose(suggestions.children[active])
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return
    event.preventDefault()
    if (suggestions.hidden) suggest(getStays())
    if (suggestions.hidden) return
    suggestions.children[active]?.setAttribute("aria-selected", "false")
    const last = suggestions.children.length - 1
    active = event.key === "ArrowDown" ? Math.min(last, active + 1) : active <= 0 ? last : active - 1
    const option = suggestions.children[active]
    option.setAttribute("aria-selected", "true")
    country.setAttribute("aria-activedescendant", option.id)
    option.scrollIntoView({ block: "nearest" })
  })
  country.addEventListener("blur", hideSuggestions)
  suggestions.addEventListener("mousedown", (event) => event.preventDefault())
  suggestions.addEventListener("click", (event) => {
    const option = event.target.closest('[role="option"]')
    if (option) choose(option)
  })

  byId("stayForm").addEventListener("submit", async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    const record = {
      country: editing && country.value === countryName(editing.country) ? editing.country : parseCountryName(country.value),
      startDate: start.value,
      endDate: end.value,
      notes: normalizeText(notes.value)
    }
    message.textContent = end.validity.badInput ? t("Enter a valid end date.") : validateRecord(record)
    if (message.textContent) return
    const overlaps = findOverlapWarnings(record, editing?.id, getStays())
    if (overlaps.length && !window.confirm(buildOverlapWarningMessage(overlaps))) return

    submit.disabled = true
    try {
      await save(record, editing)
      suggestedStart = editing ? "" : record.endDate
      showToast(editing ? t("Stay updated.") : t("Stay added."))
      dialog.close()
    } catch (error) {
      message.textContent = t(error.message || "Could not save the stay.")
    } finally {
      submit.disabled = false
    }
  })
}

export function openEditor(stay = null, date = suggestedStart, place = "") {
  editing = stay
  country.value = countryName(stay?.country || place)
  start.value = stay?.startDate || date
  end.value = stay?.endDate || ""
  notes.value = stay?.notes || ""
  message.textContent = ""
  hideSuggestions()
  byId("formTitle").textContent = editing ? t("Edit stay") : t("Add a stay")
  submit.textContent = editing ? t("Save changes") : t("Add stay")
  dialog.showModal()
}

function hideSuggestions() {
  suggestions.hidden = true
  active = -1
  country.removeAttribute("aria-activedescendant")
  country.setAttribute("aria-expanded", "false")
}

function choose(option) {
  country.value = option.dataset.name
  hideSuggestions()
  country.focus()
}

function suggest(stays) {
  hideSuggestions()
  const query = normalizeCountryKey(country.value)
  const visited = new Set(stays.filter((stay) => getStayStatus(stay) !== "upcoming")
    .map((stay) => normalizeCountryKey(stay.country)))
  const matches = PLACES.map((country) => {
    const name = countryName(country)
    const key = normalizeCountryKey(country)
    const match = matchCountrySuggestion(normalizeCountryKey(name), key, query)
    return { country, name, visited: visited.has(key), match }
  }).filter((item) => item.match).sort(compareCountrySuggestions)
  suggestions.replaceChildren(...matches.map((item, index) => {
    const option = element("div", "country-suggestion")
    option.id = `place-${index}`
    option.dataset.name = item.name
    option.setAttribute("role", "option")
    const name = element("span")
    appendHighlightedText(name, item.name, item.match.start, item.match.end)
    option.append(element("span", "flag", countryFlag(item.country)), name)
    return option
  }))
  suggestions.hidden = matches.length === 0
  suggestions.scrollTop = 0
  country.setAttribute("aria-expanded", String(!suggestions.hidden))
}

function matchCountrySuggestion(name, englishName, query) {
  if (!query) return { rank: 4, distance: 0, start: -1, end: -1 }
  if (name === query) return { rank: 0, distance: 0, start: 0, end: query.length }

  const start = name.indexOf(query)
  if (start >= 0) {
    return { rank: start === 0 ? 1 : 2, distance: 0, start, end: start + query.length }
  }
  if (englishName.includes(query)) {
    return { rank: 2, distance: 0, start: -1, end: -1 }
  }

  const fuzzy = findFuzzyCountryMatch(name, query)
  return fuzzy && { rank: 3, ...fuzzy }
}

function compareCountrySuggestions(a, b) {
  return a.match.rank - b.match.rank
    || Number(b.visited) - Number(a.visited)
    || a.match.distance - b.match.distance
    || a.match.start - b.match.start
    || compareNames(a.name, b.name)
}

function findFuzzyCountryMatch(name, query) {
  if (query.length < 3) {
    return null
  }

  const minLength = Math.max(1, query.length - 1)
  const maxLength = Math.min(name.length, query.length + 1)
  let best = null

  for (let start = 0; start <= name.length - minLength; start += 1) {
    for (let length = minLength; length <= maxLength && start + length <= name.length; length += 1) {
      const candidate = name.slice(start, start + length)
      const distance = editDistance(query, candidate)
      const isBetterMatch = !best
        || distance < best.distance
        || (distance === best.distance && start < best.start)
        || (distance === best.distance && start === best.start && start + length > best.end)
      if (isBetterMatch) {
        best = { distance, start, end: start + length }
      }
    }
  }

  const maxDistance = Math.max(1, Math.floor(query.length / 4))
  return best && best.distance <= maxDistance ? best : null
}

function editDistance(a, b) {
  const distances = Array.from({ length: a.length + 1 }, (_, row) => {
    const values = Array.from({ length: b.length + 1 }, (_, column) => column)
    values[0] = row
    return values
  })

  for (let row = 1; row <= a.length; row += 1) {
    for (let column = 1; column <= b.length; column += 1) {
      const substitution = distances[row - 1][column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1)
      distances[row][column] = Math.min(
        distances[row - 1][column] + 1,
        distances[row][column - 1] + 1,
        substitution
      )

      if (row > 1 && column > 1 && a[row - 1] === b[column - 2] && a[row - 2] === b[column - 1]) {
        distances[row][column] = Math.min(distances[row][column], distances[row - 2][column - 2] + 1)
      }
    }
  }

  return distances[a.length][b.length]
}

function appendHighlightedText(container, text, start, end) {
  if (start < 0 || end <= start) {
    container.textContent = text
    return
  }

  const mark = document.createElement("mark")
  mark.textContent = text.slice(start, end)
  container.append(
    document.createTextNode(text.slice(0, start)),
    mark,
    document.createTextNode(text.slice(end))
  )
}
