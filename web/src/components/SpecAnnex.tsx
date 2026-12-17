import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { slug } from '../lib/spec'
import { Icon } from './Icon'

// The generator decorates headings with emoji; the letter speaks plainly.
export const tidy = (md: string) => md.replace(/^(#{1,6}[ \t]+)[^\p{L}\p{N}`\s]+[ \t]*/gmu, '$1')

export interface TocEntry {
  id: string
  text: string
  level: number
  /** 1-based line in the markdown, matched to the rendered heading's source position. */
  line: number
}

/** Section headings (## and ###) of the spec, with stable ids for anchors. */
export function tableOfContents(md: string): TocEntry[] {
  const seen = new Map<string, number>()
  const out: TocEntry[] = []
  let inFence = false
  md.split(/\r?\n/).forEach((line, i) => {
    if (/^```/.test(line)) inFence = !inFence
    const m = !inFence && /^(#{2,3})\s+(.+?)\s*$/.exec(line)
    if (!m) return
    const text = m[2].replace(/[*_`]/g, '')
    out.push({ id: uniqueId(`spec-${slug(text)}`, seen), text, level: m[1].length, line: i + 1 })
  })
  return out
}

function uniqueId(base: string, seen: Map<string, number>) {
  const n = seen.get(base) ?? 0
  seen.set(base, n + 1)
  return n ? `${base}-${n}` : base
}

export function SpecAnnex({ markdown, featureName }: { markdown: string; featureName: string }) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle')
  const text = useMemo(() => tidy(markdown), [markdown])
  const toc = useMemo(() => tableOfContents(text), [text])
  const [active, setActive] = useState<string | null>(toc[0]?.id ?? null)

  // Ids come from the heading's source line, so they are the same on every render.
  const components = useMemo<Components>(() => {
    const byLine = new Map(toc.map((t) => [t.line, t.id]))
    const heading =
      (Tag: 'h2' | 'h3') =>
      ({ children, node }: { children?: ReactNode; node?: { position?: { start: { line: number } } } }) => (
        <Tag id={node?.position ? byLine.get(node.position.start.line) : undefined}>{children}</Tag>
      )
    return { h2: heading('h2'), h3: heading('h3') }
  }, [toc])

  useEffect(() => {
    if (!toc.length || typeof IntersectionObserver === 'undefined') return
    const els = toc.map((t) => document.getElementById(t.id)).filter((e): e is HTMLElement => !!e)
    const obs = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (top) setActive(top.target.id)
      },
      { rootMargin: '-90px 0px -60% 0px' },
    )
    els.forEach((e) => obs.observe(e))
    return () => obs.disconnect()
  }, [toc])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('done')
    } catch {
      setCopied('failed')
    }
    window.setTimeout(() => setCopied('idle'), 2000)
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${slug(featureName)}-spec.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="annex" aria-labelledby="annex-title">
      <header className="annex-head">
        <div>
          <h2 id="annex-title">Full specification</h2>
          <p className="muted">For engineering. Copy it into your ticket or download it as Markdown.</p>
        </div>
        <div className="annex-actions">
          <button type="button" className="btn btn-secondary" onClick={copy}>
            <Icon name={copied === 'done' ? 'check' : 'copy'} size={16} />
            {copied === 'done' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={download}>
            <Icon name="download" size={16} />
            Download .md
          </button>
        </div>
      </header>
      <div className="annex-body">
        <div className="prose">
          <Markdown remarkPlugins={[remarkGfm]} components={components}>
            {text}
          </Markdown>
        </div>
        {toc.length > 1 && (
          <nav className="annex-toc" aria-label="Specification contents">
            <h3>Contents</h3>
            <ol>
              {toc.map((t) => (
                <li key={t.id} className={t.level === 3 ? 'toc-sub' : undefined}>
                  <a href={`#${t.id}`} aria-current={active === t.id ? 'location' : undefined}>
                    {t.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
    </section>
  )
}
