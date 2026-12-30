export const STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost'] as const
export type Status = (typeof STATUSES)[number]

export function statusLabel(status: Status) {
  return status[0].toUpperCase() + status.slice(1)
}

export interface Lead {
  id: number
  name: string
  email: string
  phone: string
  status: Status
  createdAt: string
}

export type NewLead = Pick<Lead, 'name' | 'email' | 'phone' | 'status'>

export interface LeadPage {
  leads: Lead[]
  total: number
  page: number
  limit: number
}

export type FieldErrors = Partial<Record<keyof NewLead, string>>

export class ApiError extends Error {
  fields: FieldErrors

  constructor(message: string, fields: FieldErrors = {}) {
    super(message)
    this.fields = fields
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || body === null) {
    throw new ApiError(body?.error ?? 'Could not reach the server', body?.fields)
  }
  return body
}

export function fetchLeads(
  params: { q: string; status: string; page: number },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ page: String(params.page) })
  if (params.q) query.set('q', params.q)
  if (params.status) query.set('status', params.status)
  return request<LeadPage>(`/leads?${query}`, { signal })
}

export function createLead(lead: NewLead) {
  return request<Lead>('/leads', { method: 'POST', body: JSON.stringify(lead) })
}

export function updateStatus(id: number, status: Status) {
  return request<Lead>(`/leads/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}
