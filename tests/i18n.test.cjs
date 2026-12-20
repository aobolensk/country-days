const assert = require("node:assert/strict")
const { test, before, afterEach } = require("node:test")

let i18n
before(async () => { i18n = await import("../src/i18n.js") })
afterEach(() => i18n.setLanguage("en"))

test("translations keep the same messages and placeholders", async () => {
  const catalogs = await Promise.all(["de", "ru", "zh"].map((name) => import(`../src/locales/${name}.js`)))
  const keys = Object.keys(catalogs[0].messages).sort()
  const placeholders = (text) => (text.match(/\{\w+\}/g) || []).sort()
  for (const { messages } of catalogs) {
    assert.deepEqual(Object.keys(messages).sort(), keys)
    for (const key of keys) {
      assert.ok(messages[key].trim(), key)
      assert.deepEqual(placeholders(messages[key]), placeholders(key), key)
    }
  }
})

test("switching updates dates, plural forms and messages in place", async () => {
  const { formatMonthLabel } = await import("../src/dates.js")
  const { setLanguage, count, t } = i18n
  setLanguage("de")
  assert.equal(formatMonthLabel("2025-01"), "Januar 2025")
  assert.equal(t("{stays} recorded", { stays: count(2, "stay") }), "2 Aufenthalte erfasst")
  setLanguage("ru")
  assert.deepEqual([1, 2, 11, 21].map((n) => count(n, "day")), ["1 день", "2 дня", "11 дней", "21 день"])
  setLanguage("zh-CN")
  assert.equal(count(3, "day"), "3天")
  assert.equal(t("Settings"), "设置")
  setLanguage("unknown")
  assert.equal(t("Settings"), "Settings")
  assert.equal(count(2, "country"), "2 countries")
  assert.equal(formatMonthLabel("2025-01"), "January 2025")
})

test("translated country names round trip without changing stored or custom names", async () => {
  const { PLACES, countryName, parseCountryName } = await import("../src/places.js")
  for (const language of ["en", "de", "ru", "zh-CN"]) {
    i18n.setLanguage(language)
    for (const name of PLACES) assert.equal(parseCountryName(countryName(name)), name)
    assert.equal(parseCountryName("My place"), "My place")
    assert.equal(countryName("Settings"), "Settings")
  }
})

test("localized search and sort keep the country identity used for CSV and travel areas", async () => {
  const { buildAreaTotals, buildCountryList, filterCountries, filterStays } = await import("../src/stays.js")
  const { exportCsv } = await import("../src/csv.js")
  const { parseCountryName } = await import("../src/places.js")
  i18n.setLanguage("de")
  const germany = { country: parseCountryName("deutschland"), startDate: "2024-01-01", endDate: "2024-01-03" }
  const records = [{ ...germany, country: "Austria" }, germany]
  const filters = { status: "all", search: "deut", sort: "country" }
  assert.deepEqual(filterStays(records, filters), [germany])
  assert.deepEqual(filterCountries(buildCountryList(records), filters).map((item) => item.code), ["DE"])
  assert.equal(filterStays(records, { ...filters, search: "" })[0], germany)
  assert.equal(buildAreaTotals([germany])[0].days, 3)
  assert.match(exportCsv([germany]), /Germany,2024-01-01,2024-01-03/)
})
