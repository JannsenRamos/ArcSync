import type { GenerateResult } from '../api'
import { FIBONACCI, cleanPath, conditions, estimatedEffort, parseComplexity, reasoningParagraphs, sizeLabel, verdictInfo } from '../lib/spec'
import { ComplexityGauge } from './ComplexityGauge'
import { EXAMPLES } from './RequestForm'

export interface Decided {
  result: GenerateResult
  featureName: string
  intent: string
  repoName: string
  decidedAt: string
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export function DecisionLetter({ decided }: { decided: Decided }) {
  const { result } = decided
  const verdict = verdictInfo(result.verdict)
  const paragraphs = reasoningParagraphs(result.specification, result.reasoning)
  const conds = conditions(result.specification)

  return (
    <article className="letter" aria-labelledby="decision-title">
      <p className="letter-ref">
        <span>Decision</span>
        <span>{dateFmt.format(new Date(decided.decidedAt))}</span>
        <span>Repository: {decided.repoName}</span>
      </p>
      <div className={`stamp stamp-${verdict.kind}`} role="status">
        <span className="stamp-word">{verdict.label}</span>
      </div>
      <h1 id="decision-title">{decided.featureName || 'Untitled feature'}</h1>
      <p className="letter-request">“{decided.intent}”</p>
      <p className="letter-lead">{verdict.summary}</p>
      {paragraphs
        .filter((p) => p !== verdict.summary)
        .map((p) => (
          <p key={p} className="letter-body">
            {p}
          </p>
        ))}

      {conds.length > 0 && (
        <section className="conditions" aria-labelledby="conditions-title">
          <h2 id="conditions-title">{verdict.kind === 'refused' ? 'Reasons' : 'Conditions'}</h2>
          <ol>
            {conds.map((c) => (
              <li key={c.title}>
                <span>
                  <strong>{c.title}.</strong> {c.detail}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  )
}

export function SizeBox({ result }: { result: GenerateResult }) {
  const points = parseComplexity(result.complexity)
  const effort = estimatedEffort(result.specification)
  return (
    <section className="box" aria-labelledby="size-title">
      <h2 id="size-title">Size</h2>
      <ComplexityGauge points={points} />
      <p className="size-summary">
        <strong>{sizeLabel(points)}</strong>
        {effort && <> · about {effort.replace(/^~\s*/, '')}</>}
      </p>
      <ol className="scale" aria-label="Fibonacci size scale">
        {FIBONACCI.map((n) => (
          <li key={n} className={n === points ? 'on' : n < (points ?? 0) ? 'under' : ''} aria-current={n === points ? 'true' : undefined}>
            {n}
          </li>
        ))}
      </ol>
    </section>
  )
}

export function PlansBox({ result }: { result: GenerateResult }) {
  const max = Math.max(...result.anchors.map((a) => a.relevance), 1)
  return (
    <section className="box" aria-labelledby="plans-title">
      <h2 id="plans-title">Files it touches</h2>
      {result.anchors.length === 0 ? (
        <p className="muted">No matching files were found. The decision is based on the repository overview only.</p>
      ) : (
        <ul className="plans">
          {result.anchors.map((a) => (
            <li key={a.file}>
              <div className="plan-row">
                <code className="plan-file">{cleanPath(a.file)}</code>
                <span className="plan-tags">{a.tags.join(', ')}</span>
              </div>
              <div className="plan-weight" aria-label={`Relevance ${a.relevance.toFixed(1)}`}>
                <span style={{ width: `${(a.relevance / max) * 100}%` }} />
              </div>
              {a.endpoints.length > 0 && <p className="plan-endpoints">{a.endpoints.join(' · ')}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function EmptyLetter({ repoName, onExample }: { repoName: string; onExample: (e: (typeof EXAMPLES)[number]) => void }) {
  return (
    <article className="letter letter-empty" aria-labelledby="empty-title">
      <h1 id="empty-title">Ask before you build</h1>
      <p className="letter-lead">
        Describe a feature in plain words. ArcSync checks it against {repoName ? <strong>{repoName}</strong> : 'the selected repository'}’s actual code
        and sends back a decision: whether it fits, how big it is, and which files it touches.
      </p>
      <h2>Try one</h2>
      <ul className="examples">
        {EXAMPLES.map((ex) => (
          <li key={ex.name}>
            <button type="button" className="example" onClick={() => onExample(ex)}>
              <strong>{ex.name}</strong>
              <span>{ex.intent}</span>
            </button>
          </li>
        ))}
      </ul>
    </article>
  )
}

export function PendingLetter({ repoName, seconds }: { repoName: string; seconds: number }) {
  return (
    <article className="letter letter-pending" aria-busy="true" aria-live="polite">
      <p className="letter-ref">
        <span>Reviewing against {repoName}</span>
        <span className="num">{seconds}s</span>
      </p>
      <div className="skel skel-title" />
      <div className="skel" />
      <div className="skel skel-short" />
      <p className="muted pending-note">Reading the repository, finding the relevant files and drafting the specification. This can take up to a minute.</p>
    </article>
  )
}

export function ErrorLetter({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <article className="letter letter-error" role="alert">
      <h1>No decision this time</h1>
      <p className="letter-lead">{message}</p>
      <button type="button" className="btn btn-secondary" onClick={onRetry}>
        Try again
      </button>
    </article>
  )
}
