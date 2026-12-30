import { STATUSES, statusLabel, type Lead, type Status } from './api'

interface Props {
  leads: Lead[]
  onStatusChange: (lead: Lead, status: Status) => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

export default function LeadTable({ leads, onStatusChange }: Props) {
  return (
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Phone</th>
          <th>Status</th>
          <th>Created</th>
        </tr>
      </thead>
      <tbody>
        {leads.map((lead, i) => {
          const created = new Date(lead.createdAt)
          return (
            <tr key={lead.id} style={{ animationDelay: `${i * 45}ms` }}>
              <td className="who">
                <strong>{lead.name}</strong>
                <a href={`mailto:${lead.email}`}>{lead.email}</a>
              </td>
              <td className="phone">{lead.phone}</td>
              <td className="status">
                <span className={`picker ${lead.status}`}>
                  <select
                    aria-label={`Status of ${lead.name}`}
                    value={lead.status}
                    onChange={(e) => onStatusChange(lead, e.target.value as Status)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {statusLabel(s)}
                      </option>
                    ))}
                  </select>
                </span>
              </td>
              <td className="created">
                {dateFormat.format(created)} <span>{timeFormat.format(created)}</span>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
