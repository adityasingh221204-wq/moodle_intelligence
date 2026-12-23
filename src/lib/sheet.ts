/* Made By Aditya Singh */
/* Read an uploaded timetable sheet: .csv (or .tsv) and .xlsx.

   CSV is parsed here with no dependency. The Excel reader (SheetJS, free and
   open source) is loaded only when a student picks an .xlsx file, so the main
   bundle stays the same size. Everything happens in the browser: the file is
   never sent to the server.

   Workbooks often hold several sheets: a room list, one sheet per class
   (SY-A, TY-A …) and a subject/credits table. We score every sheet and pick
   the timetable sheet automatically; the upload card also lets the student
   pick another sheet. */

import { applyFaculty, applySubjects, extractFacultyMap, extractSubjectMap, parseTimetableRows, timetableSheetScore } from './timetable'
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

/** One sheet of a workbook as rows of strings. */
export interface WorkbookSheet {
  name: string
  rows: string[][]
}

function sheetRows(XLSX: typeof import('xlsx'), sheet: import('xlsx').WorkSheet): string[][] {
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true }) as unknown[][]
  return raw.map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : []))
}

/** Read every sheet of an .xlsx workbook into rows of strings. */
export async function readXlsxSheets(buffer: ArrayBuffer): Promise<WorkbookSheet[]> {
  const XLSX = await import('xlsx')
  const book = XLSX.read(new Uint8Array(buffer), { type: 'array' })
  const sheets: WorkbookSheet[] = []
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name]
    sheets.push({ name, rows: sheet ? sheetRows(XLSX, sheet) : [] })
  }
  return sheets
}

/** Read one sheet (default: the first) of an .xlsx workbook into rows of strings. */
export async function parseXlsx(buffer: ArrayBuffer, sheetName?: string): Promise<string[][]> {
  const sheets = await readXlsxSheets(buffer)
  if (sheets.length === 0) return []
  const picked = (sheetName ? sheets.find((sheet) => sheet.name === sheetName) : undefined) ?? sheets[0]
  return picked.rows
}

export type SheetRead = ParseResult & {
  fileName: string
  /** Sheet names in the workbook (xlsx only). */
  sheets?: string[]
  /** The sheet that was read (xlsx only). */
  sheetName?: string
}

/** What the app shows after a file pick: rows read, or the exact problems found. */
export interface TimetableUploadResult {
  fileName: string
  ok: boolean
  errors: string[]
  warnings: string[]
  count: number
  /** Sheet names in the workbook (xlsx only), so the student can switch sheets. */
  sheets?: string[]
  /** The sheet that was read (xlsx only). */
  sheetName?: string
}

/** Pick the sheet that looks most like a timetable. Falls back to the first sheet. */
export function pickTimetableSheet(sheets: WorkbookSheet[], requested?: string): WorkbookSheet | null {
  if (sheets.length === 0) return null
  if (requested) {
    const named = sheets.find((sheet) => sheet.name === requested)
    if (named) return named
  }
  // Default: the best class timetable grid; on a tie the first non-empty sheet.
  const hasContent = (sheet: WorkbookSheet) => sheet.rows.some((row) => row.some((cell) => String(cell ?? '').trim().length > 0))
  let best: WorkbookSheet = sheets.find(hasContent) ?? sheets[0]
  let bestScore = 0
  for (const sheet of sheets) {
    const score = timetableSheetScore(sheet.rows)
    if (score > bestScore) {
      best = sheet
      bestScore = score
    }
  }
  return best
}

/** Read a picked file and parse the timetable from it. Never throws. */
export async function readTimetableFile(file: SheetFile, options: { sheetName?: string } = {}): Promise<SheetRead> {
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
  let sheets: string[] | undefined
  let sheetName: string | undefined
  let faculty: Record<string, string> = {}
  let subjectMap: Record<string, string> = {}
  try {
    const buffer = await file.arrayBuffer()
    if (ext === 'xlsx') {
      const all = await readXlsxSheets(buffer)
      sheets = all.map((sheet) => sheet.name)
      // Faculty and subject names can sit in the picked sheet's Subject/Faculty
      // table or on another sheet of the master workbook. Collect from every sheet.
      for (const sheet of all) {
        Object.assign(faculty, extractFacultyMap(sheet.rows))
        Object.assign(subjectMap, extractSubjectMap(sheet.rows))
      }
      const picked = pickTimetableSheet(all, options.sheetName)
      sheetName = picked?.name
      rows = picked?.rows ?? []
    } else {
      rows = parseCsv(new TextDecoder('utf-8').decode(buffer))
      faculty = extractFacultyMap(rows)
      subjectMap = extractSubjectMap(rows)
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
  const parsed = parseTimetableRows(rows)
  const result = parsed.ok
    ? {
        ...parsed,
        // Subject names apply to period-grid sheets (class and teacher sheets).
        // The old odd-sem block grid keeps its printed codes.
        classes: applyFaculty(parsed.format === 'period-grid' ? applySubjects(parsed.classes, subjectMap) : parsed.classes, faculty),
      }
    : parsed
  if (sheets && sheets.length > 1) {
    if (!result.ok) {
      // Give the sheet list back so the student can try another sheet.
      const note = `Tried sheet “${sheetName}”. Pick another sheet if your class is on a different one.`
      return {
        ...result,
        fileName,
        sheets,
        sheetName,
        errors: [...result.errors.slice(0, 8), note],
      }
    }
    return { ...result, fileName, sheets, sheetName }
  }
  return { ...result, fileName, sheetName }
}
