const assert = require("node:assert/strict")
const { test, before } = require("node:test")

let stays
before(async () => { stays = await import("../src/stays.js") })

const today = "2024-03-01"
const visit = (country, startDate, endDate = "") => ({ country, startDate, endDate })

test("year and area totals count a shared transfer day once", () => {
  const records = [
    visit("Germany", "2023-12-31", "2024-02-29"),
    visit("France", "2024-02-29", "2024-03-01")
  ]
  assert.deepEqual(stays.buildYearTotals(records, today), [
    { label: "2024", days: 61 }, { label: "2023", days: 1 }
  ])
  assert.equal(stays.coveredDays(records, today), 62)
  assert.deepEqual(stays.buildCountryTotals(records, today).map((item) => item.days), [61, 2])
  assert.deepEqual(stays.buildAreaTotals(records, today).map((item) => item.days), [62, 62, 0])
  assert.deepEqual(stays.findOverlapWarnings(records[0], null, [records[1]]), [])
})

test("ongoing stays stop at today and future open stays still appear in the year filter", () => {
  const current = visit("Japan", "2024-02-29")
  const future = visit("Taiwan", "2025-01-02")
  assert.equal(stays.daysForStay(current, today), 2)
  assert.deepEqual(stays.getAvailableYears([current, future], today), ["2025", "2024"])
  assert.equal(stays.clipStayToYear(current, "2025", today), null)
  assert.equal(stays.daysForStay(stays.clipStayToYear(future, "2025", today), today), 0)
  assert.deepEqual(stays.buildYearTotals([current, future], today), [{ label: "2024", days: 2 }])
})

test("current year rankings count elapsed days and merge overlapping visits", () => {
  const next = visit("Japan", "2024-04-01")
  const stats = stays.buildStats([
    visit("France", "2023-12-29", "2024-01-03"),
    visit("France", "2024-01-02", "2024-01-04"),
    visit("Germany", "2024-02-29", "2024-03-09"),
    visit("Canada", "2024-05-01"), next
  ], today)
  assert.deepEqual(stats.topCountries, [{ label: "France", days: 4 }, { label: "Germany", days: 2 }])
  assert.deepEqual(stats.currentCountries, ["Germany"])
  assert.equal(stats.nextStay, next)
  assert.equal(stats.upcomingCount, 2)
})

test("the country list includes unvisited places and groups aliases without changing saved stays", () => {
  const current = visit("Macau", "2024-02-29", "2024-03-10")
  const past = visit("macao", "2023-12-31", "2024-01-03")
  const next = visit("Macao", "2024-04-01")
  const list = stays.buildCountryList([current, visit("Macao", "2025-01-01"), next, past], today)
  assert.equal(list.length, 250)
  assert.equal(new Set(list.map((item) => item.code)).size, 250)
  const item = list.find((item) => item.country === "Macao")
  assert.deepEqual(item.visits, [current, past])
  assert.equal(item.upcoming[0], next)
  assert.equal(item.days, 6)
  assert.equal(item.currentCount, 1)
  assert.equal(item.longest, 4)
  assert.equal(item.first, "2023-12-31")
  assert.equal(item.last, today)
  assert.equal(current.endDate, "2024-03-10")
  assert.equal(list.find((entry) => entry.country === "Japan").days, 0)
})

test("upcoming includes return trips while first visits count only from arrival", () => {
  const list = stays.buildCountryList([
    visit("Italy", "2024-01-01", "2024-01-05"), visit("ITALY", "2024-03-05"),
    visit("France", today), visit("Japan", "2024-03-02", "2024-03-20")
  ], today)
  const names = (status, sort = "recent", search = "") =>
    stays.filterCountries(list, { status, sort, search }).map((item) => item.country)
  assert.deepEqual(names("upcoming", "country"), ["Italy", "Japan"])
  assert.deepEqual(names("visited"), ["France", "Italy"])
  assert.deepEqual(names("visited", "days"), ["Italy", "France"])
  assert.deepEqual(names("unvisited", "country", "JAPAN"), [])
  assert.deepEqual(names("unvisited", "country", " taiw "), ["Taiwan"])
  assert.equal(list.find((item) => item.country === "Japan").days, 0)
})

test("the map and list retain custom places and count shared dates per stay", () => {
  const records = [visit("My place", "2024-02-28", "2024-02-29"), visit("My Place", "2024-02-29")]
  const totals = stays.buildPlaceVisits(records, today)
  assert.equal(totals.size, 1)
  assert.equal(totals.get("my place").days, 4)
  const list = stays.buildCountryList(records, today)
  assert.equal(list.filter((item) => item.code && item.visits.length).length, 0)
  assert.deepEqual(list.find((item) => !item.code), totals.get("my place"))
})

test("a nested stay does not shorten coverage when finding date gaps", () => {
  const first = visit("Italy", "2024-01-01", "2024-01-20")
  const next = visit("France", "2024-01-23")
  assert.deepEqual(stays.findDateGaps([next, first, visit("Spain", "2024-01-05", "2024-01-07")]), [{
    previous: first, next, startDate: "2024-01-21", endDate: "2024-01-22", days: 2
  }])
})

const dayTrip = (country, date) => visit(country, date, date)

test("consecutive day trips split one stay at both transfer dates", () => {
  const stay = visit("Place A", "2000-06-01", "2000-06-05")
  const first = dayTrip("Place B", "2000-06-02")
  const second = dayTrip("Place C", "2000-06-03")
  const splits = stays.findDayTripSplits([second, stay, first], today)
  assert.equal(splits.size, 1)
  assert.deepEqual(splits.get(stay), [
    { startDate: "2000-06-01", endDate: "2000-06-02" },
    { startDate: "2000-06-02", endDate: "2000-06-03" },
    { startDate: "2000-06-03", endDate: "2000-06-05" }
  ])
  const parts = splits.get(stay).map((dates) => ({ ...stay, ...dates }))
  const records = [second, ...parts, first]
  assert.equal(stays.findDayTripSplits(records, today).size, 0)
  assert.equal(stays.buildCountryTotals(records, today)[0].days, 5)
  const place = stays.buildPlaceVisits(records, today).get("place a")
  assert.deepEqual(place.visits, parts)
  assert.equal(place.longest, 3)
  assert.equal(place.days, 5)
  const rows = stays.filterStays(records, { sort: "oldest", status: "all", search: "" }, today)
  assert.deepEqual(rows, [parts[0], first, parts[1], second, parts[2]])
})

test("a year boundary on a day trip counts once in each country", () => {
  const records = [
    visit("Place A", "2023-12-29", "2023-12-31"), dayTrip("Place B", "2023-12-31"),
    visit("Place A", "2023-12-31", "2024-01-02")
  ]
  const inYear = records.map((stay) => stays.clipStayToYear(stay, "2023", today))
  assert.deepEqual(stays.buildCountryTotals(inYear, today).map((item) => item.days), [3, 1])
})

test("only distinct interior dates in other countries split a stay", () => {
  const stay = visit("Macao", "2024-02-25", "2024-03-01")
  const records = [
    stay, dayTrip("China", "2024-02-25"), dayTrip("China", "2024-03-01"),
    dayTrip("MACAU", "2024-02-26"), visit("Japan", "2024-02-27", "2024-02-28"),
    dayTrip("China", "2024-02-29"), dayTrip("Japan", "2024-02-29")
  ]
  const splits = stays.findDayTripSplits(records, today)
  assert.equal(splits.size, 1)
  assert.deepEqual(splits.get(stay), [
    { startDate: "2024-02-25", endDate: "2024-02-29" },
    { startDate: "2024-02-29", endDate: "2024-03-01" }
  ])
})

test("an open stay keeps its open end and ignores future day trips", () => {
  const stay = visit("Place A", "2023-12-29")
  const records = [stay, dayTrip("Place B", "2023-12-31"), dayTrip("Place C", "2024-03-05")]
  assert.deepEqual(stays.findDayTripSplits(records, today).get(stay), [
    { startDate: "2023-12-29", endDate: "2023-12-31" },
    { startDate: "2023-12-31", endDate: "" }
  ])
})

test("duration sorting uses only the selected year and keeps full dates for editing", () => {
  const long = visit("Spain", "2023-11-03", "2024-01-01")
  const short = visit("France", "2024-01-02", "2024-01-03")
  const result = stays.filterStays([long, short], { year: "2024", sort: "days", status: "all", search: "" }, today)
  assert.deepEqual(result, [short, long])
  assert.equal(result[1].startDate, "2023-11-03")
})
