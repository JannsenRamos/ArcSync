export interface Repo {
  id?: string
  name: string
  path: string
  description: string
  uploaded?: boolean
}

export interface Health {
  status: 'healthy' | 'degraded' | string
  backend_connected: boolean
  message: string
  tech_stack: string
  database: string
  file_count: number
  api_endpoints: number
}

export interface Anchor {
  file: string
  tags: string[]
  relevance: number
  endpoints: string[]
}

export interface GenerateResult {
  complexity: string
  verdict: string
  reasoning: string
  anchors: Anchor[]
  specification: string
  tech_stack: string
  database: string
}

export interface AuditEntry {
  timestamp?: string
  event_type?: string
  event?: string
  action?: string
  [key: string]: unknown
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, init)
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err
    throw new ApiError('Could not reach the ArcSync server. Check that it is running, then try again.', 0)
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status}).`
    try {
      const body = await res.json()
      if (typeof body?.detail === 'string') detail = body.detail
    } catch {
      /* keep the generic message */
    }
    throw new ApiError(detail, res.status)
  }
  return res.json() as Promise<T>
}

export const api = {
  repos: () => request<Repo[]>('/api/v1/repos'),
  health: (repoPath: string) => request<Health>(`/api/v1/health?repo_path=${encodeURIComponent(repoPath)}`),
  generate: (body: { intent: string; feature_name?: string; repo_path: string }, signal?: AbortSignal) =>
    request<GenerateResult>('/api/v1/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    }),
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<Repo>('/api/v1/upload-repo', { method: 'POST', body: form })
  },
  remove: (id: string) => request<{ status: string }>(`/api/v1/repos/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  latestLogs: (limit = 50) => request<{ logs: AuditEntry[]; total: number }>(`/api/v1/logs/latest?limit=${limit}`),
  exportAudit: () => request<Record<string, unknown>>('/api/v1/export'),
}
