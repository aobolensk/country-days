import { compareDates, formatDate, formatDateRange, todayIso } from "./dates.js"
import { compareNames, count, formatNumber, language, t } from "./i18n.js"
import { countryLabel, countryName, PLACE_NAMES } from "./places.js"
import { buildPlaceVisits, buildYearTotals, daysForStay, getStayStatus } from "./stays.js"
import { byId, element } from "./ui.js"

const MAP_DATA_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_map_units.geojson"
const OSM_TILEJSON_URL = "https://vector.openstreetmap.org/shortbread_v1/tilejson.json"
const MIN_MAP_ZOOM = 1
const MAX_OUTLINE_ZOOM = 1024
const MAX_BASEMAP_ZOOM = 12
const MAP_TILE_SIZE = 512
const MAP_ZOOM_STEP = Math.SQRT2
const MAP_WORLD_SIZE = 1000
const MAP_HOME_Y = 440
const MAP_WHEEL_ZOOM_RATE = 0.0015
const MAP_TRACKPAD_ZOOM_RATE = 0.004
const MAP_TRACKPAD_DELTA_LIMIT = 60
const MAP_PINCH_ZOOM_GAIN = 2

const state = {
  stays: [],
  mapData: null,
  mapLoading: false,
  mapCountry: "",
  mapZoom: 1,
  mapCenterX: MAP_WORLD_SIZE / 2,
  mapCenterY: MAP_HOME_Y,
  mapPointers: new Map(),
  mapGesture: null,
  mapGestureMoved: false,
  mapTrackpadScale: null,
  mapTotals: new Map()
}

let mapBasemap
let mapBasemapRequested = false
const canvas = byId("mapCanvas")

export function setupMap() {
  applyMapZoom()
  window.addEventListener("resize", () => {
    if (!byId("mapPage").hidden) {
      applyMapZoom()
    }
  })
  byId("mapRetryButton").addEventListener("click", loadMap)
  byId("mapZoomOut").addEventListener("click", () => moveMapView(state.mapZoom / MAP_ZOOM_STEP))
  byId("mapZoomIn").addEventListener("click", () => moveMapView(state.mapZoom * MAP_ZOOM_STEP))
  byId("mapResetView").addEventListener("click", resetMapView)
  byId("mapCountrySelect").addEventListener("change", (event) => {
    selectMapCountry(event.target.value)
    focusMapCountry()
  })
  canvas.addEventListener("click", (event) => {
    if (state.mapGestureMoved && event.detail) {
      return
    }
    const place = event.target.closest(".map-country")
    if (place) {
      selectMapCountry(place.dataset.place)
    }
  })
  canvas.addEventListener("pointerdown", startMapGesture)
  canvas.addEventListener("pointermove", moveMapGesture)
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, endMapGesture)
  }
  canvas.addEventListener("dblclick", (event) => {
    moveMapView(state.mapZoom * 2, { x: event.clientX, y: event.clientY })
  })
  canvas.addEventListener("wheel", zoomMapWithWheel, { passive: false })
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    canvas.addEventListener(type, zoomMapWithTrackpadGesture, { passive: false })
  }
  canvas.addEventListener("keydown", useMapKeyboard)
  for (const type of ["pointerover", "focusin"]) {
    canvas.addEventListener(type, (event) => {
      const place = event.target.closest(".map-country")
      if (place) {
        renderMapDetails(place.dataset.place)
      }
    })
  }
  for (const type of ["pointerout", "focusout"]) {
    canvas.addEventListener(type, () => renderMapDetails(state.mapCountry))
  }
}

export function showMap(stays, code) {
  state.stays = stays
  if (PLACE_NAMES.has(code)) state.mapCountry = code
  renderMap()
  applyMapZoom()
  if (code && state.mapData) focusMapCountry()
  if (!state.mapData && !state.mapLoading) loadMap()
}

async function loadMap() {
  if (state.mapLoading) {
    return
  }
  state.mapLoading = true
  canvas.setAttribute("aria-busy", "true")
  byId("mapMessage").textContent = t("Loading world map...")
  byId("mapRetryButton").hidden = true
  try {
    state.mapData = prepareMapData(await fetchMapGeoJson())
    drawWorldMap()
  } catch {
    state.mapData = null
    byId("mapMessage").textContent = t("The map could not load. Check your connection and retry.")
    byId("mapRetryButton").hidden = false
  } finally {
    state.mapLoading = false
    canvas.setAttribute("aria-busy", "false")
  }
  if (state.mapData) {
    renderMap()
    if (state.mapCountry) focusMapCountry()
  }
}

async function fetchMapGeoJson() {
  const cache = "caches" in window
    ? await window.caches.open("country-days").catch(() => null)
    : null
  try {
    const response = await fetch(MAP_DATA_URL)
    if (!response.ok) {
      throw new Error("Map data could not load.")
    }
    const cacheResponse = response.clone()
    const geojson = await response.json()
    if (cache) {
      await cache.put(MAP_DATA_URL, cacheResponse).catch(() => {})
    }
    return geojson
  } catch (error) {
    const cached = await cache?.match(MAP_DATA_URL).catch(() => null)
    if (cached) {
      return cached.json()
    }
    throw error
  }
}

function prepareMapData(geojson) {
  if (!Array.isArray(geojson.features)) {
    throw new Error("Map data is not a GeoJSON feature collection.")
  }

  const project = ([longitude, latitude]) => {
    const phi = Math.min(85.051129, Math.max(-85.051129, latitude)) * Math.PI / 180
    const y = Math.asinh(Math.tan(phi)) / Math.PI
    return [(longitude + 180) * MAP_WORLD_SIZE / 360, (1 - y) * MAP_WORLD_SIZE / 2]
  }

  const formatPoint = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`
  const graticule = []
  for (let longitude = -180; longitude <= 180; longitude += 30) {
    const [x] = project([longitude, 0])
    graticule.push(`M${x.toFixed(4)},0V${MAP_WORLD_SIZE}`)
  }
  for (let latitude = -60; latitude <= 60; latitude += 30) {
    const [, y] = project([0, latitude])
    graticule.push(`M0,${y.toFixed(4)}H${MAP_WORLD_SIZE}`)
  }

  const places = geojson.features.flatMap((feature) => {
    const geometry = feature.geometry
    if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) {
      return []
    }
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
    const path = polygons.flatMap((polygon) => polygon.map((ring) =>
      `M${ring.map(project).map(formatPoint).join("L")}Z`
    )).join("")
    const properties = feature.properties || {}
    return [{
      code: properties.ISO_A2_EH && properties.ISO_A2_EH !== "-99" ? properties.ISO_A2_EH : "",
      name: properties.NAME || properties.ADMIN,
      translations: { "zh-CN": properties.NAME_ZH, de: properties.NAME_DE, ru: properties.NAME_RU },
      path
    }]
  })

  return { graticule: graticule.join(""), places }
}

function drawWorldMap() {
  const svgNamespace = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(svgNamespace, "svg")
  svg.setAttribute("viewBox", `0 0 ${MAP_WORLD_SIZE} ${MAP_WORLD_SIZE}`)
  svg.setAttribute("class", "world-map")
  svg.setAttribute("role", "group")

  const addPath = (className, data) => {
    const path = document.createElementNS(svgNamespace, "path")
    path.setAttribute("class", className)
    path.setAttribute("d", data)
    svg.appendChild(path)
    return path
  }
  addPath("map-ocean", `M0,0H${MAP_WORLD_SIZE}V${MAP_WORLD_SIZE}H0Z`)
  addPath("map-graticule", state.mapData.graticule)
  state.mapData.places.forEach((place) => {
    const path = addPath("map-country", place.path)
    path.dataset.place = place.code
    const title = document.createElementNS(svgNamespace, "title")
    path.appendChild(title)
  })
  canvas.replaceChildren(byId("mapBasemap"), svg)
  applyMapZoom(svg)
}

async function loadMapBasemap(svg) {
  mapBasemapRequested = true
  try {
    const { Map: Basemap } = await import("https://unpkg.com/maplibre-gl@6.21.0/dist/maplibre-gl.mjs")
    const width = svg.clientWidth
    if (!width) {
      mapBasemapRequested = false
      return
    }
    const colors = getComputedStyle(canvas)
    mapBasemap = new Basemap({
      container: byId("mapBasemap"),
      interactive: false,
      attributionControl: false,
      renderWorldCopies: false,
      trackResize: false,
      minZoom: -2,
      maxZoom: MAX_BASEMAP_ZOOM,
      ...mapBasemapCamera(width),
      style: {
        version: 8,
        sources: { osm: { type: "vector", url: OSM_TILEJSON_URL } },
        layers: [
          { id: "land", type: "background", paint: { "background-color": colors.getPropertyValue("--land").trim() } },
          ...["ocean", "water_polygons"].map((layer) => ({
            id: layer, type: "fill", source: "osm", "source-layer": layer,
            paint: { "fill-color": colors.getPropertyValue("--sea").trim() }
          })),
          {
            id: "streets", type: "line", source: "osm", "source-layer": "streets", minzoom: 5,
            paint: { "line-color": "#8292a3", "line-opacity": 0.65, "line-width": 1 }
          }
        ]
      }
    })
    const showBasemap = ({ coord }) => {
      if (!coord) {
        return
      }
      canvas.classList.add("has-basemap")
      byId("mapBasemapCredit").hidden = false
      mapBasemap.off("sourcedata", showBasemap)
      applyMapZoom(svg)
    }
    mapBasemap.on("sourcedata", showBasemap)
  } catch {
    // The country map is available without the basemap.
  }
}

function mapBasemapCamera(width) {
  const longitude = state.mapCenterX * 360 / MAP_WORLD_SIZE - 180
  const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * state.mapCenterY / MAP_WORLD_SIZE))) * 180 / Math.PI
  return { center: [longitude, latitude], zoom: Math.log2(width * state.mapZoom / MAP_TILE_SIZE) }
}

function maxMapZoom(width) {
  return canvas.classList.contains("has-basemap")
    ? MAP_TILE_SIZE * 2 ** MAX_BASEMAP_ZOOM / width
    : MAX_OUTLINE_ZOOM
}

function moveMapView(zoom, from = null, to = from) {
  const svg = canvas.querySelector(".world-map")
  if (!svg?.clientWidth) {
    return false
  }
  const nextZoom = Math.min(maxMapZoom(svg.clientWidth), Math.max(MIN_MAP_ZOOM, zoom))
  const zoomChanged = nextZoom !== state.mapZoom
  if (!zoomChanged && (!from || (from.x === to.x && from.y === to.y))) {
    return false
  }
  if (from) {
    const bounds = svg.getBoundingClientRect()
    const centerX = bounds.left + bounds.width / 2
    const centerY = bounds.top + bounds.height / 2
    const unitsBefore = MAP_WORLD_SIZE / (svg.clientWidth * state.mapZoom)
    const unitsAfter = MAP_WORLD_SIZE / (svg.clientWidth * nextZoom)
    state.mapCenterX += (from.x - centerX) * unitsBefore - (to.x - centerX) * unitsAfter
    state.mapCenterY += (from.y - centerY) * unitsBefore - (to.y - centerY) * unitsAfter
  }
  state.mapZoom = nextZoom
  if (zoomChanged) {
    applyMapZoom(svg)
  } else {
    renderMapView(svg)
  }
  return true
}

function resetMapView() {
  state.mapZoom = MIN_MAP_ZOOM
  state.mapCenterX = MAP_WORLD_SIZE / 2
  state.mapCenterY = MAP_HOME_Y
  applyMapZoom()
}

function zoomMapWithWheel(event) {
  let delta = event.deltaY
  if (event.deltaMode === 1) {
    delta *= 16
  } else if (event.deltaMode === 2) {
    delta *= window.innerHeight
  }
  const zoomRate = event.deltaMode === 0 && Math.abs(event.deltaY) < MAP_TRACKPAD_DELTA_LIMIT
    ? MAP_TRACKPAD_ZOOM_RATE
    : MAP_WHEEL_ZOOM_RATE
  const gain = event.ctrlKey ? MAP_PINCH_ZOOM_GAIN : 1
  const nextZoom = state.mapZoom * Math.exp(-delta * zoomRate * gain)
  if (moveMapView(nextZoom, { x: event.clientX, y: event.clientY }) || (event.ctrlKey && state.mapData)) {
    event.preventDefault()
  }
}

function zoomMapWithTrackpadGesture(event) {
  const { type, scale, clientX, clientY } = event
  const trackpad = state.mapPointers.size === 0
  const starting = type === "gesturestart" && trackpad && state.mapData
  const previousScale = starting ? 1 : state.mapTrackpadScale
  if (previousScale === null) {
    return
  }
  event.preventDefault()
  if (type !== "gesturechange" || !trackpad) {
    state.mapTrackpadScale = type === "gestureend" ? null : previousScale
    return
  }
  state.mapTrackpadScale = scale
  const anchor = Number.isFinite(clientX) && Number.isFinite(clientY) ? { x: clientX, y: clientY } : null
  moveMapView(state.mapZoom * (scale / previousScale) ** MAP_PINCH_ZOOM_GAIN, anchor)
}

function useMapKeyboard(event) {
  const place = event.target.closest(".map-country.recorded")
  const pan = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key]
  if (place && (event.key === "Enter" || event.key === " ")) {
    selectMapCountry(place.dataset.place)
  } else if (pan) {
    moveMapView(state.mapZoom, { x: 0, y: 0 }, { x: pan[0], y: pan[1] })
  } else if (event.key === "+" || event.key === "=") {
    moveMapView(state.mapZoom * MAP_ZOOM_STEP)
  } else if (event.key === "-") {
    moveMapView(state.mapZoom / MAP_ZOOM_STEP)
  } else if (event.key === "Home") {
    resetMapView()
  } else {
    return
  }
  event.preventDefault()
}

function applyMapZoom(svg = canvas.querySelector(".world-map")) {
  const width = svg?.clientWidth
  const zoomLimit = svg ? maxMapZoom(width) : 0
  if (width) {
    state.mapZoom = Math.min(zoomLimit, state.mapZoom)
    renderMapView(svg)
  }
  canvas.classList.toggle("zoomed", state.mapZoom > MIN_MAP_ZOOM)
  byId("mapZoomOut").disabled = !svg || state.mapZoom <= MIN_MAP_ZOOM
  byId("mapZoomIn").disabled = !svg || state.mapZoom >= zoomLimit
  byId("mapResetView").disabled = !svg
}

function renderMapView(svg) {
  const width = MAP_WORLD_SIZE / state.mapZoom
  const height = width * svg.clientHeight / svg.clientWidth
  const halfHeight = Math.min(height, MAP_WORLD_SIZE) / 2
  state.mapCenterX = Math.min(MAP_WORLD_SIZE - width / 2, Math.max(width / 2, state.mapCenterX))
  state.mapCenterY = Math.min(MAP_WORLD_SIZE - halfHeight, Math.max(halfHeight, state.mapCenterY))
  svg.setAttribute("viewBox", `${state.mapCenterX - width / 2} ${state.mapCenterY - height / 2} ${width} ${height}`)
  if (mapBasemap) {
    const camera = mapBasemapCamera(svg.clientWidth)
    mapBasemap.resize().jumpTo(camera)
    canvas.classList.toggle("detailed", camera.zoom >= 8)
  } else if (!mapBasemapRequested) {
    loadMapBasemap(svg)
  }
}

function startMapGesture(event) {
  if (!state.mapData || event.button !== 0 || state.mapPointers.size >= 2) {
    return
  }
  state.mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  state.mapGestureMoved = state.mapPointers.size === 2
  state.mapGesture = mapGesturePosition()
  event.target.setPointerCapture(event.pointerId)
}

function moveMapGesture(event) {
  if (!state.mapPointers.has(event.pointerId)) {
    return
  }
  state.mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  const from = state.mapGesture
  const to = mapGesturePosition()
  if (!state.mapGestureMoved && Math.hypot(to.x - from.x, to.y - from.y) < 4) {
    return
  }
  state.mapGestureMoved = true
  state.mapGesture = to
  const scale = from.distance && to.distance ? to.distance / from.distance : 1
  moveMapView(state.mapZoom * scale, from, to)
}

function endMapGesture(event) {
  if (state.mapPointers.delete(event.pointerId)) {
    state.mapGesture = mapGesturePosition()
  }
}

function mapGesturePosition() {
  const [first, second] = state.mapPointers.values()
  return second ? {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y)
  } : first
}

function renderMap() {
  if (byId("mapPage").hidden) {
    return
  }
  const totals = buildPlaceVisits(state.stays)
  state.mapTotals = totals
  if (!totals.has(state.mapCountry) && !PLACE_NAMES.has(state.mapCountry)
    && !state.mapData?.places.some((place) => place.code === state.mapCountry)) {
    state.mapCountry = ""
  }
  const visits = [...totals.values()]
  const visitedCount = visits.filter((item) => item.days > 0).length
  const upcomingCount = visits.filter((item) => item.upcoming.length).length
  const maxDays = Math.max(0, ...visits.map((item) => item.days))
  const totalDays = visits.reduce((sum, item) => sum + item.days, 0)
  byId("mapSummary").textContent = t("{visited} visited, {upcoming} with upcoming stays, {days} spent through today.", {
    visited: count(visitedCount, "place"), upcoming: formatNumber(upcomingCount), days: count(totalDays, "day")
  })

  const countries = new Map()
  for (const place of state.mapData?.places || []) {
    if (place.code) countries.set(place.code, mapPlaceLabel(place))
  }
  if (PLACE_NAMES.has(state.mapCountry)) countries.set(state.mapCountry, countryName(PLACE_NAMES.get(state.mapCountry)))
  for (const [key, item] of totals) countries.set(key, countryName(item.country))
  const select = byId("mapCountrySelect")
  select.replaceChildren(new Option(t("Explore the map"), ""))
  const recorded = document.createElement("optgroup")
  recorded.label = t("Your stays")
  const other = document.createElement("optgroup")
  other.label = t("Other countries and territories")
  for (const [key, name] of [...countries].sort((a, b) => compareNames(a[1], b[1]))) {
    const item = totals.get(key)
    if (!item) {
      other.append(new Option(name, key))
      continue
    }
    const detail = []
    if (item.days) detail.push(count(item.days, "day"))
    if (item.upcoming.length) detail.push(t("{total} planned", { total: item.upcoming.length }))
    recorded.append(new Option(`${name} (${detail.join(", ")})`, key))
  }
  if (recorded.childElementCount) select.append(recorded)
  if (other.childElementCount) select.append(other)
  byId("mapLegendLabel").textContent = maxDays > 1 ? t("1 to {days}", { days: count(maxDays, "day") })
    : maxDays ? count(1, "day") : t("No days spent yet")
  byId("mapLegendScale").classList.toggle("single", maxDays <= 1)
  if (state.mapData) {
    canvas.querySelector(".world-map").setAttribute("aria-label",
      t("World map of visited, unvisited, and upcoming travel places. Hover on a country for stay details or choose one from the menu."))
    canvas.querySelectorAll(".map-country").forEach((shape, index) => {
      const item = totals.get(shape.dataset.place)
      shape.classList.toggle("upcoming", Boolean(item?.upcoming.length) && !item.days)
      shape.classList.toggle("recorded", Boolean(item))
      shape.style.removeProperty("--map-color")
      shape.removeAttribute("tabindex")
      shape.removeAttribute("role")
      shape.removeAttribute("aria-label")
      shape.querySelector("title").textContent = mapPlaceLabel(state.mapData.places[index])
      if (item?.days) {
        const fraction = maxDays > 1 ? (item.days - 1) / (maxDays - 1) : 0
        const color = [46, 103, 240].map((value, index) => Math.round(value + ([18, 188, 148][index] - value) * fraction))
        shape.style.setProperty("--map-color", `rgb(${color.join(", ")})`)
      } else if (item?.upcoming.length) {
        shape.style.setProperty("--map-color", "#f0b84b")
      }
      if (item) {
        shape.setAttribute("tabindex", "0")
        shape.setAttribute("role", "button")
        const details = [countryName(item.country)]
        if (item.days) details.push(t("{days} spent", { days: count(item.days, "day") }))
        if (item.upcoming.length) details.push(t("{total} upcoming", { total: item.upcoming.length }))
        const label = details.join(", ")
        shape.setAttribute("aria-label", label)
        shape.querySelector("title").textContent = label
      }
    })
    const mapped = new Set(state.mapData.places.map((place) => place.code))
    const missing = [...countries].filter(([key]) => !mapped.has(key)).map(([, name]) => name)
    byId("mapMessage").textContent = !totals.size && !missing.length
      ? t("No stays yet. Add a stay on the Dashboard to highlight visited or upcoming places.")
      : missing.length ? t("Places without a map boundary: {places}. Choose one above to see its stays.", { places: missing.join(", ") }) : ""
  }
  selectMapCountry(state.mapCountry)
}

function mapPlaceLabel(place) {
  return PLACE_NAMES.has(place.code) ? countryName(PLACE_NAMES.get(place.code))
    : place.translations[language] || place.name || t("Unknown place")
}

function selectMapCountry(key) {
  state.mapCountry = key
  byId("mapCountrySelect").value = key
  canvas.querySelectorAll(".map-country").forEach((shape) => {
    shape.classList.toggle("selected", Boolean(key) && shape.dataset.place === key)
  })
  renderMapDetails(key)
}

function focusMapCountry() {
  const svg = canvas.querySelector(".world-map")
  if (!svg?.clientWidth) return
  const boxes = [...svg.querySelectorAll(".map-country.selected")].map((path) => path.getBBox())
  if (!boxes.length) {
    resetMapView()
    return
  }
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  const aspect = svg.clientWidth / svg.clientHeight
  const extent = Math.max(right - left, (bottom - top) * aspect)
  state.mapCenterX = (left + right) / 2
  state.mapCenterY = (top + bottom) / 2
  state.mapZoom = Math.max(MIN_MAP_ZOOM, 0.6 * MAP_WORLD_SIZE / extent)
  applyMapZoom(svg)
}

function renderMapDetails(key) {
  const item = state.mapTotals.get(key)
  const place = key ? state.mapData?.places.find((mapPlace) => mapPlace.code === key) : undefined
  const country = item?.country || PLACE_NAMES.get(key) || (place && mapPlaceLabel(place))
  byId("mapCountryTitle").textContent = country ? countryLabel(country) : t("Explore the map")
  byId("mapYearBreakdown").hidden = true
  byId("mapYearList").replaceChildren()
  byId("mapStayList").replaceChildren()

  if (!country) {
    byId("mapCountryDetail").textContent = t("Hover over a country or choose one above to see past and upcoming stays.")
    return
  }

  if (!item) {
    byId("mapCountryDetail").textContent = t("Not visited yet. No past, current, or upcoming stays are recorded.")
    return
  }

  const { currentCount } = item
  const visitCount = item.visits.length
  renderVisitHistory(item, byId("mapYearList"), byId("mapStayList"))
  byId("mapYearBreakdown").hidden = !visitCount
  const details = [item.days
    ? t("{days} across {visits}.", { days: count(item.days, "day"), visits: count(visitCount, "visit") })
    : t("Not visited yet.")]
  if (currentCount) details.push(t("Current stays: {total}.", { total: currentCount }))
  if (item.upcoming.length) details.push(t("Upcoming stays: {total}.", { total: item.upcoming.length }))
  byId("mapCountryDetail").textContent = details.join(" ")
}

export function renderVisitHistory(item, years, list, onEdit) {
  const today = todayIso()
  const yearTotals = buildYearTotals(item.visits.map((stay) => ({
    ...stay, endDate: !stay.endDate || stay.endDate > today ? today : stay.endDate
  })))
  for (const { label, days } of yearTotals) {
    const row = element("li")
    row.append(element("span", "", label), element("span", "", count(days, "day")))
    years.append(row)
  }
  const stays = [
    ...item.visits.map((stay) => ({ stay, status: getStayStatus(stay) })),
    ...item.upcoming.map((stay) => ({ stay, status: "upcoming" }))
  ].sort((a, b) => {
    const rank = { current: 0, upcoming: 1, past: 2 }
    if (rank[a.status] !== rank[b.status]) {
      return rank[a.status] - rank[b.status]
    }
    return a.status === "upcoming"
      ? compareDates(a.stay.startDate, b.stay.startDate)
      : compareDates(b.stay.startDate, a.stay.startDate)
  })
  stays.forEach(({ stay, status }) => {
    const row = renderMapStay(stay, status)
    if (onEdit) {
      const edit = element("button", "text-link", t("Edit"))
      edit.setAttribute("aria-label", t("Edit {name} stay from {date}", { name: countryName(item.country), date: formatDate(stay.startDate) }))
      edit.addEventListener("click", () => onEdit(stay))
      row.querySelector(".map-stay-header").append(edit)
    }
    list.append(row)
  })
}

function renderMapStay(stay, status) {
  const article = document.createElement("article")
  article.className = "map-stay"

  const header = document.createElement("div")
  header.className = "map-stay-header"

  const label = document.createElement("span")
  label.className = `status-pill status-${status}`
  label.textContent = status === "past" ? t("Previous visit") : status === "current" ? t("Current stay") : t("Upcoming")

  const dates = document.createElement("span")
  dates.className = "map-stay-dates"
  dates.textContent = formatDateRange(stay, status === "upcoming" ? t("No end date") : t("Ongoing"))
  header.append(label, dates)
  article.appendChild(header)

  const detail = document.createElement("p")
  detail.className = "map-stay-detail"
  const today = todayIso()
  const days = status === "upcoming"
    ? daysForStay(stay)
    : daysForStay({
      ...stay,
      endDate: !stay.endDate || compareDates(stay.endDate, today) > 0 ? today : stay.endDate
    })
  detail.textContent = days ? count(days, "day") : t("Dates only")
  article.appendChild(detail)

  if (stay.notes) {
    const notes = document.createElement("p")
    notes.className = "map-stay-notes"
    notes.textContent = stay.notes
    article.appendChild(notes)
  }

  return article
}
