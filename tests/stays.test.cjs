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

test("a nested stay does not shorten coverage when finding date gaps", () => {
  const first = visit("Italy", "2024-01-01", "2024-01-20")
  const next = visit("France", "2024-01-23")
  assert.deepEqual(stays.findDateGaps([next, first, visit("Spain", "2024-01-05", "2024-01-07")]), [{
    previous: first, next, startDate: "2024-01-21", endDate: "2024-01-22", days: 2
  }])
})

test("duration sorting uses only the selected year and keeps full dates for editing", () => {
  const long = visit("Spain", "2023-11-03", "2024-01-01")
  const short = visit("France", "2024-01-02", "2024-01-03")
  const result = stays.filterStays([long, short], { year: "2024", sort: "days", status: "all", search: "" }, today)
  assert.deepEqual(result, [short, long])
  assert.equal(result[1].startDate, "2023-11-03")
})
