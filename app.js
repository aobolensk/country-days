import { renderSyncConflicts, renderSyncStatus, setupAccount } from "./src/account.js"
import { setupCalendar } from "./src/calendar.js"
import { setupCountries } from "./src/countries.js"
import { exportCsv, importCsv } from "./src/csv.js"
import { setupDashboard } from "./src/dashboard.js"
import { count, todayIso } from "./src/dates.js"
import { openEditor, setupEditor } from "./src/editor.js"
import { setupMap, showMap } from "./src/map.js"
import { getAvailableYears } from "./src/stays.js"
import { byId, showToast } from "./src/ui.js"

const yearFilter = byId("yearFilter")
const showDashboard = setupDashboard((stay) => syncEngine.deleteStay(stay))
const showCalendar = setupCalendar()
const showCountries = setupCountries()
let stays = []
let syncEngine
let signedIn = false

document.addEventListener("DOMContentLoaded", init)

async function init() {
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
      providers: [new window.GoogleDriveProvider({
        clientId: clientId === "$GOOGLE_CLIENT_ID" ? "" : clientId
      })],
      async onChange() {
        stays = await db.stays.toArray()
        const previous = yearFilter.value
        const years = getAvailableYears(stays)
        yearFilter.replaceChildren(new Option("All years", ""), ...years.map((year) => new Option(year, year)))
        if (years.includes(previous)) yearFilter.value = previous
        renderPage()
        await renderSyncConflicts(syncEngine)
      },
      onStatus(status) {
        renderSyncStatus(status, syncEngine)
        if (signedIn !== status.signedIn) {
          signedIn = status.signedIn
          renderPage()
        }
      }
    })
    setupAccount(syncEngine)
    await syncEngine.initialize()
    setupEditor(() => stays, (record, editing) => syncEngine.saveStay(record, editing))
    setupActions(db)
    byId("storageStatus").hidden = false
  } catch (error) {
    byId("startupError").textContent = error.message || "Could not open IndexedDB in this browser."
    byId("startupError").hidden = false
  }
}

function renderPage() {
  const [route, code] = window.location.hash.slice(1).split("/")
  const account = route === "account" || route === "settings"
  const page = account ? (signedIn ? "settings" : "account")
    : ["map", "calendar", "countries"].includes(route) ? route : "dashboard"
  const titles = { dashboard: "Travel overview", calendar: "Calendar", map: "Map", countries: "Countries",
    account: "Sign in", settings: "Settings" }
  const openingMap = page === "map" && byId("mapPage").hidden
  for (const name of Object.keys(titles)) {
    byId(name + "Page").hidden = name !== page
  }
  document.querySelectorAll(".topbar [aria-current]").forEach((link) => link.removeAttribute("aria-current"))
  byId(account ? "accountLink" : page + "Link").setAttribute("aria-current", "page")
  document.title = page === "dashboard" ? "Country Days" : `${titles[page]} | Country Days`
  byId("pageHeader").hidden = account || page === "map"
  yearFilter.parentElement.hidden = page === "countries"
  byId("pageTitle").textContent = titles[page]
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
      showToast(error.message || "Could not import the CSV file.")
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
      showToast(`Exported ${count(records.length, "stay")}.`)
    } catch (error) {
      showToast(error.message || "Could not export the CSV file.")
    }
  })
}
