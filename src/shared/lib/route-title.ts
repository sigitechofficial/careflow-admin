/**
 * GEN-1: the route's page title. Keys are route paths, so a record page ("/safeguarding/$caseId")
 * is matched by its pattern; before 15 Dec 2026 only exact paths matched and every record page's
 * tab showed the company name.
 */
export function titleForPath(pathname: string, titles: Record<string, string>): string | undefined {
  const exact = titles[pathname]
  if (exact) return exact
  const parts = pathname.split('/')
  let best: { title: string; fixed: number } | undefined
  for (const [pattern, title] of Object.entries(titles)) {
    if (!pattern.includes('$')) continue
    const p = pattern.split('/')
    if (p.length !== parts.length) continue
    let fixed = 0
    let ok = true
    p.forEach((seg, i) => {
      if (!ok) return
      if (seg.startsWith('$')) ok = parts[i] !== ''
      else if (seg === parts[i]) fixed++
      else ok = false
    })
    // Among matching patterns the one with most fixed segments wins ("/a/b/$x" over "/a/$y/$x").
    if (ok && (!best || fixed > best.fixed)) best = { title, fixed }
  }
  return best?.title
}
