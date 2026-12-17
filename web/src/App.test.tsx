import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const REPOS = [
  { name: 'E-Commerce API', path: '/repos/ecommerce-api', description: 'Node' },
  { id: 'repo_1234abcd', name: 'shop', path: '/tmp/uploaded_repos/repo_1234abcd', description: 'Uploaded', uploaded: true },
]
const HEALTH = {
  status: 'healthy',
  backend_connected: true,
  message: '',
  tech_stack: 'Node.js/Express',
  database: 'MongoDB',
  file_count: 10,
  api_endpoints: 12,
}
const RESULT = {
  complexity: '8/13',
  verdict: 'FEASIBLE_WITH_CAVEATS',
  reasoning: '',
  tech_stack: 'Node.js/Express',
  database: 'MongoDB',
  anchors: [{ file: 'src\\models\\user.js', tags: ['model'], relevance: 9, endpoints: [] }],
  specification: '### Feasibility Verdict\n**FEASIBLE_WITH_CAVEATS**\n\nIt fits.\n\n### Risk Analysis\n**Risk 1: Schema Changes**\nAdd fields.\n',
}

type Handler = (url: string, init?: RequestInit) => Promise<Response> | Response
let generate: Handler

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  localStorage.clear()
  generate = () => json(RESULT)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/v1/repos') && init?.method === 'DELETE') return json({ status: 'deleted' })
      if (url.startsWith('/api/v1/repos')) return json(REPOS)
      if (url.startsWith('/api/v1/health')) return json(HEALTH)
      if (url.startsWith('/api/v1/generate')) return generate(url, init)
      if (url.startsWith('/api/v1/logs/latest')) return json({ logs: [], total: 0 })
      return json({ detail: 'not found' }, 404)
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByText('Node.js/Express')
  await user.type(screen.getByLabelText('Feature name'), 'Social login')
  await user.type(screen.getByLabelText('What should it do?'), 'Sign in with Google')
  await user.click(screen.getByRole('button', { name: 'Request decision' }))
}

describe('ArcSync app', () => {
  it('teaches the interface before the first request', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Ask before you build' })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: /Wishlist/ }))
    expect(screen.getByLabelText('Feature name')).toHaveValue('Wishlist')
  })

  it('shows the verdict, size, conditions and files after a request', async () => {
    const user = userEvent.setup()
    render(<App />)
    await fillAndSubmit(user)
    expect(await screen.findByRole('status')).toHaveTextContent('Fits with conditions')
    expect(screen.getByRole('heading', { name: 'Social login' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Conditions' })).getByText(/Schema Changes/)).toBeInTheDocument()
    expect(screen.getByText('src/models/user.js')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Fibonacci size scale' }).querySelector('[aria-current]')).toHaveTextContent('8')
    expect(screen.getByRole('region', { name: 'Full specification' })).toBeInTheDocument()
  })

  // Regression: the old UI wrapped showLoadingState with a hoisted copy of
  // itself, so every Generate click recursed until the stack overflowed.
  it('enters and leaves the loading state on repeated requests', async () => {
    const user = userEvent.setup()
    render(<App />)
    await fillAndSubmit(user)
    await screen.findByRole('status')
    await user.click(screen.getByRole('button', { name: 'Request decision' }))
    await screen.findByRole('status')
    expect(screen.getByRole('button', { name: 'Request decision' })).toBeEnabled()
  })

  it('lets the user cancel a slow request', async () => {
    generate = (_url, init) =>
      new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
    const user = userEvent.setup()
    render(<App />)
    await fillAndSubmit(user)
    expect(await screen.findByText(/Reviewing against E-Commerce API/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByRole('heading', { name: 'Ask before you build' })).toBeInTheDocument()
  })

  it('names the problem when the server refuses', async () => {
    generate = () => json({ detail: 'Unknown repository' }, 400)
    const user = userEvent.setup()
    render(<App />)
    await fillAndSubmit(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Unknown repository')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('refuses an empty description without calling the server', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Node.js/Express')
    await user.click(screen.getByRole('button', { name: 'Request decision' }))
    expect(screen.getByText(/at least a few words/)).toBeInTheDocument()
    expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u).includes('/generate'))).toBe(false)
  })

  it('offers Remove only for uploaded repositories', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Node.js/Express')
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Repository'), '/tmp/uploaded_repos/repo_1234abcd')
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some(([u, i]) => String(u).endsWith('/repo_1234abcd') && i?.method === 'DELETE')).toBe(true),
    )
  })

  it('keeps the last decision after a reload', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    await fillAndSubmit(user)
    await screen.findByRole('status')
    unmount()
    render(<App />)
    expect(await screen.findByRole('status')).toHaveTextContent('Fits with conditions')
  })
})

// Regression: heading ids drifted on re-render, so contents links pointed nowhere.
describe('spec contents', () => {
  it('links every contents entry to a heading that exists', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<App />)
    await fillAndSubmit(user)
    await screen.findByRole('status')
    rerender(<App />)
    const links = within(screen.getByRole('navigation', { name: 'Specification contents' })).getAllByRole('link')
    expect(links.length).toBeGreaterThan(1)
    for (const a of links) expect(document.getElementById(a.getAttribute('href')!.slice(1))).not.toBeNull()
  })
})
