import { STATUSES, type Lead, type Status } from './api'

interface Props {
  leads: Lead[]
  onStatusChange: (lead: Lead, status: Status) => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function LeadTable({ leads, onStatusChange }: Props) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Status</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td className="name">{lead.name}</td>
              <td>
                <a href={`mailto:${lead.email}`}>{lead.email}</a>
              </td>
              <td className="nowrap">{lead.phone}</td>
              <td>
                <select
                  className={`status ${lead.status}`}
                  aria-label={`Status of ${lead.name}`}
                  value={lead.status}
                  onChange={(e) => onStatusChange(lead, e.target.value as Status)}
                >
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </td>
              <td className="nowrap">{dateFormat.format(new Date(lead.createdAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
