/* Read an uploaded timetable sheet: .csv (or .tsv) and .xlsx.

   CSV is parsed here with no dependency. The Excel reader (SheetJS, free and
   open source) is loaded only when a student picks an .xlsx file, so the main
   bundle stays the same size. Everything happens in the browser: the file is
   never sent to the server. */

import { parseTimetableRows } from './timetable'
import type { ParseResult } from './timetable'

export interface SheetFile {
  name: string
  arrayBuffer(): Promise<ArrayBuffer>
}

/** Split CSV text into rows. Handles quotes, "doubled" quotes, CRLF and ; or tab delimiters. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '')
  const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) ?? ''
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (const char of firstLine) {
    if (char === '"') quoted = !quoted
    else if (!quoted && char in counts) counts[char] += 1
  }
  const delimiter = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        cell += char
      }
      continue
    }
    if (char === '"' && cell === '') {
      inQuotes = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** Read the first sheet of an .xlsx workbook into rows of strings. */
export async function parseXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const XLSX = await import('xlsx')
  const book = XLSX.read(new Uint8Array(buffer), { type: 'array' })
  const sheetName = book.SheetNames[0]
  if (!sheetName) return []
  const sheet = book.Sheets[sheetName]
  if (!sheet) return []
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true }) as unknown[][]
  return raw.map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : []))
}

export type SheetRead = ParseResult & { fileName: string }

/** What the app shows after a file pick: rows read, or the exact problems found. */
export interface TimetableUploadResult {
  fileName: string
  ok: boolean
  errors: string[]
  warnings: string[]
  count: number
}

/** Read a picked file and parse the timetable from it. Never throws. */
export async function readTimetableFile(file: SheetFile): Promise<SheetRead> {
  const fileName = file.name
  const ext = fileName.toLowerCase().split('.').pop() ?? ''
  if (ext !== 'csv' && ext !== 'tsv' && ext !== 'txt' && ext !== 'xlsx') {
    return {
      ok: false,
      fileName,
      errors: [`"${fileName}" is not a .csv or .xlsx file. Save your sheet as .csv or .xlsx and try again.`],
    }
  }
  let rows: string[][]
  try {
    const buffer = await file.arrayBuffer()
    if (ext === 'xlsx') {
      rows = await parseXlsx(buffer)
    } else {
      rows = parseCsv(new TextDecoder('utf-8').decode(buffer))
    }
  } catch {
    return {
      ok: false,
      fileName,
      errors: [
        ext === 'xlsx'
          ? `"${fileName}" could not be opened as an Excel sheet. Check that it is a real .xlsx file and is not password-protected.`
          : `"${fileName}" could not be read as text. Save it again as a CSV file and try again.`,
      ],
    }
  }
  const result = parseTimetableRows(rows)
  return { ...result, fileName }
}
