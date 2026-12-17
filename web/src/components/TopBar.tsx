import { useRef, useState } from 'react'
import type { Health, Repo } from '../api'
import { Icon } from './Icon'

interface Props {
  repos: Repo[]
  selected: Repo | null
  health: Health | null
  healthLoading: boolean
  onSelect: (repo: Repo) => void
  onUpload: (file: File) => Promise<void>
  onRemove: (repo: Repo) => Promise<void>
  onOpenAudit: () => void
  auditOpen: boolean
}

export function TopBar({ repos, selected, health, healthLoading, onSelect, onUpload, onRemove, onOpenAudit, auditOpen }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy('upload')
    try {
      await onUpload(file)
    } finally {
      setBusy(null)
    }
  }

  async function handleRemove() {
    if (!selected) return
    setBusy('remove')
    try {
      await onRemove(selected)
    } finally {
      setBusy(null)
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <span className="brand">ArcSync</span>

        <div className="repo-picker">
          <label htmlFor="repo-select" className="sr-only">
            Repository
          </label>
          <select
            id="repo-select"
            value={selected?.path ?? ''}
            onChange={(e) => {
              const repo = repos.find((r) => r.path === e.target.value)
              if (repo) onSelect(repo)
            }}
            disabled={repos.length === 0}
          >
            {repos.length === 0 && <option value="">Loading repositories…</option>}
            {repos.map((r) => (
              <option key={r.path} value={r.path}>
                {r.name}
                {r.uploaded ? ' (uploaded)' : ''}
              </option>
            ))}
          </select>
          <button type="button" className="btn-bar" onClick={() => fileInput.current?.click()} disabled={busy !== null}>
            <Icon name="upload" size={16} />
            {busy === 'upload' ? 'Uploading…' : 'Upload .zip'}
          </button>
          {selected?.uploaded && (
            <button type="button" className="btn-bar btn-bar-quiet" onClick={handleRemove} disabled={busy !== null}>
              <Icon name="trash" size={16} />
              {busy === 'remove' ? 'Removing…' : 'Remove'}
            </button>
          )}
          <input ref={fileInput} type="file" accept=".zip,application/zip" hidden onChange={handleFile} data-testid="upload-input" />
        </div>

        <ul className="facts" aria-label="Detected in this repository" aria-busy={healthLoading}>
          {healthLoading || !health ? (
            <>
              <li className="fact fact-skeleton" />
              <li className="fact fact-skeleton" />
              <li className="fact fact-skeleton" />
            </>
          ) : health.status !== 'healthy' ? (
            <li className="fact fact-warn">Could not read this repository</li>
          ) : (
            <>
              <li className="fact">{health.tech_stack}</li>
              <li className="fact">{health.database}</li>
              <li className="fact">
                <span className="num">{health.file_count}</span> files
              </li>
              <li className="fact">
                <span className="num">{health.api_endpoints}</span> endpoints
              </li>
            </>
          )}
        </ul>

        <button type="button" className="btn-bar btn-audit" onClick={onOpenAudit} aria-expanded={auditOpen} aria-controls="audit-drawer">
          <Icon name="log" size={16} />
          Audit log
        </button>
      </div>
    </header>
  )
}
