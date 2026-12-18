import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type Health, type Repo } from './api'
import { AuditDrawer } from './components/AuditDrawer'
import { DecisionLetter, EmptyLetter, ErrorLetter, PendingLetter, PlansBox, SizeBox, type Decided } from './components/Decision'
import { RequestForm } from './components/RequestForm'
import { SpecAnnex } from './components/SpecAnnex'
import { TopBar } from './components/TopBar'

const STORE = 'arcsync:v2'

interface Saved {
  repoPath?: string
  featureName: string
  intent: string
  decided: Decided | null
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORE)
    if (raw) return { featureName: '', intent: '', decided: null, ...JSON.parse(raw) }
  } catch {
    /* corrupt or blocked storage: start fresh */
  }
  return { featureName: '', intent: '', decided: null }
}

type Phase = { kind: 'idle' } | { kind: 'pending'; started: number } | { kind: 'error'; message: string }

export default function App() {
  const saved = useRef(load()).current
  const [repos, setRepos] = useState<Repo[]>([])
  const [selected, setSelected] = useState<Repo | null>(null)
  const [health, setHealth] = useState<Health | null>(null)
  const [healthLoading, setHealthLoading] = useState(true)
  const [form, setForm] = useState({ featureName: saved.featureName, intent: saved.intent })
  const [decided, setDecided] = useState<Decided | null>(saved.decided)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [seconds, setSeconds] = useState(0)
  const [auditOpen, setAuditOpen] = useState(false)
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'error' } | null>(null)
  const abort = useRef<AbortController | null>(null)

  const notify = useCallback((msg: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ msg, tone })
    window.setTimeout(() => setToast((t) => (t?.msg === msg ? null : t)), 4000)
  }, [])

  const refreshRepos = useCallback(async (preferPath?: string) => {
    try {
      const list = await api.repos()
      setRepos(list)
      setSelected((cur) => list.find((r) => r.path === (preferPath ?? cur?.path)) ?? list[0] ?? null)
    } catch (e) {
      setHealthLoading(false)
      setPhase({ kind: 'error', message: (e as Error).message })
    }
  }, [])

  useEffect(() => {
    refreshRepos(saved.repoPath)
  }, [refreshRepos, saved.repoPath])

  useEffect(() => {
    if (!selected) return
    let alive = true
    setHealthLoading(true)
    api
      .health(selected.path)
      .then((h) => alive && setHealth(h))
      .catch(() => alive && setHealth({ status: 'degraded', backend_connected: false, message: '', tech_stack: '', database: '', file_count: 0, api_endpoints: 0 }))
      .finally(() => alive && setHealthLoading(false))
    return () => {
      alive = false
    }
  }, [selected])

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify({ repoPath: selected?.path, ...form, decided } satisfies Saved))
    } catch {
      /* storage full or blocked: persistence is a convenience */
    }
  }, [selected, form, decided])

  useEffect(() => {
    if (phase.kind !== 'pending') return
    setSeconds(0)
    const t = window.setInterval(() => setSeconds(Math.round((Date.now() - phase.started) / 1000)), 1000)
    return () => window.clearInterval(t)
  }, [phase])

  async function requestDecision() {
    if (!selected) return
    abort.current?.abort()
    const ctrl = new AbortController()
    abort.current = ctrl
    setPhase({ kind: 'pending', started: Date.now() })
    try {
      const result = await api.generate(
        { intent: form.intent.trim(), feature_name: form.featureName.trim() || undefined, repo_path: selected.path },
        ctrl.signal,
      )
      setDecided({ result, featureName: form.featureName.trim(), intent: form.intent.trim(), repoName: selected.name, decidedAt: new Date().toISOString() })
      setPhase({ kind: 'idle' })
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        setPhase({ kind: 'idle' })
        return
      }
      setPhase({ kind: 'error', message: (e as Error).message })
    } finally {
      if (abort.current === ctrl) abort.current = null
    }
  }

  function cancel() {
    abort.current?.abort()
  }

  async function upload(file: File) {
    try {
      const repo = await api.upload(file)
      await refreshRepos(repo.path)
      notify(`${repo.name} uploaded. Uploaded repositories are kept temporarily.`)
    } catch (e) {
      notify((e as Error).message, 'error')
    }
  }

  async function remove(repo: Repo) {
    if (!repo.id) return
    try {
      await api.remove(repo.id)
      await refreshRepos()
      notify(`${repo.name} removed.`)
    } catch (e) {
      notify((e as Error).message, 'error')
    }
  }

  const closeAudit = useCallback(() => setAuditOpen(false), [])
  const repoName = selected?.name ?? ''
  const showResult = phase.kind === 'idle' && decided

  return (
    <>
      <TopBar
        repos={repos}
        selected={selected}
        health={health}
        healthLoading={healthLoading}
        onSelect={setSelected}
        onUpload={upload}
        onRemove={remove}
        onOpenAudit={() => setAuditOpen((o) => !o)}
        auditOpen={auditOpen}
      />
      <main className="page">
        <RequestForm
          featureName={form.featureName}
          intent={form.intent}
          onChange={(next) => setForm((f) => ({ ...f, ...next }))}
          onSubmit={requestDecision}
          onCancel={cancel}
          busy={phase.kind === 'pending'}
          disabled={!selected}
        />
        <div className="workspace">
          <div className="main-col">
            {phase.kind === 'pending' && <PendingLetter repoName={repoName} seconds={seconds} />}
            {phase.kind === 'error' && <ErrorLetter message={phase.message} onRetry={selected ? requestDecision : () => refreshRepos()} />}
            {phase.kind === 'idle' && !decided && <EmptyLetter repoName={repoName} onExample={(ex) => setForm({ featureName: ex.name, intent: ex.intent })} />}
            {showResult && <DecisionLetter key={decided.decidedAt} decided={decided} />}
          </div>
          {showResult && (
            <div className="side-col">
              <SizeBox result={decided.result} />
              <PlansBox result={decided.result} />
            </div>
          )}
        </div>
        {showResult && <SpecAnnex markdown={decided.result.specification} featureName={decided.featureName} />}
      </main>
      <AuditDrawer open={auditOpen} generating={phase.kind === 'pending'} onClose={closeAudit} notify={notify} />
      <div className="toast-region" aria-live="polite">
        {toast && <p className={`toast toast-${toast.tone}`}>{toast.msg}</p>}
      </div>
    </>
  )
}
