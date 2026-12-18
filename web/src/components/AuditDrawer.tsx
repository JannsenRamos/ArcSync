import { useEffect, useRef, useState } from 'react'
import { api, type AuditEntry } from '../api'
import { Icon } from './Icon'

interface Props {
  open: boolean
  generating: boolean
  onClose: () => void
  notify: (msg: string, tone?: 'ok' | 'error') => void
}

function describe(entry: AuditEntry): string {
  const details = entry.details as Record<string, unknown> | undefined
  if (!details) return ''
  return Object.entries(details)
    .filter(([, v]) => typeof v !== 'object')
    .slice(0, 3)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
    .join(' · ')
}

export function AuditDrawer({ open, generating, onClose, notify }: Props) {
  const [logs, setLogs] = useState<AuditEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeBtn.current?.focus()
    let alive = true
    const load = () =>
      api
        .latestLogs(50)
        .then((r) => alive && (setLogs(r.logs), setError(null)))
        .catch((e: Error) => alive && setError(e.message))
    load()
    const t = window.setInterval(load, generating ? 2000 : 10000)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      alive = false
      window.clearInterval(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, generating, onClose])

  async function exportSession() {
    try {
      const data = await api.exportAudit()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `ibm-bob-audit-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      notify('Audit report downloaded.')
    } catch (e) {
      notify((e as Error).message, 'error')
    }
  }

  return (
    <aside id="audit-drawer" className={`drawer ${open ? 'open' : ''}`} aria-label="IBM Bob audit log" aria-hidden={!open} inert={!open}>
      <header className="drawer-head">
        <div>
          <h2>Audit log</h2>
          <p className="muted">Every IBM Bob step, kept for the hackathon submission.</p>
        </div>
        <button ref={closeBtn} type="button" className="icon-btn" onClick={onClose} aria-label="Close audit log">
          <Icon name="close" />
        </button>
      </header>
      <div className="drawer-body">
        {error ? (
          <p className="field-error">{error}</p>
        ) : logs === null ? (
          <p className="muted">Loading…</p>
        ) : logs.length === 0 ? (
          <p className="muted">No events yet. Request a decision and each IBM Bob step appears here.</p>
        ) : (
          <ol className="log-list">
            {logs.map((l, i) => (
              <li key={`${l.timestamp}-${i}`}>
                <span className="log-time num">{String(l.timestamp ?? '').slice(11, 19)}</span>
                <span className="log-task">{String(l.task ?? l.event_type ?? l.event ?? 'Event')}</span>
                <span className="log-detail">{describe(l)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <footer className="drawer-foot">
        <button type="button" className="btn btn-secondary" onClick={exportSession}>
          <Icon name="download" size={16} />
          Export session report
        </button>
      </footer>
    </aside>
  )
}
