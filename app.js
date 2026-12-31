import { refreshAccountLanguage, renderSyncConflicts, renderSyncStatus, setupAccount } from "./src/account.js"
import { setupCalendar } from "./src/calendar.js"
import { setupCountries } from "./src/countries.js"
import { exportCsv, importCsv } from "./src/csv.js"
import { setupDashboard } from "./src/dashboard.js"
import { todayIso } from "./src/dates.js"
import { openEditor, setupEditor } from "./src/editor.js"
import { count, t } from "./src/i18n.js"
import { setupMap, showMap } from "./src/map.js"
import { findDayTripSplits, getAvailableYears } from "./src/stays.js"
import { byId, setupLanguage, showToast } from "./src/ui.js"

const titles = {
  dashboard: "Travel overview", calendar: "Calendar", map: "Map", countries: "Countries", settings: "Settings"
}
const yearFilter = byId("yearFilter")
const showDashboard = setupDashboard((stay) => syncEngine.deleteStay(stay))
const showCalendar = setupCalendar()
const showCountries = setupCountries()
let stays = []
let loaded = false
let syncEngine
let startupError = ""

document.addEventListener("DOMContentLoaded", init)

async function init() {
  setupLanguage(() => {
    renderPage()
    refreshAccountLanguage(syncEngine)
    byId("startupError").textContent = t(startupError)
    byId("toast").hidden = true
  })
  setupMap()
  window.addEventListener("hashchange", renderPage)
  yearFilter.addEventListener("change", renderPage)
  renderPage()
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {})
  }

  try {
    if (!window.Dexie) throw new Error("Dexie could not load. Check your connection and reload.")
    const db = new Dexie("country-days-db")
    db.version(1).stores({ stays: "++id,country,startDate,endDate,createdAt,updatedAt" })
    window.CountryDaysSync.configureDatabase(db, "google")
    await db.open()

    const clientId = document.querySelector('meta[name="google-client-id"]').content
    syncEngine = new window.CountryDaysSync(db, {
      findDayTripSplits,
      providers: [new window.GoogleDriveProvider({
        clientId: clientId === "$GOOGLE_CLIENT_ID" ? "" : clientId
      })],
      async onChange() {
        stays = await db.stays.toArray()
        loaded = true
        const previous = yearFilter.value
        const years = getAvailableYears(stays)
        yearFilter.replaceChildren(yearFilter.options[0], ...years.map((year) => new Option(year, year)))
        if (years.includes(previous)) yearFilter.value = previous
        renderPage()
        await renderSyncConflicts(syncEngine)
      },
      onStatus(status) {
        renderSyncStatus(status, syncEngine)
      }
    })
    setupAccount(syncEngine)
    await syncEngine.initialize()
    setupEditor(() => stays, (record, editing) => syncEngine.saveStay(record, editing))
    setupActions(db)
    byId("storageStatus").hidden = false
  } catch (error) {
    startupError = error.message || "Could not open IndexedDB in this browser."
    byId("startupError").textContent = t(startupError)
    byId("startupError").hidden = false
    renderPage()
  }
}

function renderPage() {
  const [hash, code] = window.location.hash.slice(1).split("/")
  const route = hash === "account" ? "settings" : hash
  const page = Object.hasOwn(titles, route) ? route : "dashboard"
  const title = t(titles[page])
  const openingMap = page === "map" && byId("mapPage").hidden
  const waiting = !loaded && !startupError && page !== "settings"
  byId("loadingStatus").hidden = !waiting
  for (const name of Object.keys(titles)) {
    byId(name + "Page").hidden = name !== page || waiting
  }
  document.querySelectorAll(".topbar [aria-current]").forEach((link) => link.removeAttribute("aria-current"))
  byId(page === "settings" ? "accountLink" : page + "Link").setAttribute("aria-current", "page")
  document.title = page === "dashboard" ? "Country Days" : `${title} | Country Days`
  byId("pageHeader").hidden = page === "settings" || page === "map"
  yearFilter.parentElement.hidden = page === "countries"
  byId("pageTitle").textContent = title
  if (waiting) return
  if (page === "dashboard") showDashboard(stays, yearFilter.value)
  if (page === "calendar") showCalendar(stays, yearFilter.value)
  if (openingMap && code) window.scrollTo(0, 0)
  if (page === "map") showMap(stays, openingMap ? code : undefined)
  if (page === "countries") showCountries(stays)
}

function setupActions(db) {
  const fileInput = byId("csvFileInput")
  for (const button of document.querySelectorAll("[data-add]")) {
    button.disabled = false
    button.addEventListener("click", () => openEditor())
  }
  for (const button of document.querySelectorAll("[data-import]")) {
    button.disabled = false
    button.addEventListener("click", () => fileInput.click())
  }
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0]
    fileInput.value = ""
    if (!file) return
    try {
      const result = await importCsv(await file.text(), stays, (message) => window.confirm(message),
        (records) => syncEngine.importStays(records))
      showToast(result)
    } catch (error) {
      showToast(t(error.message || "Could not import the CSV file."))
    }
  })
  byId("exportButton").disabled = false
  byId("exportButton").addEventListener("click", async () => {
    try {
      const records = await db.stays.orderBy("startDate").toArray()
      const blob = new Blob([exportCsv(records)], { type: "text/csv;charset=utf-8" })
      const anchor = document.createElement("a")
      anchor.href = URL.createObjectURL(blob)
      anchor.download = `days-${todayIso()}.csv`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(anchor.href)
      showToast(t("Exported {stays}.", { stays: count(records.length, "stay") }))
    } catch (error) {
      showToast(t(error.message || "Could not export the CSV file."))
    }
  })
}
