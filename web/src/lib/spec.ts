// Helpers that turn the API's generate response and spec markdown into
// the plain-language pieces the decision letter shows.

export type VerdictKind = 'fits' | 'conditions' | 'refused' | 'unknown'

export interface VerdictInfo {
  kind: VerdictKind
  label: string
  summary: string
}

const VERDICTS: Record<string, VerdictInfo> = {
  FEASIBLE: { kind: 'fits', label: 'Fits', summary: 'This feature fits the existing architecture.' },
  FEASIBLE_WITH_CAVEATS: {
    kind: 'conditions',
    label: 'Fits with conditions',
    summary: 'This feature fits, provided the conditions below are met.',
  },
  NOT_FEASIBLE: {
    kind: 'refused',
    label: 'Does not fit',
    summary: 'This feature does not fit the current architecture as written.',
  },
}

export function verdictInfo(raw: string | undefined): VerdictInfo {
  const key = (raw ?? '').trim().toUpperCase()
  return VERDICTS[key] ?? { kind: 'unknown', label: 'Not decided', summary: 'ArcSync could not reach a decision.' }
}

export const FIBONACCI = [1, 2, 3, 5, 8, 13] as const

const SIZE_LABELS: Record<number, string> = {
  1: 'Trivial',
  2: 'Simple',
  3: 'Easy',
  5: 'Moderate',
  8: 'Complex',
  13: 'Major',
}

/** "8/13" -> 8; anything unparsable -> null. */
export function parseComplexity(raw: string | undefined): number | null {
  const m = /(\d+)\s*(?:\/\s*13)?/.exec(raw ?? '')
  if (!m) return null
  const n = Number(m[1])
  return Number.isFinite(n) && n > 0 ? n : null
}

export function sizeLabel(points: number | null): string {
  if (points == null) return 'Unknown'
  return SIZE_LABELS[points] ?? 'Custom'
}

/** Body of a "### Heading" section, up to the next heading or rule. */
export function section(md: string, heading: string): string {
  const lines = md.split(/\r?\n/)
  const start = lines.findIndex((l) => /^#{2,4}\s/.test(l) && l.toLowerCase().includes(heading.toLowerCase()))
  if (start === -1) return ''
  const out: string[] = []
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,4}\s/.test(line) || /^---\s*$/.test(line)) break
    out.push(line)
  }
  return out.join('\n').trim()
}

const stripMd = (s: string) => s.replace(/\*\*|__|`/g, '').trim()

/** Plain paragraphs explaining the verdict, without the verdict keyword itself. */
export function reasoningParagraphs(md: string, fallback = ''): string[] {
  const body = section(md, 'Feasibility Verdict') || fallback.split(/^#{2,4}\s/m)[0]
  return body
    .split(/\n\s*\n/)
    .map(stripMd)
    .filter((p) => p && !/^(NOT_FEASIBLE|FEASIBLE_WITH_CAVEATS|FEASIBLE)$/.test(p))
}

export interface Condition {
  title: string
  detail: string
}

/** "**Risk 1: Schema Changes**\nNew fields…" -> { title, detail } */
export function conditions(md: string): Condition[] {
  const body = section(md, 'Risk Analysis')
  if (!body) return []
  return body
    .split(/\n\s*\n/)
    .map((block) => {
      const [first, ...rest] = block.split(/\r?\n/)
      const title = stripMd(first).replace(/^Risk\s*\d+\s*:\s*/i, '')
      return { title, detail: stripMd(rest.join(' ')) }
    })
    .filter((c) => c.title)
}

/** "| **Estimated Effort** | ~1 week |" -> "~1 week" */
export function estimatedEffort(md: string): string | null {
  const m = /\|\s*\*{0,2}Estimated Effort\*{0,2}\s*\|\s*([^|]+)\|/i.exec(md)
  return m ? m[1].trim() : null
}

export function cleanPath(p: string): string {
  return p.replace(/\\/g, '/')
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'specification'
}
