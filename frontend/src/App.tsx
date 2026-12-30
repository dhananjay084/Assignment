import { useEffect, useState } from 'react'
import { STATUSES, fetchLeads, updateStatus, type Lead, type LeadPage, type Status } from './api'
import LeadForm from './LeadForm'
import LeadTable from './LeadTable'

export default function App() {
  const [data, setData] = useState<LeadPage | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ q: '', status: '', page: 1 })
  const [reloadKey, setReloadKey] = useState(0)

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

  function reload() {
    setReloadKey((k) => k + 1)
  }

  function handleCreated() {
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
  const filtered = query.q !== '' || query.status !== ''

  return (
    <main>
      <header>
        <h1>Lead Tracker</h1>
        {data && <p>{data.total === 1 ? '1 lead' : `${data.total} leads`}</p>}
      </header>

      <div className="layout">
        <LeadForm onCreated={handleCreated} />

        <section className="card">
          <div className="toolbar">
            <input
              type="search"
              placeholder="Search name, email or phone"
              aria-label="Search leads"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Filter by status"
              value={query.status}
              onChange={(e) => setQuery({ ...query, status: e.target.value, page: 1 })}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>

          {error && (
            <p className="error banner" role="alert">
              {error} <button onClick={reload}>Retry</button>
            </p>
          )}

          {!data && !error && <p className="empty">Loading…</p>}
          {data && data.leads.length === 0 && (
            <p className="empty">
              {filtered ? 'No leads match your search.' : 'No leads yet. Add your first one.'}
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
        </section>
      </div>
    </main>
  )
}
