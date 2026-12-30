import { useEffect, useState } from 'react'
import {
  STATUSES,
  fetchLeads,
  statusLabel,
  updateStatus,
  type Lead,
  type LeadPage,
  type Status,
} from './api'
import LeadDialog from './LeadDialog'
import LeadForm from './LeadForm'
import LeadTable from './LeadTable'

const tabs = [
  { value: '', label: 'All' },
  ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) })),
]

export default function App() {
  const [data, setData] = useState<LeadPage | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ q: '', status: '', page: 1 })
  const [reloadKey, setReloadKey] = useState(0)
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')

  // wait for a pause in typing before hitting the API
  useEffect(() => {
    const q = search.trim()
    const timer = setTimeout(() => {
      setQuery((prev) => (prev.q === q ? prev : { ...prev, q, page: 1 }))
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    fetchLeads(query, controller.signal)
      .then((page) => {
        // changing a status can empty the last page of a filtered list
        if (page.leads.length === 0 && page.total > 0) {
          setQuery((prev) => ({ ...prev, page: Math.ceil(page.total / page.limit) }))
          return
        }
        setData(page)
        setError('')
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load leads.')
      })
    return () => controller.abort()
  }, [query, reloadKey])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  function reload() {
    setReloadKey((k) => k + 1)
  }

  function handleCreated(lead: Lead) {
    setAdding(false)
    setNotice(`${lead.name} was added.`)
    // the new lead is on top of page 1, so clear anything that could hide it
    setSearch('')
    setQuery({ q: '', status: '', page: 1 })
  }

  async function handleStatusChange(lead: Lead, status: Status) {
    try {
      await updateStatus(lead.id, status)
      reload()
    } catch {
      setError(`Could not update ${lead.name}.`)
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1
  const activeTab = tabs.findIndex((tab) => tab.value === query.status)
  const filtered = query.q !== '' || query.status !== ''

  return (
    <>
      <header className="topbar">
        <h1>Lead Tracker</h1>
        <button className="primary" onClick={() => setAdding(true)}>
          New lead
        </button>
      </header>

      <main>
        <div className="toolbar">
          <h2>
            {/* the key restarts the animation when the number changes */}
            {data && (
              <span className="count" key={data.total}>
                {data.total}
              </span>
            )}{' '}
            {data?.total === 1 ? 'lead' : 'leads'}
          </h2>
          <input
            type="search"
            placeholder="Search name, email or phone"
            aria-label="Search leads"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="tabs" role="group" aria-label="Filter by status">
          <span
            className="marker"
            style={{ transform: `translateX(${activeTab * 100}%)` }}
          />
          {tabs.map((tab) => (
            <button
              key={tab.value}
              aria-pressed={query.status === tab.value}
              onClick={() => setQuery({ ...query, status: tab.value, page: 1 })}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <p className="error banner" role="alert">
            {error} <button onClick={reload}>Retry</button>
          </p>
        )}

        {!data && !error && <p className="empty">Loading…</p>}
        {data && data.leads.length === 0 && (
          <p className="empty">
            {filtered ? 'Nothing matches that.' : 'No leads yet. Add your first one.'}
          </p>
        )}
        {data && data.leads.length > 0 && (
          <LeadTable leads={data.leads} onStatusChange={handleStatusChange} />
        )}

        {pages > 1 && (
          <nav className="pager" aria-label="Pages">
            <button
              disabled={query.page <= 1}
              onClick={() => setQuery({ ...query, page: query.page - 1 })}
            >
              Previous
            </button>
            <span>
              Page {query.page} of {pages}
            </span>
            <button
              disabled={query.page >= pages}
              onClick={() => setQuery({ ...query, page: query.page + 1 })}
            >
              Next
            </button>
          </nav>
        )}
      </main>

      <LeadDialog open={adding} onClose={() => setAdding(false)}>
        <LeadForm onCreated={handleCreated} onCancel={() => setAdding(false)} />
      </LeadDialog>

      <div role="status">{notice && <p className="notice">{notice}</p>}</div>
    </>
  )
}
