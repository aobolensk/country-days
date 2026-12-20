import * as de from "./locales/de.js"
import * as ru from "./locales/ru.js"
import * as zh from "./locales/zh.js"

const en = {
  messages: {},
  units: {
    day: { one: "day", other: "days" },
    stay: { one: "stay", other: "stays" },
    visit: { one: "visit", other: "visits" },
    country: { one: "country", other: "countries" },
    place: { one: "place", other: "places" },
    row: { one: "row", other: "rows" }
  }
}
const languages = { en, "zh-CN": zh, ru, de }

export let language, locale, formatNumber, compareNames, regions, dateFormat, monthFormat
let plurals

export function setLanguage(value) {
  language = Object.hasOwn(languages, value) ? value : "en"
  locale = language === "en" ? "en-GB" : language
  plurals = new Intl.PluralRules(locale)
  formatNumber = new Intl.NumberFormat(locale).format
  compareNames = new Intl.Collator(locale).compare
  regions = new Intl.DisplayNames(locale, { type: "region", fallback: "none" })
  dateFormat = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  monthFormat = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" })
}

setLanguage("en")

export function t(message, values) {
  const { messages } = languages[language]
  const text = Object.hasOwn(messages, message) ? messages[message] : message
  return values ? text.replace(/\{(\w+)\}/g, (_, key) => values[key]) : text
}

export function count(value, unit) {
  const forms = languages[language].units[unit]
  const noun = forms[plurals.select(value)] || forms.other
  return formatNumber(value) + (language === "zh-CN" ? "" : " ") + noun
}

export function statusLabel(status) {
  return t(status[0].toUpperCase() + status.slice(1))
}
