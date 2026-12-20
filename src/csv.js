import { isIsoDate } from "./dates.js"
import { count, formatNumber, t } from "./i18n.js"
import { canonicalPlaceName, normalizeText } from "./places.js"
import { buildOverlapWarningMessage, findOverlapWarnings, validateRecord } from "./stays.js"

export async function importCsv(text, stays, confirm, save) {
  const { records, errors } = parseImportRows(text)
  if (!records.length) {
    return errors.length ? t("No rows imported. {error}", { error: errors[0] }) : t("No valid rows found.")
  }

  const keys = new Set(stays.map(recordKey))
  const candidates = [...stays]
  const batch = []
  const overlaps = []
  const now = new Date().toISOString()
  for (const record of records) {
    const key = recordKey(record)
    if (keys.has(key)) continue
    keys.add(key)
    overlaps.push(...findOverlapWarnings(record, null, candidates))
    candidates.push(record)
    batch.push({ ...record, createdAt: now, updatedAt: now })
  }

  if (overlaps.length && !confirm(buildOverlapWarningMessage(
    overlaps,
    t("Imported stays overlap a stay by more than one day, so totals may double count days."),
    t("Import anyway?")
  ))) return t("Import canceled.")

  if (batch.length) await save(batch)
  const skipped = errors.length + records.length - batch.length
  const rows = count(batch.length, "row")
  return skipped ? t("Imported {rows}, skipped {skipped}.", { rows, skipped: formatNumber(skipped) })
    : t("Imported {rows}.", { rows })
}

export function exportCsv(stays) {
  const rows = stays.map(({ country, startDate, endDate, notes }) =>
    [country, startDate, endDate || "", notes || ""])
  return toCsv([["country", "start_date", "end_date", "notes"], ...rows])
}

function recordKey(record) {
  return JSON.stringify([
    record.country.toLowerCase(),
    record.startDate,
    record.endDate || "",
    (record.notes || "").toLowerCase()
  ])
}

function parseImportRows(text) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""))
  const result = {
    records: [],
    errors: []
  }

  if (!rows.length) {
    return result
  }

  const firstRow = rows[0].map((cell) => normalizeHeader(cell))
  const hasHeader = !normalizeImportedDate(rows[0][1]) && firstRow.some((cell) => ["country", "startdate", "startday", "start", "enddate", "end", "notes", "note"].includes(cell))
  const indexes = hasHeader
    ? {
        country: findHeaderIndex(firstRow, ["country", "name"]),
        startDate: findHeaderIndex(firstRow, ["startdate", "startday", "start"]),
        endDate: findHeaderIndex(firstRow, ["enddate", "end"]),
        notes: findHeaderIndex(firstRow, ["notes", "note"])
      }
    : {
        country: 0,
        startDate: 1,
        endDate: 2,
        notes: 3
      }

  if (indexes.country < 0 || indexes.startDate < 0) {
    result.errors.push(t("CSV needs country and start_date columns."))
    return result
  }

  const dataRows = hasHeader ? rows.slice(1) : rows

  dataRows.forEach((row, index) => {
    if (row.every((cell) => !normalizeText(cell))) {
      return
    }

    const rowNumber = index + (hasHeader ? 2 : 1)
    const country = canonicalPlaceName(normalizeText(row[indexes.country] || ""))
    const startDate = normalizeImportedDate(row[indexes.startDate] || "")
    const rawEnd = normalizeText(row[indexes.endDate])
    const endDate = normalizeImportedDate(rawEnd) || rawEnd
    const notes = indexes.notes >= 0 ? normalizeText(row[indexes.notes] || "") : ""

    const record = { country, startDate, endDate, notes }
    const error = validateRecord(record)
    if (error) {
      result.errors.push(t("Row {number}: {error}", { number: rowNumber, error }))
      return
    }

    result.records.push(record)
  })

  return result
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ""
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    const next = text[i + 1]

    if (char === "\"") {
      if (inQuotes && next === "\"") {
        field += "\""
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === "," && !inQuotes) {
      row.push(field)
      field = ""
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        i += 1
      }
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else {
      field += char
    }
  }

  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

function toCsv(rows) {
  return rows
    .map((row) => row.map(escapeCsvField).join(","))
    .join("\r\n")
}

function escapeCsvField(value) {
  const text = String(value ?? "")
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`
  }
  return text
}

function findHeaderIndex(headers, names) {
  return headers.findIndex((header) => names.includes(header))
}

function normalizeHeader(value) {
  return normalizeText(value).toLowerCase().replace(/[^a-z0-9]/g, "")
}

function normalizeImportedDate(value) {
  const text = normalizeText(value)
  if (!text) {
    return ""
  }

  if (isIsoDate(text)) {
    return text
  }

  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (slash) {
    return buildIsoDate(Number(slash[3]), Number(slash[1]), Number(slash[2]))
  }

  const dot = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (dot) {
    return buildIsoDate(Number(dot[3]), Number(dot[2]), Number(dot[1]))
  }

  return ""
}

function buildIsoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day))
  const valid = date.getUTCFullYear() === year
    && date.getUTCMonth() + 1 === month
    && date.getUTCDate() === day

  if (!valid) {
    return ""
  }

  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0")
  ].join("-")
}
