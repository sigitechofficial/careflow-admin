import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/**
 * A7: the top bar and its popovers (Find anything results, notifications, location filter, user
 * menu, text size) always sit above page content. Page content lives in its own stacking context
 * (`isolate` on <main>), so a page's sticky or raised parts (the rota board's carer column and
 * time header) can never be drawn over the top bar. A full-screen overlay a page draws itself
 * therefore has to render in the body overlay layer (createPortal / the shared Dialog), or it
 * would sit under the top bar.
 */

const SRC = join(__dirname, '..')

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) sourceFiles(p, out)
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) out.push(p)
  }
  return out
}

describe('A7: the top bar sits above page content', () => {
  it('page content is its own stacking context', () => {
    const layout = readFileSync(join(SRC, 'components/layout/AppLayout.tsx'), 'utf8')
    expect(layout).toMatch(/<main[\s\S]{0,400}className="isolate /)
  })

  it('full-screen overlays a page draws itself go through a portal', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(join(SRC, 'features'))) {
      const rel = relative(SRC, file).split(sep).join('/')
      // The public kiosk page has no app shell.
      if (rel === 'features/surveys/kiosk/KioskSurveyPage.tsx') continue
      const text = readFileSync(file, 'utf8')
      if (/className="fixed inset-0 /.test(text) && !/createPortal\(/.test(text)) offenders.push(rel)
    }
    expect(offenders).toEqual([])
  })
})
