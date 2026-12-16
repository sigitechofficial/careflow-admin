import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/**
 * Dates and times on screen follow Settings › General › Time zone & formats.
 * Every screen formats through the organisation formatters in
 * `@/shared/lib/organisation-display-format.store` (formatOrganisationDay / Date / DateTime / Time)
 * or the `useOrganisationDisplayFormat()` hook, and every date or time box is DateInput / TimeInput /
 * DateTimeInput / MonthInput. This guard fails when a screen:
 *  - prints a stored date as-is (2026-11-04),
 *  - uses the browser's own date or time format (toLocaleDateString(), toLocaleTimeString, hour12),
 *  - uses the browser's own date/time box (<input type="date">).
 * A line that genuinely needs a raw value (a file name, an API value) ends with `// date-format-ok: <why>`.
 */

const SRC = join(__dirname, '..')

/** The formatters themselves, and code that never renders. */
const SKIP_FILES = new Set(
  [
    'shared/lib/display-format.util.ts',
    'shared/lib/organisation-display-format.store.ts',
    'shared/lib/operational-day.util.ts',
    'shared/lib/date-time-entry.ts',
    'shared/ui/date-time-input.tsx',
    'features/settings/organisation-timezone.ts',
    'features/search/catalog.generated.ts',
  ].map(p => p.split('/').join(sep)),
)

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === 'node_modules' || name === 'test') continue
      out.push(...sourceFiles(full))
    } else if (/\.(ts|tsx)$/.test(name) && !/\.(test|spec|stories)\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) {
      out.push(full)
    }
  }
  return out
}

/** A field that holds a stored day or time-stamp, by naming convention. */
const DATE_FIELD = String.raw`(?!format|fmt)[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*(?:Date|[a-z]At|[a-z]On|Until|[dD]ateFrom|[dD]ateTo|effectiveFrom|effectiveTo|validFrom|validTo)`

const RULES: Array<{ name: string; test: (line: string, file: string) => boolean }> = [
  {
    // M-5: the service user header showed 12-03-1941 while the rest of the admin showed 12/03/1941.
    name: 'a day built by hand (`${dd}-${mm}-${yyyy}`): use formatOrganisationDate',
    test: line =>
      /`\$\{dd\}[-/.]\$\{mm\}[-/.]\$\{yyyy\}/.test(line) ||
      /\.slice\(8, 10\)\}[-/.]\$\{\w+\.slice\(5, 7\)\}[-/.]/.test(line),
  },
  { name: "browser date format (toLocaleDateString() with the browser's language)", test: line => /\.toLocaleDateString\(\s*(\)|undefined|\[\])/.test(line) },
  { name: 'browser time format (toLocaleTimeString)', test: line => /\.toLocaleTimeString\(/.test(line) && !/'en-GB'/.test(line) },
  {
    // M-7: office dose times were saved an hour out in summer. Send the day and HH:mm, or use combineOperationalDateAndHm.
    name: 'a typed clock time sent as UTC (`${day}T${time}:00.000Z`)',
    test: line => /T\$\{[^}]+\}(:00)?(\.000)?Z`/.test(line),
  },
  { name: '12-hour clock (hour12: true)', test: line => /hour12:\s*true/.test(line) },
  {
    name: 'browser date-and-time format (date.toLocaleString())',
    test: line => /(Date\([^)]*\)|[dD]ate|At|On)\)?\.toLocaleString\((\)|undefined)/.test(line),
  },
  {
    name: 'date-fns US pattern (PPP, MMM d, h:mm a)',
    test: line => /\bformat\([^)]*,\s*["'](PPP|PP|MMM d(, yyyy)?|h:mm a|hh:mm a|MM\/dd\/yyyy)["']/.test(line),
  },
  {
    name: 'browser date/time box (<input type="date|time|datetime-local|month">)',
    test: (line, file) =>
      file.endsWith('.tsx') && /<(input|Input)\b[^>]*\btype=["'{]+\s*["']?(date|time|datetime-local|month)\b/.test(line),
  },
  {
    name: 'stored date printed as-is in the page',
    test: (line, file) => {
      if (!file.endsWith('.tsx')) return false
      // Declarations, imports, destructuring and type lines are not shown text.
      if (/^\s*(import|export|const|let|var|function|type|interface|return\s*\{)\b/.test(line)) return false
      if (/\}\s*(:|=)(?!=)/.test(line) || /\(\s*\{/.test(line)) return false
      // {row.startDate}  {row.endDate ?? '—'}  ${a.effectiveTo}  {x.createdAt.slice(0, 10)}
      const raw = new RegExp(String.raw`(?:^\s*|>\s*|[\s(]|\$)\{\s*(${DATE_FIELD})(?:\.slice\(0,\s*10\))?\s*(?:\}|\?\?)`)
      const m = raw.exec(line)
      if (!m) return false
      // Building a value, not showing one: new Date(`${day}T12:00`), keys, validation messages, flags.
      if (/new Date\(`|\bkey=|T\$\{|\}T[\d$]|[eE]rrors?\??\./.test(line)) return false
      if (/^(labelOn|outOfDate|isOn|turnedOn)$/.test(m[1].split('.').pop() ?? '')) return false
      // Attribute values and keys are not shown text.
      const before = line.slice(0, m.index + 1)
      return !/(=\s*$|\w=\{?$)/.test(before) && !/\b(value|key|min|max|defaultValue|id|htmlFor|to|from|href|data-[\w-]+)=\{\s*$/.test(before)
    },
  },
]

/**
 * A5: dates and times sent to the API are converted in the organisation time zone, never the browser's.
 * Staff in another time zone (or the browser's own clock in British Summer Time) otherwise save a
 * follow-up at 10:00 as 05:00, or a picked 7 Dec as 6 Dec. Use the helpers in
 * `@/shared/lib/operational-day.util`:
 *  - today / a day from now: operationalTodayIso(), addDaysToOperationalIso(), addMonthsToOperationalIso()
 *  - a date-and-time box: isoToOrgDatetimeLocal() / orgDatetimeLocalToIso() / nowOrgDatetimeLocal()
 *  - a day's bounds: orgDayStartIso() / orgDayEndIso(); a day + HH:mm: combineOperationalDateAndHm()
 *  - the day of an instant: dayKeyFromInstant(); of a stored date-only value: storedDayIso()
 *  - a day picked in a calendar widget: localCalendarDayIso() / localDateFromIsoDay()
 *  - calendar maths on a Date built with Date.UTC: utcCalendarDayIso()
 */
const ORG_TIME_RULES: Array<{ name: string; test: (line: string) => boolean }> = [
  {
    name: 'day from toISOString() (UTC day, not the organisation day): use operationalTodayIso / utcCalendarDayIso / localCalendarDayIso / dayKeyFromInstant',
    test: line => /toISOString\(\)\s*\.\s*(slice\(\s*0\s*,\s*10\s*\)|substring\(\s*0\s*,\s*10\s*\)|split\(\s*['"]T['"]\s*\)\s*\[\s*0\s*\])/.test(line),
  },
  {
    name: "date-and-time box value from the browser's clock (getHours): use isoToOrgDatetimeLocal",
    test: line => /T\$\{[^}]*getHours\(\)/.test(line) || /\$\{\s*pad\(\s*\w+\.getHours\(\)\s*\)\s*\}:/.test(line),
  },
  { name: 'getTimezoneOffset (browser time zone): use the organisation-time helpers', test: line => /\.getTimezoneOffset\(\)/.test(line) },
  {
    name: "wall time parsed in the browser's time zone (new Date(`…T10:00`) with no Z): use combineOperationalDateAndHm / orgDayStartIso",
    test: line => /new Date\(\s*`[^`]*T(\d{2}:\d{2}|\$\{)[^`]*`\s*\)/.test(line) && !/new Date\(\s*`[^`]*(Z|[+-]\d{2}:?\d{2})`\s*\)/.test(line),
  },
  {
    name: 'a date-and-time box value read with new Date(): use orgDatetimeLocalToIso',
    test: line => /new Date\(\s*[\w.?]*(?:[lL]ocal|[wW]hen\b|DatetimeLocal|LocalInput)[\w.?]*\s*\)/.test(line),
  },
]

describe('A5: dates and times sent to the API use the organisation time zone', () => {
  it('no browser-time-zone conversions', () => {
    const problems: string[] = []
    for (const file of sourceFiles(SRC)) {
      const rel = relative(SRC, file)
      if (SKIP_FILES.has(rel)) continue
      const lines = readFileSync(file, 'utf8').split(/\r?\n/)
      lines.forEach((line, i) => {
        if (/date-format-ok:/.test(line) || /^\s*(\/\/|\*|\/\*)/.test(line)) return
        for (const rule of ORG_TIME_RULES) if (rule.test(line)) problems.push(`${rel.split(sep).join('/')}:${i + 1}  ${rule.name}\n    ${line.trim().slice(0, 140)}`)
      })
    }
    expect(problems, `\n${problems.length} place(s) to fix:\n${problems.join('\n')}`).toEqual([])
  })

  it('the rules catch the patterns they name', () => {
    const caught = (line: string) => ORG_TIME_RULES.some(r => r.test(line))
    expect(caught("const today = new Date().toISOString().slice(0, 10)")).toBe(true)
    expect(caught("d ? d.toISOString().split('T')[0] : ''")).toBe(true)
    expect(caught('return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`')).toBe(true)
    expect(caught('const startsAt = new Date(`${day}T09:00`).toISOString()')).toBe(true)
    expect(caught('scheduledAt: new Date(when).toISOString(),')).toBe(true)
    expect(caught('effectiveAt: new Date(recordedAtLocal).toISOString(),')).toBe(true)
    expect(caught('const t = new Date(`${day}T12:00:00.000Z`)')).toBe(false)
    expect(caught('startsAt: orgDatetimeLocalToIso(when),')).toBe(false)
    expect(caught('const today = operationalTodayIso()')).toBe(false)
  })
})

describe('dates and times on screen follow the organisation settings', () => {
  it('no screen prints raw dates or uses the browser date/time format', () => {
    const problems: string[] = []
    for (const file of sourceFiles(SRC)) {
      const rel = relative(SRC, file)
      if (SKIP_FILES.has(rel)) continue
      const lines = readFileSync(file, 'utf8').split(/\r?\n/)
      lines.forEach((line, i) => {
        if (/date-format-ok:/.test(line) || /^\s*(\/\/|\*|\/\*)/.test(line)) return
        for (const rule of RULES) if (rule.test(line, file)) problems.push(`${rel.split(sep).join('/')}:${i + 1}  ${rule.name}\n    ${line.trim().slice(0, 140)}`)
      })
    }
    expect(problems, `\n${problems.length} place(s) to fix:\n${problems.join('\n')}`).toEqual([])
  })

  it('full dates and times are never built with the browser formatter (options can span lines)', () => {
    const problems: string[] = []
    // toLocaleDateString('en-GB', { day, month, year }) / toLocaleString(…, { hour }) / new Intl.DateTimeFormat(…, { … })
    const call = /(\.toLocale(?:Date|Time)?String\(\s*(?:['"][^'"]*['"]|undefined|\[\])\s*,\s*\{([^}]*)\}|new Intl\.DateTimeFormat\(\s*[^,)]*,\s*\{([^}]*)\})/g
    for (const file of sourceFiles(SRC)) {
      const rel = relative(SRC, file)
      if (SKIP_FILES.has(rel)) continue
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(call)) {
        const opts = m[2] ?? m[3] ?? ''
        const fullDate = /\bday\s*:/.test(opts) && /\byear\s*:/.test(opts)
        const time = /\bhour\s*:/.test(opts)
        const lineNo = text.slice(0, m.index).split('\n').length
        const lineText = text.split(/\r?\n/)[lineNo - 1] ?? ''
        if ((fullDate || time) && !/date-format-ok:/.test(lineText)) {
          problems.push(`${rel.split(sep).join('/')}:${lineNo}  ${fullDate ? 'full date' : 'time'} in the browser's style`)
        }
      }
    }
    expect(problems, `\n${problems.length} place(s) to fix:\n${problems.join('\n')}`).toEqual([])
  })
})
