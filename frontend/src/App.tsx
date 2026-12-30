import { useEffect, useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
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
  const [loadFailed, setLoadFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ q: '', status: '', page: 1 })
  const [reloadKey, setReloadKey] = useState(0)
  const [adding, setAdding] = useState(false)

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
        setLoadFailed(false)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setLoadFailed(true)
        toast.error('Could not load leads', { id: 'load' })
      })
    return () => controller.abort()
  }, [query, reloadKey])

  function reload() {
    setReloadKey((k) => k + 1)
  }

  function handleCreated(lead: Lead) {
    setAdding(false)
    toast.success(`${lead.name} was added`)
    // the new lead is on top of page 1, so clear anything that could hide it
    setSearch('')
    setQuery({ q: '', status: '', page: 1 })
  }

  async function handleStatusChange(lead: Lead, status: Status) {
    try {
      await updateStatus(lead.id, status)
      toast.success(`${lead.name} moved to ${statusLabel(status)}`)
      reload()
    } catch {
      toast.error(`Could not update ${lead.name}`)
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1
  const activeTab = tabs.findIndex((tab) => tab.value === query.status)
  const filtered = query.q !== '' || query.status !== ''

  const toaster = <Toaster position="top-center" toastOptions={{ className: 'toast' }} />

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

        {loadFailed && (
          <p className="error banner">
            Could not load leads. <button onClick={reload}>Retry</button>
          </p>
        )}

        {!data && !loadFailed && <p className="empty">Loading…</p>}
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
        {/* an open dialog covers the page, so toasts have to live inside it */}
        {adding && toaster}
      </LeadDialog>

      {!adding && toaster}
    </>
  )
}
